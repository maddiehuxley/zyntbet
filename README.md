# Blackjack — Last One Standing

A simple, no-money blackjack game. Either solo vs bots, or pass-and-play locally with friends. Everyone starts with equal credits, and the last player standing wins.

Zero dependencies, zero build step. Pure HTML/CSS/JS.

## Run locally

Just open `index.html` in a browser. Or use a tiny local server:

```bash
npx serve .
# or
python3 -m http.server 3000
```

## Deploy to Vercel

**Option A — drag and drop (easiest):**
1. Go to [vercel.com/new](https://vercel.com/new)
2. Sign in (GitHub/GitLab/email — free)
3. Drag the whole project folder into the upload area
4. Click Deploy. Done — you get a live URL.

**Option B — CLI:**
```bash
npm i -g vercel
cd blackjack
vercel
```
Follow the prompts, accept all defaults.

**Option C — GitHub integration:**
1. Push this folder to a new GitHub repo
2. On Vercel, click **Add New → Project**, pick the repo, hit Deploy
3. Future pushes auto-deploy

No build settings needed — Vercel auto-detects a static site.

## Files

- `index.html` — structure
- `style.css` — glass UI, blue/green palette
- `script.js` — game logic

## Ideas for v2

- Real multiplayer (needs a backend — Pusher, Supabase Realtime, or a tiny WebSocket server on the Nuremberg box would work)
- Double down / split
- Customisable ante per round
- Sound effects
- Persistent leaderboard
