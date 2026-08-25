// Number pattern puzzles for "Pattern Puzzle" mode.
// Each puzzle is a sequence of numbers with exactly one blank (null) in it.
// Players race to figure out the rule and type the missing number.
//
// - difficulty: "easy" | "medium" | "hard" — controls the time limit and
//   how many points a correct answer is worth (see PATTERN mode config
//   in server/index.js).
// - sequence: the numbers shown to players, with one entry set to null —
//   that's the blank they need to fill in.
// - answer: the number that belongs in the blank.

const PATTERNS = [
  // ---------------- EASY — constant addition/subtraction ----------------
  { difficulty: "easy", sequence: [2, 4, 6, null, 10], answer: 8 },
  { difficulty: "easy", sequence: [1, 2, 3, 4, null], answer: 5 },
  { difficulty: "easy", sequence: [5, 10, 15, null, 25], answer: 20 },
  { difficulty: "easy", sequence: [10, 20, 30, null, 50], answer: 40 },
  { difficulty: "easy", sequence: [3, 6, 9, null, 15], answer: 12 },
  { difficulty: "easy", sequence: [20, 18, 16, null, 12], answer: 14 },
  { difficulty: "easy", sequence: [1, 3, 5, null, 9], answer: 7 },
  { difficulty: "easy", sequence: [100, 90, 80, null, 60], answer: 70 },
  { difficulty: "easy", sequence: [4, 8, 12, 16, null], answer: 20 },
  { difficulty: "easy", sequence: [7, 14, 21, null, 35], answer: 28 },
  { difficulty: "easy", sequence: [50, 45, 40, null, 30], answer: 35 },
  { difficulty: "easy", sequence: [6, 12, 18, 24, null], answer: 30 },
  { difficulty: "easy", sequence: [9, 18, 27, null, 45], answer: 36 },
  { difficulty: "easy", sequence: [2, 5, 8, 11, null], answer: 14 },
  { difficulty: "easy", sequence: [30, 25, 20, null, 10], answer: 15 },
  { difficulty: "easy", sequence: [8, 16, 24, null, 40], answer: 32 },
  { difficulty: "easy", sequence: [11, 22, 33, null, 55], answer: 44 },
  { difficulty: "easy", sequence: [15, 20, 25, null, 35], answer: 30 },
  { difficulty: "easy", sequence: [40, 35, 30, 25, null], answer: 20 },
  { difficulty: "easy", sequence: [1, 4, 7, 10, null], answer: 13 },

  // ---------------- MEDIUM — geometric, squares, fibonacci, alternating ----------------
  { difficulty: "medium", sequence: [1, 2, 4, 8, null], answer: 16 },
  { difficulty: "medium", sequence: [3, 9, 27, null, 243], answer: 81 },
  { difficulty: "medium", sequence: [2, 6, 18, null, 162], answer: 54 },
  { difficulty: "medium", sequence: [1, 4, 9, 16, null], answer: 25 },
  { difficulty: "medium", sequence: [1, 1, 2, 3, 5, null], answer: 8 },
  { difficulty: "medium", sequence: [2, 3, 5, 8, 13, null], answer: 21 },
  { difficulty: "medium", sequence: [128, 64, 32, null, 8], answer: 16 },
  { difficulty: "medium", sequence: [5, 10, 20, 40, null], answer: 80 },
  { difficulty: "medium", sequence: [1, 3, 9, 27, null], answer: 81 },
  { difficulty: "medium", sequence: [1, 4, 2, 5, 3, null], answer: 6 },
  { difficulty: "medium", sequence: [1, 8, 27, null, 125], answer: 64 },
  { difficulty: "medium", sequence: [2, 4, 8, 16, 32, null], answer: 64 },
  { difficulty: "medium", sequence: [1, 2, 4, 7, 11, null], answer: 16 },
  { difficulty: "medium", sequence: [2, 4, 8, 14, 22, null], answer: 32 },
  { difficulty: "medium", sequence: [3, 6, 12, 24, null], answer: 48 },
  { difficulty: "medium", sequence: [2, 5, 10, 17, null], answer: 26 },
  { difficulty: "medium", sequence: [1, 3, 6, 10, 15, null], answer: 21 },
  { difficulty: "medium", sequence: [2, 6, 12, 20, null], answer: 30 },
  { difficulty: "medium", sequence: [1, 2, 6, 24, null], answer: 120 },
  { difficulty: "medium", sequence: [4, 16, 36, 64, null], answer: 100 },

  // ---------------- HARD — compound rules, primes, recurrences ----------------
  { difficulty: "hard", sequence: [2, 3, 5, 7, 11, null], answer: 13 },
  { difficulty: "hard", sequence: [1, 3, 7, 15, 31, null], answer: 63 },
  { difficulty: "hard", sequence: [3, 5, 8, 13, 21, null], answer: 34 },
  { difficulty: "hard", sequence: [0, 3, 8, 15, 24, null], answer: 35 },
  { difficulty: "hard", sequence: [4, 9, 25, 49, null], answer: 121 },
  { difficulty: "hard", sequence: [2, 4, 7, 14, 17, null], answer: 34 },
  { difficulty: "hard", sequence: [1, 4, 3, 7, 5, null], answer: 10 },
  { difficulty: "hard", sequence: [1, 1, 2, 4, 7, null], answer: 13 },
  { difficulty: "hard", sequence: [0, 6, 24, 60, null], answer: 120 },
  { difficulty: "hard", sequence: [2, 3, 5, 9, 17, null], answer: 33 },
  { difficulty: "hard", sequence: [3, 6, 11, 20, null], answer: 37 },
  { difficulty: "hard", sequence: [1, 2, 4, 5, 10, 11, null], answer: 22 },
  { difficulty: "hard", sequence: [1, 5, 14, 30, null], answer: 55 },
  { difficulty: "hard", sequence: [10, 11, 9, 12, 8, null], answer: 13 },
  { difficulty: "hard", sequence: [1, 2, 5, 10, 17, null], answer: 26 },
  { difficulty: "hard", sequence: [21, 34, 55, 89, null], answer: 144 },
];

const DIFFICULTIES = ["easy", "medium", "hard"];

function getRandomPatterns(count, difficulty) {
  const pool = difficulty && difficulty !== "mixed"
    ? PATTERNS.filter((p) => p.difficulty === difficulty)
    : PATTERNS;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

module.exports = { PATTERNS, DIFFICULTIES, getRandomPatterns };
