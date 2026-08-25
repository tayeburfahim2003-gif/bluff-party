function circleHtml(avatarId, extraStyle = "") {
    const a = getAvatar(avatarId);
    return `<div class="avatar-circle" style="background:${a.color}33; box-shadow:0 0 0 2px ${a.color} inset; ${extraStyle}">${a.emoji}</div>`;
}

function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

fetch("/api/leaderboard?limit=20")
    .then((r) => r.json())
    .then(({ players }) => {
        const list = document.getElementById("leaderboard-list");

        if (!players || players.length === 0) {
            list.innerHTML = `<li class="status-text" style="justify-content:center;">No games played yet — be the first!</li>`;
            return;
        }

        list.innerHTML = players
            .map((p, i) => {
                const medal = ["🥇", "🥈", "🥉"][i] || `#${i + 1}`;
                return `<li class="${i === 0 ? "rank-1" : ""}">
          <span class="rank-medal">${medal}</span>
          ${circleHtml(p.avatar, "width:34px;height:34px;font-size:1.1rem;")}
          <span class="player-name">
            ${escapeHtml(p.name)}
            <div class="status-text" style="margin-top:2px; font-size:0.78rem;">
              ${p.games_played} games · ${p.games_won} wins · best ${p.best_single_game_score}
            </div>
          </span>
          <span class="score-value">${p.total_score}</span>
        </li>`;
            })
            .join("");
    })
    .catch((error) => {
        console.error('Leaderboard fetch error:', error);
        document.getElementById("leaderboard-list").innerHTML =
            `<li class="status-text" style="justify-content:center;">Couldn't load leaderboard. Try again later.</li>`;
    });