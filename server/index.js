const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const { getRandomPrompts } = require("./prompts");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "../public")));

// ---- In-memory game state ----
// rooms = {
//   "ABCD": {
//     hostSocketId: "...",
//     players: { socketId: { name, score } },
//     state: "lobby" | "answering" | "voting" | "results" | "gameover",
//     rounds: [ { text, answer } ],
//     roundIndex: 0,
//     answers: { socketId: "fake answer text" },   // this round
//     votes: { socketId: "voted-for-key" },         // this round
//     shuffledAnswers: [ { key, text, authorId|null } ] // null authorId = the real answer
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
]);

function currentPrompt(room) {
  return room.rounds[room.roundIndex];
}

function startRound(room, roomCode) {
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

function allPlayersAnswered(room) {
  const playerIds = Object.keys(room.players);
  return playerIds.every((id) => room.answers[id] !== undefined);
}

function allPlayersVoted(room) {
  const playerIds = Object.keys(room.players);
  return playerIds.every((id) => room.votes[id] !== undefined);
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
    if (votedKey === "REAL") {
      room.players[voterId].score += 1000;
    }
  }
  for (const [authorId] of Object.entries(room.answers)) {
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
      authorName: a.authorId ? room.players[a.authorId]?.name : null,
      authorAvatar: a.authorId ? room.players[a.authorId]?.avatar : null,
      votes: voteCounts[a.key] || 0,
    })),
    players: publicPlayerList(room).sort((a, b) => b.score - a.score),
  });
}

io.on("connection", (socket) => {
  // ---- Host creates a room ----
  socket.on("host:create", (_, callback) => {
    const code = makeRoomCode();
    rooms[code] = {
      hostSocketId: socket.id,
      players: {},
      state: "lobby",
      rounds: [],
      roundIndex: 0,
      answers: {},
      votes: {},
      shuffledAnswers: null,
    };
    socket.join(code);
    callback({ ok: true, roomCode: code });
  });

  // ---- Player joins a room ----
  socket.on("player:join", ({ roomCode, name, avatar }, callback) => {
    const room = rooms[roomCode];
    if (!room) return callback({ ok: false, error: "Room not found" });
    if (room.state !== "lobby") return callback({ ok: false, error: "Game already started" });
    if (!name || !name.trim()) return callback({ ok: false, error: "Enter a name" });

    const safeAvatar = VALID_AVATARS.has(avatar) ? avatar : "fox";
    room.players[socket.id] = { name: name.trim().slice(0, 20), avatar: safeAvatar, score: 0 };
    socket.join(roomCode);
    socket.data.roomCode = roomCode;

    io.to(roomCode).emit("lobby:update", { players: publicPlayerList(room) });
    callback({ ok: true });
  });

  // ---- Host starts the game ----
  socket.on("host:start", ({ roomCode, numRounds }) => {
    const room = rooms[roomCode];
    if (!room || room.hostSocketId !== socket.id) return;
    if (Object.keys(room.players).length < 2) return; // need at least 2 players

    room.rounds = getRandomPrompts(Math.min(Math.max(numRounds || 5, 3), 10));
    room.roundIndex = 0;
    startRound(room, roomCode);
  });

  // ---- Player submits their fake answer ----
  socket.on("player:answer", ({ roomCode, text }) => {
    const room = rooms[roomCode];
    if (!room || room.state !== "answering") return;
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

  // ---- Player votes for the answer they think is real ----
  socket.on("player:vote", ({ roomCode, key }) => {
    const room = rooms[roomCode];
    if (!room || room.state !== "voting") return;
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

  // ---- Host advances to next round or ends game ----
  socket.on("host:next", ({ roomCode }) => {
    const room = rooms[roomCode];
    if (!room || room.hostSocketId !== socket.id) return;

    room.roundIndex++;
    if (room.roundIndex >= room.rounds.length) {
      room.state = "gameover";
      io.to(roomCode).emit("game:over", {
        players: publicPlayerList(room).sort((a, b) => b.score - a.score),
      });
    } else {
      startRound(room, roomCode);
    }
  });

  // ---- Handle disconnects ----
  socket.on("disconnect", () => {
    const roomCode = socket.data.roomCode;
    if (roomCode && rooms[roomCode]) {
      const room = rooms[roomCode];
      delete room.players[socket.id];

      if (room.hostSocketId === socket.id) {
        // Host left — close the room
        io.to(roomCode).emit("room:closed");
        delete rooms[roomCode];
        return;
      }

      io.to(roomCode).emit("lobby:update", { players: publicPlayerList(room) });

      // If everyone remaining already answered/voted, we might need to advance
      if (room.state === "answering" && allPlayersAnswered(room)) {
        moveToVoting(room, roomCode);
      } else if (room.state === "voting" && allPlayersVoted(room)) {
        moveToResults(room, roomCode);
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Bluff Party server running on port ${PORT}`);
});
