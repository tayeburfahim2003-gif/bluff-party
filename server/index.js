const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const fs = require("fs"); // <-- ADD THIS
const https = require("https"); // <-- ADD THIS
const { getRandomPrompts, CATEGORIES } = require("./prompts");
const { getRandomPatterns, DIFFICULTIES } = require("./patterns");
const { initDatabase, recordGameResult, getTopPlayers } = require("./db");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const MAX_PLAYERS_PER_ROOM = 30;

// ---- Pattern Puzzle mode config ----
const PATTERN_TIME_LIMIT_MS = { easy: 25000, medium: 20000, hard: 18000 };
const PATTERN_BASE_POINTS = { easy: 400, medium: 700, hard: 1000 };
const PATTERN_SPEED_BONUS = [300, 200, 100, 50]; // bonus for 1st/2nd/3rd/4th correct answer this round

app.use(express.static(path.join(__dirname, "../public")));
app.use(express.json());

// ---- Leaderboard API (persistent, across all games ever played, all modes) ----
app.get("/api/leaderboard", async(req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
        const players = await getTopPlayers(limit);
        res.json({ players });
    } catch (error) {
        console.error('Leaderboard API error:', error);
        res.status(500).json({ error: 'Failed to load leaderboard' });
    }
});

app.get("/api/categories", (req, res) => {
    res.json({ categories: CATEGORIES });
});
app.get("/api/pattern-difficulties", (req, res) => {
    res.json({ difficulties: DIFFICULTIES });
});

// ---- AUTO-SYNC FROM RENDER ON STARTUP ----
// This fetches data from Render.com and saves it to your local database
// so you can see it in VS Code SQLite Viewer

// ⚠️ REPLACE 'your-actual-app' with your actual Render app name!
const RENDER_URL = 'https://bluff-party.onrender.com/api/leaderboard?limit=100';

function autoSyncFromRender() {
    console.log('🔄 Auto-syncing data from Render...');

    https.get(RENDER_URL, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
            try {
                const json = JSON.parse(data);
                if (json.players && json.players.length > 0) {
                    const sqlite3 = require('sqlite3');
                    const dbPath = path.join(__dirname, '../bluff-party.db');
                    const db = new sqlite3.Database(dbPath);

                    db.serialize(() => {
                        // Create table if needed
                        db.run(`
                            CREATE TABLE IF NOT EXISTS player_stats (
                                name TEXT PRIMARY KEY,
                                avatar TEXT,
                                total_score INTEGER NOT NULL DEFAULT 0,
                                games_played INTEGER NOT NULL DEFAULT 0,
                                games_won INTEGER NOT NULL DEFAULT 0,
                                best_single_game_score INTEGER NOT NULL DEFAULT 0,
                                last_played_at TEXT
                            )
                        `);

                        // Insert/Update data
                        const insert = db.prepare(`
                            INSERT OR REPLACE INTO player_stats (name, avatar, total_score, games_played, games_won, best_single_game_score, last_played_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?)
                        `);

                        json.players.forEach((p) => {
                            insert.run(
                                p.name,
                                p.avatar || 'fox',
                                p.total_score || 0,
                                p.games_played || 0,
                                p.games_won || 0,
                                p.best_single_game_score || 0,
                                p.last_played_at || new Date().toISOString()
                            );
                        });

                        console.log(`✅ Auto-synced ${json.players.length} players from Render!`);
                        console.log('📊 Refresh SQLite Viewer in VS Code to see the data.');
                    });
                    db.close();
                } else {
                    console.log('ℹ️ No data on Render yet. Play a game first!');
                }
            } catch (e) {
                console.log('ℹ️ Could not sync from Render (server may be sleeping)');
            }
        });
    }).on('error', (err) => {
        console.log('ℹ️ Render sync skipped (server may be sleeping)');
    });
}

