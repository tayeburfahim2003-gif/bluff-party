const socket = io();
let roomCode = null;
let myId = null;
let selectedAvatarId = AVATARS[0].id;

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
      document.getElementById("waiting-avatar").outerHTML = circleHtml(selectedAvatarId, "width:80px;height:80px;font-size:2.4rem;margin:0 auto 16px;");
      showScreen("screen-waiting");
    } else {
      errorEl.textContent = res.error || "Could not join.";
    }
  });
});

socket.on("round:start", ({ prompt }) => {
  showScreen("screen-answering");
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

socket.on("game:over", ({ players }) => {
  showScreen("screen-gameover");
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const myRank = sorted.findIndex((p) => p.id === myId) + 1;
  const winner = sorted[0];
  document.getElementById("final-message").textContent =
    myRank === 1 ? "You won! 🎉" : `${winner.name} won! You placed #${myRank}`;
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
