# stumpr.party

A multiplayer party word game. Everyone gets the same prompt ("Name a fruit"). Rare answers score big,
shared answers split the points. Twist rounds: Letter Lock, Hivemind (match the crowd), Double Stakes.

- `index.html`, `style.css`, `app.js`, `avatar.js`: the website (static, e.g. GitHub Pages from `main`).
- `shared/`: prompts and answer lists, the answer matcher and the game rules, used by both the server and the page.
- `server/`: Cloudflare Worker (`api.stumpr.party`), one Durable Object per room, one lobby for quick play and open rooms.
- Play with bots and the Daily Stump run in the page, no server needed. Add `?local` to force everything offline.

Add prompts in `shared/prompts.js`: answers go from most to least common; `A|B` makes B another way to write A.
Bump `?v=N` in `index.html` on each release.
