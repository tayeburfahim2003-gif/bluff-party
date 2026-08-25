// Persistent storage using SQLite (via sqlite3 - async, zero-config).
// Tracks lifetime stats per player name so there can be a real leaderboard
// across every game ever played, not just the current session.
//
// NOTE: since there are no player accounts/logins yet, players are identified
// by the name they type in. Two different people typing the same name will
// share a leaderboard entry - that's a known limitation until real accounts
// are added (see README "Next steps").

const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');

let db;

// Initialize the database connection
async function initDatabase() {
    const dbPath = path.join(__dirname, "../bluff-party.db");

    db = await open({
        filename: dbPath,
        driver: sqlite3.Database
    });

    // Enable WAL mode
    await db.exec("PRAGMA journal_mode = WAL");

    // Create tables
    await db.exec(`
        CREATE TABLE IF NOT EXISTS player_stats (
            name TEXT PRIMARY KEY,
            avatar TEXT,
            total_score INTEGER NOT NULL DEFAULT 0,
            games_played INTEGER NOT NULL DEFAULT 0,
            games_won INTEGER NOT NULL DEFAULT 0,
            best_single_game_score INTEGER NOT NULL DEFAULT 0,
            last_played_at TEXT
        );

        CREATE TABLE IF NOT EXISTS game_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            room_code TEXT,
            played_at TEXT NOT NULL,
            winner_name TEXT,
            winner_score INTEGER,
            player_count INTEGER
        );
    `);

    console.log('Database initialized successfully');
    return db;
}

// Call this once when a game finishes. `players` is the final [{name, avatar, score}] list.
async function recordGameResult({ roomCode, players }) {
    if (!players || players.length === 0) return;
    const now = new Date().toISOString();
    const sorted = [...players].sort((a, b) => b.score - a.score);
    const winner = sorted[0];

    // Use a transaction (sqlite3 doesn't have built-in transaction helpers like better-sqlite3)
    // So we use db.exec with BEGIN/COMMIT
    await db.exec('BEGIN TRANSACTION');

    try {
        for (const p of players) {
            const isWinner = p.name === winner.name ? 1 : 0;

            await db.run(`
                INSERT INTO player_stats (name, avatar, total_score, games_played, games_won, best_single_game_score, last_played_at)
                VALUES (?, ?, ?, 1, ?, ?, ?)
                ON CONFLICT(name) DO UPDATE SET
                    avatar = excluded.avatar,
                    total_score = total_score + excluded.total_score,
                    games_played = games_played + 1,
                    games_won = games_won + ?,
                    best_single_game_score = MAX(best_single_game_score, excluded.total_score),
                    last_played_at = excluded.last_played_at
            `, [
                p.name,
                p.avatar || "fox",
                p.score,
                isWinner,
                p.score,
                now,
                isWinner
            ]);
        }

        await db.run(`
            INSERT INTO game_history (room_code, played_at, winner_name, winner_score, player_count)
            VALUES (?, ?, ?, ?, ?)
        `, [
            roomCode || null,
            now,
            winner.name,
            winner.score,
            players.length
        ]);

        await db.exec('COMMIT');
    } catch (error) {
        await db.exec('ROLLBACK');
        throw error;
    }
}

async function getTopPlayers(limit = 20) {
    return await db.all(`
        SELECT name, avatar, total_score, games_played, games_won, best_single_game_score
        FROM player_stats
        ORDER BY total_score DESC
        LIMIT ?
    `, [limit]);
}

module.exports = {
    initDatabase,
    recordGameResult,
    getTopPlayers
};