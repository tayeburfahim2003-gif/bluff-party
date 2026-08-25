const socket = io();
let roomCode = null;
let currentMode = "bluff"; // "bluff" | "pattern"
let currentPlayers = []; // last known player roster (id, name, avatar, score)
let timerInterval = null;

function showScreen(id) {
  ["screen-mode", "screen-lobby", "screen-answering", "screen-voting", "screen-results", "screen-gameover"].forEach((s) => {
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
  if (!container) return;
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

// ---- Mode selection ----
document.getElementById("mode-bluff-btn").addEventListener("click", () => createRoom("bluff"));
document.getElementById("mode-pattern-btn").addEventListener("click", () => createRoom("pattern"));

function createRoom(mode) {
  socket.emit("host:create", { mode }, (res) => {
    if (!res.ok) return;
    roomCode = res.roomCode;
    currentMode = res.mode;
    document.getElementById("room-code").textContent = roomCode;
    document.getElementById("lobby-title").textContent = currentMode === "pattern" ? "🔢 Pattern Puzzle" : "🎭 Bluff Party";
    document.getElementById("bluff-options").style.display = currentMode === "pattern" ? "none" : "block";
    document.getElementById("pattern-options").style.display = currentMode === "pattern" ? "block" : "none";
    showScreen("screen-lobby");
  });
}

// ---- Populate the category dropdown from the server's prompt bank (Bluff Party) ----
fetch("/api/categories")
  .then((r) => r.json())
  .then(({ categories }) => {
    const select = document.getElementById("category-select");
    const labels = {
      "animals": "🐾 Animals",
      "science": "🔬 Science & Nature",
      "history": "📜 History",
      "geography": "🌍 Geography",
      "pop-culture": "🎬 Pop Culture",
      "food": "🍕 Food",
      "body": "🫀 Human Body",
    };
    categories.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = labels[cat] || cat;
      select.appendChild(opt);
    });
  })
  .catch(() => {}); // if this fails, "All categories" default still works fine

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
  if (currentMode === "pattern") {
    const numRounds = parseInt(document.getElementById("pattern-rounds-select").value, 10);
    const difficulty = document.getElementById("difficulty-select").value;
    socket.emit("pattern:start", { roomCode, numRounds, difficulty });
  } else {
    const numRounds = parseInt(document.getElementById("rounds-select").value, 10);
    const category = document.getElementById("category-select").value;
    socket.emit("host:start", { roomCode, numRounds, category });
  }
});

// ============================================================
// Bluff Party round flow
// ============================================================

socket.on("round:start", ({ roundNumber, totalRounds, prompt, players }) => {
  if (players) currentPlayers = players;
  showScreen("screen-answering");
  document.getElementById("answering-bluff").style.display = "block";
  document.getElementById("answering-pattern").style.display = "none";
  document.getElementById("round-label").textContent = `Round ${roundNumber} of ${totalRounds}`;
  document.getElementById("prompt-text-answering").textContent = prompt;
  renderProgressGrid("answering-grid-bluff", []);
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
  document.getElementById("results-bluff").style.display = "block";
  document.getElementById("results-pattern").style.display = "none";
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

  renderScoreboard(players);
});

// ============================================================
// Pattern Puzzle round flow
// ============================================================

function renderPatternSequence(containerId, sequence, revealedAnswer) {
  const container = document.getElementById(containerId);
  container.innerHTML = sequence
    .map((n) => {
      if (n === null) {
        const cls = revealedAnswer !== undefined ? "pattern-tile blank correct" : "pattern-tile blank";
        return `<div class="${cls}">${revealedAnswer !== undefined ? revealedAnswer : "?"}</div>`;
      }
      return `<div class="pattern-tile">${n}</div>`;
    })
    .join("");
}

socket.on("pattern:round:start", ({ roundNumber, totalRounds, sequence, difficulty, timeLimitMs, players }) => {
  if (players) currentPlayers = players;
  showScreen("screen-answering");
  document.getElementById("answering-bluff").style.display = "none";
  document.getElementById("answering-pattern").style.display = "block";
  document.getElementById("round-label").textContent = `Round ${roundNumber} of ${totalRounds}`;

  const badge = document.getElementById("pattern-difficulty-badge");
  badge.textContent = difficulty.toUpperCase();
  badge.className = `difficulty-badge ${difficulty}`;

  renderPatternSequence("pattern-sequence-display", sequence);
  renderProgressGrid("answering-grid-pattern", []);
  startTimerBar(timeLimitMs);
});

function startTimerBar(timeLimitMs) {
  clearInterval(timerInterval);
  const fill = document.getElementById("pattern-timer-fill");
  const start = Date.now();
  fill.style.width = "100%";
  fill.classList.remove("urgent");

  timerInterval = setInterval(() => {
    const elapsed = Date.now() - start;
    const pct = Math.max(0, 100 - (elapsed / timeLimitMs) * 100);
    fill.style.width = pct + "%";
    if (pct < 25) fill.classList.add("urgent");
    if (elapsed >= timeLimitMs) clearInterval(timerInterval);
  }, 100);
}

socket.on("pattern:round:results", ({ sequence, correctAnswer, results, players }) => {
  clearInterval(timerInterval);
  currentPlayers = players;
  showScreen("screen-results");
  document.getElementById("results-bluff").style.display = "none";
  document.getElementById("results-pattern").style.display = "block";

  renderPatternSequence("pattern-solved-sequence", sequence, correctAnswer);

  const sortedResults = [...results].sort((a, b) => b.pointsEarned - a.pointsEarned);
  document.getElementById("pattern-results-list").innerHTML = sortedResults
    .map((r) => {
      const cls = r.correct ? "pattern-result-row correct" : "pattern-result-row incorrect";
      const avatarHtml = circleHtml(r.avatar, "width:28px;height:28px;font-size:1rem;");
      const given = r.answerGiven === null ? "no answer" : r.answerGiven;
      const icon = r.correct ? "✅" : "❌";
      return `<div class="${cls}">
        ${avatarHtml}
        <span class="pr-name">${escapeHtml(r.name)}</span>
        <span class="pr-answer">${icon} ${escapeHtml(String(given))}</span>
        <span class="pr-points">+${r.pointsEarned}</span>
      </div>`;
    })
    .join("");

  renderScoreboard(players);
});

// ============================================================
// Shared: progress, scoreboard, next round, game over
// ============================================================

socket.on("lobby:answerCount", ({ answeredIds }) => {
  const containerId = currentMode === "pattern" ? "answering-grid-pattern" : "answering-grid-bluff";
  renderProgressGrid(containerId, answeredIds);
});

function renderScoreboard(players) {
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
}

document.getElementById("next-btn").addEventListener("click", () => {
  socket.emit("host:next", { roomCode });
});

socket.on("game:over", ({ players, reason }) => {
  showScreen("screen-gameover");

  if (!players || players.length === 0) {
    document.getElementById("winner-spotlight").innerHTML = `
      <div style="font-family:'Bungee',cursive; font-size:1.2rem;">Everyone left — game ended.</div>
    `;
    document.getElementById("final-scoreboard").innerHTML = "";
    return;
  }

  const sorted = [...players].sort((a, b) => b.score - a.score);
  const winner = sorted[0];

  const earlyNote = reason === "not-enough-players"
    ? `<p class="status-text" style="margin-bottom:10px;">A player left, so the game ended early.</p>`
    : "";

  document.getElementById("winner-spotlight").innerHTML = `
    ${earlyNote}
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
