# Sheikh Al-Safi — Engineering Handoff

Persian (RTL) single-page marketing site for a traditional Iranian sweets shop (baklava, halva, knafeh),
plus a lightweight admin panel and a zero-dependency Node.js backend.
This document is everything another engineer or coding agent needs to take over, host it, and harden it.

---

## 1. Current state

| Area | Status |
|---|---|
| Public site (`index.html`) | Done — hero with product switcher, scroll-scrubbed video, category rows, product grid, story section with video, Instagram band, order section, footer |
| Order flow | Done — cart + order form, no online payment (phone confirmation) |
| Admin panel (`admin.html`) | Done — orders / products / branches / settings, password login |
| Backend (`server.js`) | Done — plain Node `http`, no npm dependencies, JSON-file storage |
| Auth | Password (scrypt) + HMAC-signed bearer token, 12h expiry |
| Tests | 19 end-to-end API checks executed manually, all passing |
| Not done | HTTPS/reverse proxy, real DB, image upload from panel, SMS notifications, rate limiting, backups, i18n |

Everything is static files + one Node process. There is no build step, no bundler, no framework.

---

## 2. Repository layout

```
/
├── index.html               public site (HTML + CSS + JS in one file)
├── admin.html               admin panel (HTML + CSS + JS in one file)
├── server.js                HTTP server + JSON API (Node core modules only)
├── package.json             name/scripts only, zero dependencies
├── start-server.bat         Windows helper for local runs
├── data/                    JSON "database" — created on first run, git-ignored
│   ├── products.json
│   ├── branches.json
│   ├── orders.json
│   └── config.json          admin password hash + HMAC secret + site contacts
└── assets (flat, same folder)
    ├── logo-sheikhalsafi.svg
    ├── baklava-scroll.mp4 / baklava-poster.jpg      scroll-scrubbed film section
    ├── story-chef.mp4 / story-chef-poster.jpg       looping video in story section
    ├── shot-{baklava,halva,knafeh}.webp             transparent hero product shots
    ├── thumb-{baklava,halva,knafeh}.webp            hero switcher thumbnails
    └── p-{baklava,halva,knafeh}.jpg                 category row images
```

Static files are served from the repository root by `server.js`; `/data/*` is explicitly blocked.

---

## 3. Run locally

```bash
node server.js            # or: npm start
# site  → http://localhost:3000
# admin → http://localhost:3000/admin.html
```

- Node 16+ (tested on Node 22). No `npm install` needed.
- Port override: `PORT=8080 node server.js`.
- First boot seeds `data/` with 4 products, 3 branches, empty orders, and default password `shakhsafi`.
  **Change it before going live** (Settings tab, or delete `data/config.json` and reseed).

---

## 4. API contract

Base URL = same origin. All bodies and responses are JSON, UTF-8. CORS is currently `*` (see Security).

### Public

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/products` | — | `Product[]` (active only, sorted by `order`) |
| GET | `/api/branches` | — | `Branch[]` (active only) |
| GET | `/api/settings` | — | `{phone, instagram, telegram}` |
| POST | `/api/orders` | `{name, phone, branchId, note, items:[{id, qty}]}` | `201 {ok:true, code:"SS-0001"}` |

`POST /api/orders` validation: name ≥ 2 chars, phone ≥ 10 digits (Persian digits normalised), 1–20 items,
`qty` clamped to 0.5–20. **Prices are re-read from the database server-side** — the client cannot set a price.

### Admin — `Authorization: Bearer <token>` required

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/admin/login` | `{password}` → `{token}` (HMAC-signed, 12h) |
| GET | `/api/admin/overview` | counts + revenue of confirmed/ready/done orders |
| GET / PUT | `/api/admin/products` | read all (incl. inactive) / replace whole array `{products:[...]}` |
| GET / PUT | `/api/admin/branches` | same pattern `{branches:[...]}` |
| GET | `/api/admin/orders` | all orders, newest first |
| PATCH | `/api/admin/orders/:id` | `{status?, adminNote?}` |
| DELETE | `/api/admin/orders/:id` | remove order |
| GET / PUT | `/api/admin/settings` | site contact info `{site:{...}}` |
| POST | `/api/admin/password` | `{current, next}` (next ≥ 6 chars) |

Errors: `{error:"<Persian message>"}` with 400 / 401 / 404 / 500. 401 makes the panel log out.

### Data models

