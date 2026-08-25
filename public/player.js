const socket = io();
let roomCode = null;
let myId = null;
let myMode = "bluff"; // set once we successfully join a room
let selectedAvatarId = AVATARS[0].id;
let timerInterval = null;

function showScreen(id) {
  ["screen-join", "screen-waiting", "screen-answering", "screen-voting", "screen-results", "screen-gameover"].forEach((s) => {
    document.getElementById(s).style.display = s === id ? "block" : "none";
  });
}

function circleHtml(avatarId, extraStyle = "") {
  const a = getAvatar(avatarId);
  return `<div class="avatar-circle" style="background:${a.color}33; box-shadow:0 0 0 2px ${a.color} inset; ${extraStyle}">${a.emoji}</div>`;
}

// ---- Build the character picker grid ----
const avatarGrid = document.getElementById("avatar-grid");
AVATARS.forEach((a) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "avatar-btn" + (a.id === selectedAvatarId ? " selected" : "");
  btn.style.background = `${a.color}22`;
  btn.textContent = a.emoji;
  btn.addEventListener("click", () => {
    selectedAvatarId = a.id;
    [...avatarGrid.children].forEach((c) => c.classList.remove("selected"));
    btn.classList.add("selected");
  });
  avatarGrid.appendChild(btn);
});

socket.on("connect", () => {
  myId = socket.id;
});

document.getElementById("join-btn").addEventListener("click", () => {
  const code = document.getElementById("room-code-input").value.trim().toUpperCase();
  const name = document.getElementById("name-input").value.trim();
  const errorEl = document.getElementById("join-error");
  errorEl.textContent = "";

  if (!code || !name) {
    errorEl.textContent = "Enter both a room code and your name.";
    return;
  }

  socket.emit("player:join", { roomCode: code, name, avatar: selectedAvatarId }, (res) => {
    if (res.ok) {
      roomCode = code;
      myMode = res.mode || "bluff";
      document.getElementById("waiting-avatar").outerHTML = circleHtml(selectedAvatarId, "width:80px;height:80px;font-size:2.4rem;margin:0 auto 16px;");
      showScreen("screen-waiting");
    } else {
      errorEl.textContent = res.error || "Could not join.";
    }
  });
});

// ============================================================
// Bluff Party round flow
// ============================================================

socket.on("round:start", ({ prompt }) => {
  showScreen("screen-answering");
  document.getElementById("answering-bluff").style.display = "block";
  document.getElementById("answering-pattern").style.display = "none";
  document.getElementById("prompt-text-answering").textContent = prompt;
  document.getElementById("answer-input").value = "";
  document.getElementById("answer-input").disabled = false;
  document.getElementById("submit-answer-btn").disabled = false;
  document.getElementById("answer-status").textContent = "";
});

document.getElementById("submit-answer-btn").addEventListener("click", () => {
  const text = document.getElementById("answer-input").value.trim();
  if (!text) return;
  socket.emit("player:answer", { roomCode, text });
  document.getElementById("answer-input").disabled = true;
  document.getElementById("submit-answer-btn").disabled = true;
  document.getElementById("answer-status").textContent = "Answer submitted! Waiting for others...";
});

socket.on("round:voting", ({ prompt, answers }) => {
  showScreen("screen-voting");
  document.getElementById("prompt-text-voting").textContent = prompt;

  const container = document.getElementById("voting-options");
  container.innerHTML = "";

  answers.forEach((a) => {
    const isMine = a.key === myId;
    const btn = document.createElement("button");
    btn.className = "answer-option" + (isMine ? " mine" : "");
    btn.innerHTML = `<span>${escapeHtml(a.text)}${isMine ? " <em>(yours)</em>" : ""}</span>`;
    btn.disabled = isMine;
    btn.addEventListener("click", () => {
      if (isMine) return;
      socket.emit("player:vote", { roomCode, key: a.key });
      [...container.children].forEach((c) => (c.disabled = true));
      btn.classList.add("selected");
    });
    container.appendChild(btn);
  });
});

socket.on("round:results", ({ players }) => {
  showScreen("screen-results");
  const me = players.find((p) => p.id === myId);
  document.getElementById("my-score").textContent = me ? `Your score: ${me.score}` : "";
});

// ============================================================
// Pattern Puzzle round flow
// ============================================================

function renderPatternSequence(sequence) {
  const container = document.getElementById("pattern-sequence-display");
  container.innerHTML = sequence
    .map((n) => (n === null ? `<div class="pattern-tile blank">?</div>` : `<div class="pattern-tile">${n}</div>`))
    .join("");
}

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

socket.on("pattern:round:start", ({ sequence, difficulty, timeLimitMs }) => {
  showScreen("screen-answering");
  document.getElementById("answering-bluff").style.display = "none";
  document.getElementById("answering-pattern").style.display = "block";

  const badge = document.getElementById("pattern-difficulty-badge");
  badge.textContent = difficulty.toUpperCase();
  badge.className = `difficulty-badge ${difficulty}`;

  renderPatternSequence(sequence);
  startTimerBar(timeLimitMs);

  document.getElementById("pattern-answer-input").value = "";
  document.getElementById("pattern-answer-input").disabled = false;
  document.getElementById("submit-pattern-btn").disabled = false;
  document.getElementById("pattern-answer-status").textContent = "";
});

document.getElementById("submit-pattern-btn").addEventListener("click", () => {
  const value = document.getElementById("pattern-answer-input").value;
  if (value === "" || Number.isNaN(Number(value))) return;
  socket.emit("player:pattern:answer", { roomCode, value });
  document.getElementById("pattern-answer-input").disabled = true;
  document.getElementById("submit-pattern-btn").disabled = true;
  document.getElementById("pattern-answer-status").textContent = "Answer submitted! Waiting for others...";
});

socket.on("pattern:round:results", ({ results }) => {
  clearInterval(timerInterval);
  showScreen("screen-results");
  const me = results.find((r) => r.id === myId);
  document.getElementById("my-score").textContent = me
    ? (me.correct ? `Correct! +${me.pointsEarned} points` : "Not quite — better luck next round")
    : "";
});

// ============================================================
// Shared: game over
// ============================================================

socket.on("game:over", ({ players, reason }) => {
  showScreen("screen-gameover");

  if (!players || players.length === 0) {
    document.getElementById("final-message").textContent = "Game ended — everyone left.";
    return;
  }

  const sorted = [...players].sort((a, b) => b.score - a.score);
  const myRank = sorted.findIndex((p) => p.id === myId) + 1;
  const winner = sorted[0];

  const prefix = reason === "not-enough-players" ? "A player left, so the game ended early. " : "";
  const outcome = myRank === 1 ? "You won! 🎉" : `${winner.name} won! You placed #${myRank}`;
  document.getElementById("final-message").textContent = prefix + outcome;
});

socket.on("room:closed", () => {
  alert("The host ended the game.");
  location.reload();
});

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
