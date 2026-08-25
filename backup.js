const sqlite3 = require('sqlite3');
const fs = require('fs');
const path = require('path');

const db = new sqlite3.Database(path.join(__dirname, 'bluff-party.db'));

console.log('📦 Backing up database...');

db.all('SELECT * FROM player_stats', (err, players) => {
    if (err) {
        console.error('❌ Error reading player_stats:', err.message);
        return;
    }

    db.all('SELECT * FROM game_history', (err2, history) => {
        if (err2) {
            console.error('❌ Error reading game_history:', err2.message);
            return;
        }

        const backup = {
            timestamp: new Date().toISOString(),
            players: players || [],
            history: history || []
        };

        fs.writeFileSync('backup.json', JSON.stringify(backup, null, 2));
        console.log(`✅ Backup saved to backup.json`);
        console.log(`📊 ${backup.players.length} players backed up`);
        console.log(`📊 ${backup.history.length} game history records backed up`);

        // Also show the data
        if (backup.players.length > 0) {
            console.log('\n📋 Player Data:');
            backup.players.forEach(p => {
                console.log(`   ${p.name}: ${p.total_score} pts (${p.games_played} games, ${p.games_won} wins)`);
            });
        } else {
            console.log('\n⚠️ No player data found in local database.');
            console.log('   Your data is on Render.com, not locally.');
            console.log('   To backup from Render, use the Render Shell.');
        }
    });
});