```jsonc
// Product
{ "id":"p1", "name":"باقلوای لوزی پسته‌ای", "en":"BAKLAVA", "category":"باقلوا",
  "desc":"…", "price":480000, "unit":"کیلو", "image":"p-baklava.jpg",
  "active":true, "order":1 }

// Branch
{ "id":"b1", "name":"تهران — ولیعصر", "address":"…", "phone":"۰۲۱–…",
  "hours":"۹ تا ۲۲", "active":true }

// Order
{ "id":"o…", "code":"SS-0001", "createdAt":"ISO", "updatedAt":"ISO",
  "status":"new|confirmed|ready|done|canceled",
  "customer":{ "name":"…", "phone":"0912…", "note":"…" },
  "branchId":"b1", "branchName":"تهران — ولیعصر",
  "items":[{ "id":"p1","name":"…","unit":"کیلو","qty":1.5,"unitPrice":480000,"sum":720000 }],
  "total":930000, "adminNote":"…" }
```

Prices are integers in **Toman**. Quantities are decimals in 0.5 steps.

---

## 5. Front-end notes (for anyone editing the site)

- **RTL Persian**, fonts loaded from Google Fonts: Vazirmatn (UI), Bodoni Moda (Latin display), Lalezar (Persian display).
- Palette derives from the logo: brown `#594A42` (primary/text), `#43372F`, sand `#D8C1A0`, ivory `#FAF4EA`, gold `#CCAD62`.
- **Scroll-scrubbed video**: `.film-track` is 360vh tall with a sticky child; scroll progress maps to `video.currentTime`
  with lerp smoothing (scrolling up rewinds). `baklava-scroll.mp4` is encoded **all-intra (`-g 1`)** so seeking is smooth —
  keep that flag if it is ever re-encoded.
- Two known CSS traps, already handled: `body{overflow-x:clip}` (not `hidden`, which breaks `position:sticky`) and
  `.film-track{padding:0}` (the generic `section` padding broke the sticky frame).
- The product grid and footer branches are re-rendered from the API on load; if the API is unreachable the page falls
  back to the static markup (so opening `index.html` from disk still looks right).
- When opened as `file://`, both pages target `http://localhost:3000` (that is why CORS is enabled).

---

## 6. Security review — must fix before public launch

1. **CORS is `*`.** Restrict to the production origin, or drop CORS entirely once both pages are served by the same origin.
2. **No rate limiting** on `POST /api/orders` and `/api/admin/login`. Add per-IP throttling (e.g. 5 login attempts / 15 min, 10 orders / hour).
3. **Token in `sessionStorage`** — fine for a small internal panel; move to an httpOnly cookie + CSRF token if you want stricter.
4. **No HTTPS** in `server.js` by design — terminate TLS at Nginx / Caddy / the platform's proxy.
5. **`data/` is a flat file store** with no locking. It is fine for tens of orders a day; concurrent writes under real load can interleave.
   Migration path in §7.
6. **Default password** `shakhsafi` must be changed; `config.json` holds the scrypt hash and the HMAC secret — never commit it (already git-ignored).
7. Add a backup job for `data/` (or the DB) — the orders live there.

---

## 7. Suggested next steps for the deployment agent

Priority order — each step is independently shippable:

1. **Host as-is.** Node 18+ container or a VM, Nginx/Caddy in front with HTTPS, persistent volume mounted at `/app/data`.
   `PORT` comes from the environment. This alone gives a working production site.
2. **Move secrets to env:** read `ADMIN_PASSWORD_HASH` and `TOKEN_SECRET` from `process.env` with the current
   `config.json` values as fallback, so containers stay stateless for secrets.
3. **Swap the storage layer.** `server.js` touches data only through `readJSON` / `writeJSON` and the `db` object
   (~30 lines) — replace those with SQLite (`better-sqlite3`) or Postgres. Keep the API responses byte-compatible so
   the front-end needs no changes. Suggested tables: `products`, `branches`, `orders`, `order_items`, `config`.
4. **Notifications:** SMS or Telegram message to the shop when a new order arrives (Kavenegar / SMS.ir are common in Iran).
5. **Image upload** in the admin panel (currently the image filename is typed manually); store under `/uploads`, validate mime + size.
6. **Order statuses over time:** add an `order_events` log if the shop wants an audit trail.
7. **SEO/performance:** add `<meta name="description">`, Open Graph tags, `loading="lazy"` on category images,
   and serve the two MP4s from a CDN if traffic grows (they are ~4.4 MB combined).

Acceptance criteria for the hosted result:

- `https://<domain>/` renders the site; the hero switcher, scroll-video and story video all work.
- `https://<domain>/admin.html` logs in with the production password and lists orders.
- Submitting an order from the site creates a record visible in the panel within one refresh.
- Data survives a container restart / redeploy.
- `/data/*` is not reachable over HTTP.

---

## 8. Content still to be replaced (business, not engineering)

Placeholders left in `index.html` and the seed data: branch addresses, phone numbers, Instagram/Telegram handles,
"since 1979" claim, the trust badges in the footer, and product prices. All of these are editable from the admin panel
except the footer copy, which is inline in `index.html`.
