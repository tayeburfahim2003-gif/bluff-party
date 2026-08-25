// Shared character roster - used by both host and player screens.
// Each player picks one at join time; it travels with them for the whole game.
const AVATARS = [
  { id: "fox", emoji: "🦊", color: "#FF3D7F" },
  { id: "cat", emoji: "🐱", color: "#3DFFC0" },
  { id: "panda", emoji: "🐼", color: "#FFC93C" },
  { id: "unicorn", emoji: "🦄", color: "#B98CFF" },
  { id: "alien", emoji: "👽", color: "#5CE1E6" },
  { id: "robot", emoji: "🤖", color: "#FF7A45" },
  { id: "ghost", emoji: "👻", color: "#C6C6FF" },
  { id: "dragon", emoji: "🐲", color: "#5CFF7E" },
  { id: "lion", emoji: "🦁", color: "#FFB13D" },
  { id: "owl", emoji: "🦉", color: "#D2A66C" },
  { id: "octopus", emoji: "🐙", color: "#FF5C8A" },
  { id: "ninja", emoji: "🥷", color: "#8C8CFF" },
];

function getAvatar(id) {
  return AVATARS.find((a) => a.id === id) || AVATARS[0];
}
