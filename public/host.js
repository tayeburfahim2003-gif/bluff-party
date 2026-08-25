const socket = io();
let roomCode = null;
let currentPlayers = []; // last known player roster (id, name, avatar, score)

function showScreen(id) {
  ["screen-lobby", "screen-answering", "screen-voting", "screen-results", "screen-gameover"].forEach((s) => {
    document.getElementById(s).style.display = s === id ? "block" : "none";
  });
}

function circleHtml(avatarId, extraStyle = "") {
  const a = getAvatar(avatarId);
  return `<div class="avatar-circle" style="background:${a.color}33; box-shadow:0 0 0 2px ${a.color} inset; ${extraStyle}">${a.emoji}</div>`;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// Renders the live "who's done" grid for answering/voting screens
function renderProgressGrid(containerId, doneIds) {
  const container = document.getElementById(containerId);
  container.innerHTML = currentPlayers
    .map((p) => {
      const isDone = doneIds.includes(p.id);
      const a = getAvatar(p.avatar);
      return `<div class="progress-avatar ${isDone ? "done" : "thinking"}"
                    style="background:${a.color}33; box-shadow:0 0 0 2px ${a.color} inset;"
                    title="${escapeHtml(p.name)}">${a.emoji}</div>`;
    })
    .join("");
}

function fireConfetti() {
  const colors = ["#FF3D7F", "#FFC93C", "#3DFFC0", "#B98CFF"];
  for (let i = 0; i < 60; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti-piece";
    piece.style.left = Math.random() * 100 + "vw";
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDuration = 2.5 + Math.random() * 2 + "s";
    piece.style.animationDelay = Math.random() * 0.6 + "s";
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 5000);
  }
}

// ---- Create the room as soon as the page loads ----
socket.emit("host:create", {}, (res) => {
  if (res.ok) {
    roomCode = res.roomCode;
    document.getElementById("room-code").textContent = roomCode;
  }
});

socket.on("lobby:update", ({ players }) => {
  currentPlayers = players;
  const list = document.getElementById("player-list");
  list.innerHTML = players
    .map((p) => `<li class="player-chip">${circleHtml(p.avatar, "width:30px;height:30px;font-size:1.05rem;")}${escapeHtml(p.name)}</li>`)
    .join("");
  document.getElementById("player-count").textContent = `${players.length} player(s) joined`;
  document.getElementById("start-btn").disabled = players.length < 2;
});

document.getElementById("start-btn").addEventListener("click", () => {
  socket.emit("host:start", { roomCode, numRounds: 5 });
});

socket.on("round:start", ({ roundNumber, totalRounds, prompt, players }) => {
  if (players) currentPlayers = players;
  showScreen("screen-answering");
  document.getElementById("round-label").textContent = `Round ${roundNumber} of ${totalRounds}`;
  document.getElementById("prompt-text-answering").textContent = prompt;
  renderProgressGrid("answering-grid", []);
});

socket.on("lobby:answerCount", ({ answeredIds }) => {
  renderProgressGrid("answering-grid", answeredIds);
});

socket.on("round:voting", ({ prompt }) => {
  showScreen("screen-voting");
  document.getElementById("prompt-text-voting").textContent = prompt;
  renderProgressGrid("voting-grid", []);
});

socket.on("lobby:voteCount", ({ votedIds }) => {
  renderProgressGrid("voting-grid", votedIds);
});

socket.on("round:results", ({ prompt, realAnswer, answers, players }) => {
  currentPlayers = players;
  showScreen("screen-results");
  document.getElementById("prompt-text-results").textContent = prompt;
  document.getElementById("real-answer-text").textContent = realAnswer;

  document.getElementById("results-answers").innerHTML = answers
    .map((a) => {
      const cls = a.isReal ? "answer-option real" : "answer-option";
      const avatarHtml = a.authorAvatar ? circleHtml(a.authorAvatar, "width:28px;height:28px;font-size:1rem;") : "";
      const label = a.isReal ? "✅ TRUE ANSWER" : `by ${escapeHtml(a.authorName || "?")}`;
      return `<div class="${cls}">${avatarHtml}<span>"${escapeHtml(a.text)}" — ${label} (${a.votes} vote${a.votes === 1 ? "" : "s"})</span></div>`;
    })
    .join("");

  const sorted = [...players].sort((a, b) => b.score - a.score);
  document.getElementById("scoreboard").innerHTML = sorted
    .map((p, i) => {
      const medal = ["🥇", "🥈", "🥉"][i] || "";
      return `<li class="${i === 0 ? "rank-1" : ""}">
        <span class="rank-medal">${medal}</span>
        ${circleHtml(p.avatar, "width:34px;height:34px;font-size:1.1rem;")}
        <span class="player-name">${escapeHtml(p.name)}</span>
        <span class="score-value">${p.score}</span>
      </li>`;
    })
    .join("");
});

document.getElementById("next-btn").addEventListener("click", () => {
  socket.emit("host:next", { roomCode });
});

socket.on("game:over", ({ players }) => {
  showScreen("screen-gameover");
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const winner = sorted[0];

  document.getElementById("winner-spotlight").innerHTML = `
    ${circleHtml(winner.avatar)}
    <div style="font-family:'Bungee',cursive; font-size:1.3rem; color:var(--accent-gold);">${escapeHtml(winner.name)} wins!</div>
  `;

  document.getElementById("final-scoreboard").innerHTML = sorted
    .map((p, i) => {
      const medal = ["🥇", "🥈", "🥉"][i] || "";
      return `<li class="${i === 0 ? "rank-1" : ""}">
        <span class="rank-medal">${medal}</span>
        ${circleHtml(p.avatar, "width:34px;height:34px;font-size:1.1rem;")}
        <span class="player-name">${escapeHtml(p.name)}</span>
        <span class="score-value">${p.score}</span>
      </li>`;
    })
    .join("");

  fireConfetti();
});

socket.on("room:closed", () => {
  alert("Room closed.");
});