// ---- In-memory game state ----
// rooms = {
//   "ABCD": {
//     hostSocketId: "...",
//     mode: "bluff" | "pattern",
//     players: { socketId: { name, avatar, score } },
//     state: "lobby" | "answering" | "voting" | "results" | "gameover",
//     rounds: [ ... ],           // bluff: {text, answer}; pattern: {difficulty, sequence, answer}
//     roundIndex: 0,
//     answers: { socketId: <fake answer text> | <numeric guess> },  // this round
//     votes: { socketId: "voted-for-key" },          // bluff mode only
//     shuffledAnswers: [...],                        // bluff mode only
//     answerOrder: [socketId, ...],                  // pattern mode only — submission order, for speed bonus
//     roundTimer: <Timeout|null>,                    // pattern mode only — auto-reveal when time's up
//   }
// }
const rooms = {};

function makeRoomCode() {
    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I/O to avoid confusion
    let code;
    do {
        code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
    } while (rooms[code]);
    return code;
}

function publicPlayerList(room) {
    return Object.entries(room.players).map(([id, p]) => ({ id, name: p.name, avatar: p.avatar, score: p.score }));
}

const VALID_AVATARS = new Set([
    "fox", "cat", "panda", "unicorn", "alien", "robot",
    "ghost", "dragon", "lion", "owl", "octopus", "ninja",
    "turtle", "bee", "frog", "koala", "penguin", "shark", "wizard", "vampire",
]);

function clearRoundTimer(room) {
    if (room.roundTimer) {
        clearTimeout(room.roundTimer);
        room.roundTimer = null;
    }
}

function allPlayersAnswered(room) {
    const playerIds = Object.keys(room.players);
    return playerIds.length > 0 && playerIds.every((id) => room.answers[id] !== undefined);
}

function allPlayersVoted(room) {
    const playerIds = Object.keys(room.players);
    return playerIds.length > 0 && playerIds.every((id) => room.votes[id] !== undefined);
}

// ============================================================
// Bluff Party mode
// ============================================================

function currentPrompt(room) {
    return room.rounds[room.roundIndex];
}

function startBluffRound(room, roomCode) {
    room.state = "answering";
    room.answers = {};
    room.votes = {};
    room.shuffledAnswers = null;

    io.to(roomCode).emit("round:start", {
        roundNumber: room.roundIndex + 1,
        totalRounds: room.rounds.length,
        prompt: currentPrompt(room).text,
        players: publicPlayerList(room),
    });
}

function moveToVoting(room, roomCode) {
    room.state = "voting";

    // Build the anonymized answer list: fake answers + the one real answer
    const entries = Object.entries(room.answers).map(([authorId, text]) => ({
        key: authorId, // we use authorId as the key so voting can be validated server-side
        text,
        authorId,
    }));
    entries.push({
        key: "REAL",
        text: currentPrompt(room).answer,
        authorId: null,
    });

    // Shuffle so answer order doesn't reveal who wrote what
    room.shuffledAnswers = entries.sort(() => Math.random() - 0.5);

    io.to(roomCode).emit("round:voting", {
        prompt: currentPrompt(room).text,
        answers: room.shuffledAnswers.map((a) => ({ key: a.key, text: a.text })),
    });
}

function moveToResults(room, roomCode) {
    room.state = "results";

    // Scoring:
    // +1000 for voting the REAL answer
    // +500 for every player who was fooled into voting YOUR fake answer
    const voteCounts = {}; // key -> count of votes received
    for (const votedKey of Object.values(room.votes)) {
        voteCounts[votedKey] = (voteCounts[votedKey] || 0) + 1;
    }

    for (const [voterId, votedKey] of Object.entries(room.votes)) {
        // Guard: the voter (or the answer they voted for) may have disconnected
        // between casting their vote and this scoring pass — skip rather than crash.
        if (votedKey === "REAL" && room.players[voterId]) {
            room.players[voterId].score += 1000;
        }
    }
    for (const [authorId] of Object.entries(room.answers)) {
        if (!room.players[authorId]) continue; // author left before scoring ran
        const foolCount = voteCounts[authorId] || 0;
        room.players[authorId].score += foolCount * 500;
    }

    io.to(roomCode).emit("round:results", {
        prompt: currentPrompt(room).text,
        realAnswer: currentPrompt(room).answer,
        answers: room.shuffledAnswers.map((a) => ({
            key: a.key,
            text: a.text,
            isReal: a.key === "REAL",
            authorName: a.authorId && room.players[a.authorId] ? room.players[a.authorId].name : null,
            authorAvatar: a.authorId && room.players[a.authorId] ? room.players[a.authorId].avatar : null,
            votes: voteCounts[a.key] || 0,
        })),
        players: publicPlayerList(room).sort((a, b) => b.score - a.score),
    });
}

