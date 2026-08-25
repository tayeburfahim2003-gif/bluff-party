const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const backup = JSON.parse(fs.readFileSync('backup.json'));
const db = new Database(path.join(__dirname, 'bluff-party.db'));

// Recreate tables
db.exec(`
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

// Insert players
const insert = db.prepare(`
    INSERT OR REPLACE INTO player_stats VALUES (?, ?, ?, ?, ?, ?, ?)
`);

backup.players.forEach(p => {
    insert.run(p.name, p.avatar, p.total_score, p.games_played, p.games_won, p.best_single_game_score, p.last_played_at);
});

console.log(`✅ Restored ${backup.players.length} players`);