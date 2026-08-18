# Agent brief — deploy Sheikh Al-Safi with a real backend

Paste the block below to the deployment agent (atoms.dev or similar) after giving it access to this repository.

---

## Prompt to paste

> **Goal:** take this repository live at a public HTTPS URL, with a persistent backend and a working admin panel.
>
> **What the repo already contains:** a Persian (RTL) static marketing site (`index.html`), an admin panel
> (`admin.html`), and a zero-dependency Node.js server (`server.js`) that serves both plus a JSON API.
> Storage is JSON files under `data/`. There is no build step and no npm dependencies.
> Read `HANDOFF.md` first — it has the full API contract, data models and known issues.
>
> **Tasks, in order:**
>
> 1. **Deploy as-is.** Node 18+, start command `node server.js`, port from `process.env.PORT` (defaults to 3000).
>    Mount a persistent volume at the app's `data/` directory — it holds products, branches, orders and the admin
>    password hash. Put HTTPS in front. Verify: site loads, admin login works, an order placed on the site appears
>    in the panel, and data survives a redeploy.
> 2. **Move secrets to environment variables.** Support `TOKEN_SECRET` and `ADMIN_PASSWORD_HASH`
>    (scrypt, format `salt:hash`, same as today), falling back to `data/config.json` when unset. Never commit secrets.
> 3. **Replace the JSON file store with a real database** (SQLite is enough; Postgres if the platform prefers it).
>    All data access is funnelled through `readJSON` / `writeJSON` and the `db` object in `server.js` — roughly 30 lines.
>    **The HTTP API responses must stay byte-compatible**, because the front-end depends on their exact shape.
>    Suggested schema: `products`, `branches`, `orders`, `order_items`, `config`. Write a one-off migration that
>    imports any existing `data/*.json`.
> 4. **Harden:** restrict CORS to the production origin (it is `*` today), add rate limiting on `POST /api/orders`
>    and `POST /api/admin/login`, add security headers, and set up a daily backup of the database.
> 5. **Notify the shop on a new order** — Telegram bot message or an Iranian SMS provider (Kavenegar / SMS.ir),
>    configured through env vars, failing silently if unset.
>
> **Constraints:**
> - Keep the front-end files working unchanged; do not introduce a bundler or a framework unless a task requires it.
> - Keep all user-facing strings in Persian; the site is RTL.
> - No online payment — orders are confirmed by phone. Prices are display-only, in Toman.
> - `data/` (or the DB) must never be reachable over HTTP.
> - Do not re-encode `baklava-scroll.mp4`; it is intentionally all-intra so scroll-scrubbing stays smooth.
>
> **Definition of done:**
> - Public HTTPS URL serving the site and `/admin.html`.
> - Admin password changed from the default `shakhsafi` and stored as a hash outside the repo.
> - An end-to-end test: place an order → it appears in the panel → confirm it → status persists after a restart.
> - A short README section describing how to deploy, roll back, and restore a backup.

---

## Facts the agent will ask for

| Item | Value |
|---|---|
| Runtime | Node.js ≥ 16 (tested on 22), no dependencies |
| Start command | `node server.js` (`npm start`) |
| Port | `process.env.PORT`, default `3000` |
| Persistent path | `./data` |
| Health check | `GET /api/products` → `200` with a JSON array |
| Static assets | served from the repo root by the same process |
| Default admin password | `shakhsafi` — change on first login |
| Approx. repo size | ~6 MB, mostly two MP4 files |

## Environment variables (target state — step 2)

```
PORT=3000
TOKEN_SECRET=<random 64 hex chars>
ADMIN_PASSWORD_HASH=<salt:scrypt-hash>
# optional, step 5
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
SMS_API_KEY=
```

Generate values locally:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"                     # TOKEN_SECRET
node -e "const c=require('crypto'),s=c.randomBytes(16).toString('hex');console.log(s+':'+c.scryptSync(process.argv[1],s,32).toString('hex'))" "MY-NEW-PASSWORD"
```