// ============================================================
// Pattern Puzzle mode
// ============================================================

function currentPattern(room) {
    return room.rounds[room.roundIndex];
}

function startPatternRound(room, roomCode) {
    clearRoundTimer(room);
    room.state = "answering";
    room.answers = {};
    room.answerOrder = [];

    const puzzle = currentPattern(room);
    const timeLimitMs = PATTERN_TIME_LIMIT_MS[puzzle.difficulty] || PATTERN_TIME_LIMIT_MS.medium;

    io.to(roomCode).emit("pattern:round:start", {
        roundNumber: room.roundIndex + 1,
        totalRounds: room.rounds.length,
        sequence: puzzle.sequence,
        difficulty: puzzle.difficulty,
        timeLimitMs,
        players: publicPlayerList(room),
    });

    // Auto-reveal when time runs out, even if not everyone has answered.
    room.roundTimer = setTimeout(() => {
        if (rooms[roomCode] === room && room.state === "answering") {
            moveToPatternResults(room, roomCode);
        }
    }, timeLimitMs);
}

function moveToPatternResults(room, roomCode) {
    clearRoundTimer(room);
    room.state = "results";

    const puzzle = currentPattern(room);
    const basePoints = PATTERN_BASE_POINTS[puzzle.difficulty] || PATTERN_BASE_POINTS.medium;

    // Rank correct answers by submission order for the speed bonus.
    const correctOrder = room.answerOrder.filter(
        (id) => room.players[id] && Number(room.answers[id]) === puzzle.answer
    );

    const results = Object.entries(room.players).map(([id, p]) => {
        const hasAnswer = room.answers[id] !== undefined;
        const isCorrect = hasAnswer && Number(room.answers[id]) === puzzle.answer;
        let pointsEarned = 0;
        if (isCorrect) {
            const rank = correctOrder.indexOf(id); // 0 = fastest correct
            pointsEarned = basePoints + (PATTERN_SPEED_BONUS[rank] || 0);
            p.score += pointsEarned;
        }
        return {
            id,
            name: p.name,
            avatar: p.avatar,
            answerGiven: hasAnswer ? room.answers[id] : null,
            correct: isCorrect,
            pointsEarned,
        };
    });

    io.to(roomCode).emit("pattern:round:results", {
        sequence: puzzle.sequence,
        correctAnswer: puzzle.answer,
        results,
        players: publicPlayerList(room).sort((a, b) => b.score - a.score),
    });
}

// ============================================================
// Shared: advancing rounds, ending games, disconnects
// ============================================================

// Ends the game right now: records the result and tells everyone it's over.
// Used both when the host finishes the last round, and when too few
// players remain to keep the game going.
async function endGame(room, roomCode, reason) {
    clearRoundTimer(room);
    room.state = "gameover";
    const finalPlayers = publicPlayerList(room).sort((a, b) => b.score - a.score);

    console.log(`🏁 Game ending in room ${roomCode} with ${finalPlayers.length} players`);

    if (finalPlayers.length > 0) {
        try {
            await recordGameResult({ roomCode, players: finalPlayers });
            console.log(`✅ Game results saved for room ${roomCode}`);
        } catch (err) {
            console.error("❌ Failed to record game result:", err);
        }
    }

    io.to(roomCode).emit("game:over", { players: finalPlayers, reason: reason || null });
}

