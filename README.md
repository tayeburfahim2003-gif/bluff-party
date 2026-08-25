# Bluff Party 🎭

A Fibbage-style multiplayer party game. One screen hosts the game (TV/laptop),
players join and play from their own phones — no app install needed.

## How to run locally

1. Install [Node.js](https://nodejs.org) (v18+) if you don't have it.
2. In this folder, run:
   ```
   npm install
   npm start
   ```
3. Open `http://localhost:3000` on your computer -> click **"Host a Game"**.
4. On your phone (same wifi network), open `http://<your-computer's-local-ip>:3000`
   -> click **"Join a Game"** -> enter the room code shown on the host screen.

   To find your local IP: on Mac/Linux run `ipconfig getifaddr en0` or `hostname -I`;
   on Windows run `ipconfig` and look for IPv4 Address.

## How to deploy publicly (so anyone can play, not just same-wifi)

Deploy the whole project to a free host that supports Node.js + WebSockets:
- **Render.com** (free tier) — easiest, just connect your GitHub repo
- **Railway.app** — similar, also has a free tier
- **Fly.io** — slightly more advanced but very fast

Steps (Render example):
1. Push this project to a GitHub repo.
2. On Render: New -> Web Service -> connect your repo.
3. Build command: `npm install`
4. Start command: `npm start`
5. Once deployed, you get a public URL like `https://bluff-party.onrender.com`
   — share that link + room code with friends, no matter where they are.

## Project structure

```
bluff-party/
├── package.json
├── server/
│   ├── index.js      <- game server: rooms, real-time sync, scoring
│   └── prompts.js     <- trivia question bank
└── public/
    ├── index.html      <- landing page
    ├── host.html/js    <- big screen view (shows prompts, live progress, results)
    ├── player.html/js  <- phone view (join, answer, vote)
    └── style.css
```

## How the game works

1. Host opens the site, clicks "Host a Game" -> gets a 4-letter room code.
2. Players join on their phones with that code + their name + pick a character avatar.
3. Host picks a category and number of rounds, then clicks Start. Each round:
   - Everyone sees a real trivia fact with a blank, and writes a fake answer.
   - All fake answers + the ONE real answer get shuffled and shown anonymously.
   - Everyone votes for the answer they think is true (can't vote your own).
   - Scoring: +1000 for finding the truth, +500 for every person you fooled.
4. After all rounds, final leaderboard is shown, and results are saved to the
   permanent all-time leaderboard at /leaderboard.html.

## Capacity

- Up to 30 players per room, 20 character avatars to choose from.
- 89 trivia prompts across 7 categories (animals, science, history, geography,
  pop-culture, food, human body) - host can pick a specific category or mix all.
- Games can run 5-20 rounds, host's choice.
- A persistent all-time leaderboard (SQLite, via `server/db.js`) tracks every
  player's total score, games played, wins, and best single-game score across
  every game ever played on the server - visible publicly at `/leaderboard.html`.

**Note on the leaderboard's persistence:** it's stored in a local SQLite file
(`bluff-party.db`). This survives fine while the server keeps running, but
Render's **free tier** uses temporary disk storage that can be wiped on
restart/redeploy/sleep-wake cycles. For a leaderboard that's guaranteed
permanent, you'd want Render's paid persistent disk, or to swap in a free
hosted database (e.g. Supabase's free Postgres tier) - a config change, not
a rewrite, when you're ready for that step.

## Why this is a good portfolio project

- Real-time multiplayer sync via WebSockets (Socket.io) — a genuinely hard,
  in-demand skill that most beginner portfolios don't attempt.
- Server-authoritative game state machine (lobby -> answering -> voting -> results)
  handles concurrent players, disconnects, and race conditions safely.
- Clean separation of concerns: server owns all game logic, clients just render state.
- Fully playable, demoable live in an interview (host on your laptop, interviewer
  joins from their phone).

## Ideas to extend it further (great for "what would you add next" interview questions)

- Persist rooms/scores to a database (SQLite/Postgres) so games survive server restarts.
- Add a timer per round (currently untimed).
- Let the host pick a prompt category or upload custom prompts.
- Add reconnect handling (if a player's phone drops wifi mid-game).
- Add sound effects / animations for reveals.
