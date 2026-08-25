const fs = require('fs');
const https = require('https');
const sqlite3 = require('sqlite3');
const path = require('path');

// REPLACE WITH YOUR ACTUAL RENDER URL
const RENDER_URL = 'https://your-actual-app.onrender.com/api/leaderboard?limit=100';

console.log('🔄 Auto-syncing data from Render.com...');

// Download data from Render
https.get(RENDER_URL, (res) => {
    let data = '';

    res.on('data', (chunk) => {
        data += chunk;
    });

    res.on('end', () => {
        try {
            const json = JSON.parse(data);

            if (!json.players || json.players.length === 0) {
                console.log('⚠️ No data found on Render.com');
                return;
            }

            console.log(`📥 Downloaded ${json.players.length} players from Render`);

            // Save to local database
            const db = new sqlite3.Database(path.join(__dirname, 'bluff-party.db'));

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
            `, (err) => {
                if (err) {
                    console.error('❌ Error creating table:', err.message);
                    return;
                }

                // Insert/Update data
                const insert = db.prepare(`
                    INSERT OR REPLACE INTO player_stats (name, avatar, total_score, games_played, games_won, best_single_game_score, last_played_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `);

                db.serialize(() => {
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

                    console.log(`✅ Synced ${json.players.length} players to local database!`);
                    console.log('📊 Open VS Code and refresh SQLite Viewer to see the data.');

                    // Also save as backup
                    const backup = {
                        timestamp: new Date().toISOString(),
                        players: json.players,
                        source: 'Render.com'
                    };
                    fs.writeFileSync('backup.json', JSON.stringify(backup, null, 2));
                    console.log('💾 Also saved to backup.json');
                });

                db.close();
            });

        } catch (err) {
            console.error('❌ Failed to parse data:', err.message);
        }
    });
}).on('error', (err) => {
    console.error('❌ Failed to connect to Render:', err.message);
    console.log('💡 Make sure:');
    console.log('   1. Your Render URL is correct');
    console.log('   2. The app is running on Render');
    console.log('   3. You have data on Render');
});