// Moves to the next round (mode-aware), or ends the game if that was the last one.
async function advanceRound(room, roomCode) {
    room.roundIndex++;
    if (room.roundIndex >= room.rounds.length) {
        await endGame(room, roomCode);
    } else if (room.mode === "pattern") {
        startPatternRound(room, roomCode);
    } else {
        startBluffRound(room, roomCode);
    }
}

// True once a game is actually in progress (not still in the lobby, and not already over).
function isMidGame(room) {
    return room.state === "answering" || room.state === "voting" || room.state === "results";
}

io.on("connection", (socket) => {
    // ---- Host creates a room ----
    socket.on("host:create", ({ mode } = {}, callback) => {
        const code = makeRoomCode();
        rooms[code] = {
            hostSocketId: socket.id,
            mode: mode === "pattern" ? "pattern" : "bluff",
            players: {},
            state: "lobby",
            rounds: [],
            roundIndex: 0,
            answers: {},
            votes: {},
            shuffledAnswers: null,
            answerOrder: [],
            roundTimer: null,
        };
        socket.join(code);
        callback({ ok: true, roomCode: code, mode: rooms[code].mode });
    });

    // ---- Player joins a room ----
    socket.on("player:join", ({ roomCode, name, avatar }, callback) => {
        const room = rooms[roomCode];
        if (!room) return callback({ ok: false, error: "Room not found" });
        if (room.state !== "lobby") return callback({ ok: false, error: "Game already started" });
        if (!name || !name.trim()) return callback({ ok: false, error: "Enter a name" });

        const safeAvatar = VALID_AVATARS.has(avatar) ? avatar : "fox";

        if (Object.keys(room.players).length >= MAX_PLAYERS_PER_ROOM) {
            return callback({ ok: false, error: `Room is full (max ${MAX_PLAYERS_PER_ROOM} players)` });
        }

        room.players[socket.id] = { name: name.trim().slice(0, 20), avatar: safeAvatar, score: 0 };
        socket.join(roomCode);
        socket.data.roomCode = roomCode;

        io.to(roomCode).emit("lobby:update", { players: publicPlayerList(room) });
        callback({ ok: true, mode: room.mode });
    });

    // ---- Host starts a Bluff Party game ----
    socket.on("host:start", ({ roomCode, numRounds, category }) => {
        const room = rooms[roomCode];
        if (!room || room.hostSocketId !== socket.id || room.mode !== "bluff") return;
        if (Object.keys(room.players).length < 2) return; // need at least 2 players

        room.rounds = getRandomPrompts(Math.min(Math.max(numRounds || 5, 3), 20), category);
        room.roundIndex = 0;
        startBluffRound(room, roomCode);
    });

    // ---- Host starts a Pattern Puzzle game ----
    socket.on("pattern:start", ({ roomCode, numRounds, difficulty }) => {
        const room = rooms[roomCode];
        if (!room || room.hostSocketId !== socket.id || room.mode !== "pattern") return;
        if (Object.keys(room.players).length < 2) return; // need at least 2 players

        room.rounds = getRandomPatterns(Math.min(Math.max(numRounds || 5, 3), 20), difficulty);
        room.roundIndex = 0;
        startPatternRound(room, roomCode);
    });

    // ---- Player submits their fake answer (Bluff Party) ----
    socket.on("player:answer", ({ roomCode, text }) => {
        const room = rooms[roomCode];
        if (!room || room.mode !== "bluff" || room.state !== "answering") return;
        if (!room.players[socket.id]) return;
        if (!text || !text.trim()) return;

        room.answers[socket.id] = text.trim().slice(0, 100);
        io.to(roomCode).emit("lobby:answerCount", {
            answeredIds: Object.keys(room.answers),
            total: Object.keys(room.players).length,
        });

        if (allPlayersAnswered(room)) {
            moveToVoting(room, roomCode);
        }
    });

    // ---- Player votes for the answer they think is real (Bluff Party) ----
    socket.on("player:vote", ({ roomCode, key }) => {
        const room = rooms[roomCode];
        if (!room || room.mode !== "bluff" || room.state !== "voting") return;
        if (!room.players[socket.id]) return;
        if (key === socket.id) return; // can't vote for your own answer

        room.votes[socket.id] = key;
        io.to(roomCode).emit("lobby:voteCount", {
            votedIds: Object.keys(room.votes),
            total: Object.keys(room.players).length,
        });

        if (allPlayersVoted(room)) {
            moveToResults(room, roomCode);
        }
    });

    // ---- Player submits a numeric guess (Pattern Puzzle) ----
    socket.on("player:pattern:answer", ({ roomCode, value }) => {
        const room = rooms[roomCode];
        if (!room || room.mode !== "pattern" || room.state !== "answering") return;
        if (!room.players[socket.id]) return;
        if (value === undefined || value === null || value === "" || Number.isNaN(Number(value))) return;
        if (room.answers[socket.id] !== undefined) return; // already answered this round

        room.answers[socket.id] = Number(value);
        room.answerOrder.push(socket.id);

        io.to(roomCode).emit("lobby:answerCount", {
            answeredIds: Object.keys(room.answers),
            total: Object.keys(room.players).length,
        });

        if (allPlayersAnswered(room)) {
            moveToPatternResults(room, roomCode);
        }
    });

    // ---- Host advances to next round or ends game ----
    socket.on("host:next", async({ roomCode }) => {
        const room = rooms[roomCode];
        if (!room || room.hostSocketId !== socket.id) return;
        await advanceRound(room, roomCode);
    });

    // ---- Handle disconnects ----
    socket.on("disconnect", async() => {
        const roomCode = socket.data.roomCode;
        if (roomCode && rooms[roomCode]) {
            const room = rooms[roomCode];
            delete room.players[socket.id];

            if (room.hostSocketId === socket.id) {
                // Host left — close the room
                clearRoundTimer(room);
                io.to(roomCode).emit("room:closed");
                delete rooms[roomCode];
                return;
            }

            const remaining = Object.keys(room.players).length;

            // If a round was already in progress and we've dropped below 2 players,
            // there's no one left to play against — end the game now instead of
            // forcing whoever's left to grind through the rest of the rounds alone.
            if (isMidGame(room) && remaining < 2) {
                await endGame(room, roomCode, "not-enough-players");
                return;
            }

            io.to(roomCode).emit("lobby:update", { players: publicPlayerList(room) });

            // If everyone remaining already answered/voted, we might need to advance
            if (room.state === "answering" && allPlayersAnswered(room)) {
                if (room.mode === "pattern") {
                    moveToPatternResults(room, roomCode);
                } else {
                    moveToVoting(room, roomCode);
                }
            } else if (room.state === "voting" && allPlayersVoted(room)) {
                moveToResults(room, roomCode);
            }
        }
    });
});

const PORT = process.env.PORT || 3000;

// Initialize database before starting server
async function startServer() {
    try {
        await initDatabase();
        console.log('✅ Database connected and ready');

        // Auto-sync from Render after 3 seconds
        setTimeout(autoSyncFromRender, 3000);

        server.listen(PORT, '0.0.0.0', () => {
            console.log(`🚀 Bluff Party server running on port ${PORT}`);
            console.log(`📍 Local: http://localhost:${PORT}`);

            const os = require('os');
            const interfaces = os.networkInterfaces();
            for (const name of Object.keys(interfaces)) {
                for (const iface of interfaces[name]) {
                    if (iface.family === 'IPv4' && !iface.internal) {
                        console.log(`📱 Mobile: http://${iface.address}:${PORT}`);
                    }
                }
            }
        });
    } catch (error) {
        console.error('❌ Failed to start server:', error);
        process.exit(1);
    }
}

startServer();