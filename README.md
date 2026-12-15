# Xenova

Xenova is a full-stack MERN application that helps students manage their **finances** and **productivity** in one place: track income and expenses against a monthly budget, run Pomodoro-style focus sessions, and log extracurricular activities with certificates — all wrapped in a calm, Linear/Notion-inspired interface.

## Tech stack

**Frontend:** React 18 (Create React App), React Router 6, Axios, Tailwind CSS, Recharts, Lucide React. Fonts are self-hosted with @fontsource: Shippori Mincho (headings), Plus Jakarta Sans (text), JetBrains Mono (timer).
**Backend:** Node.js, Express, MongoDB, Mongoose, JWT (httpOnly cookies), bcryptjs, Multer
**Tooling:** Concurrently, Nodemon. The art and audio generators in `tools/` use Python 3 (numpy, OpenCV, cairocffi, scipy) and are only needed to regenerate assets.

## Project structure

```text
xenova/
├── package.json           # root scripts + backend dependencies
├── server/                # Express API (models, controllers, routes, tests)
├── client/
│   ├── public/
│   │   ├── brand/         # the official logo (master copy + resized copies)
│   │   ├── art/<scene>/   # layered WebP landscapes: day/night sky, clouds, land, mist, front, rays, thumb
│   │   └── audio/         # ambience loops, music beds and interaction sounds (MP3)
│   └── src/
│       ├── scenes/        # LivingScene (layered parallax backgrounds) + canvas particles
│       ├── characters/    # Haru, Ren, Yuki, Aiko: outfit designs, SVG rig, animator
│       ├── worlds/        # WorldStage (click-to-walk), GardenWorld, MountainWorld
│       ├── focus/         # the seven Focus environments and their effects
│       ├── study/         # audio engine, StudyRoom (sound + atmosphere preferences)
│       ├── components/ pages/ context/ hooks/ utils/ services/
└── tools/
    ├── art/               # procedural landscape, interior and sprite painters
    ├── audio/             # ambience / music / sound-effect generator
    └── testing/           # API integration tests, browser end-to-end tests, test fixture
```

## Design system

Two intentional themes, switched in Settings → Appearance (Light, Dark or System), or with the moon/sun button:

- **Light – "morning meadow":** warm ivory surfaces, moss-green brand (`rgb(47 125 84)`), daylight landscapes.
- **Dark – "moonlit":** deep forest-night surfaces, soft jade brand (`rgb(117 199 150)`), night versions of every landscape (moon, stars, fireflies, lit windows).

Tokens live in `client/src/index.css` as CSS variables (`--canvas`, `--surface`, `--glass`, `--ink`, `--mute`, `--brand`, ...) and are exposed to Tailwind in `client/tailwind.config.js`. Shared classes: `.glass`, `.btn-*`, `.input`, `.label`, `.badge`, `.glass-chip`, `.float-btn`.

**Living backgrounds.** Every page sits on a layered landscape (`AmbientBackground` → `LivingScene`): login/register – mountain valley; Dashboard – meadow; Finance – calm lake; Calendar – grove; Growth – valley; everything else – pine forest. A small WebGL compositor (`scenes/livingGL.js`) animates each painted scene using per-scene motion maps exported by the art pipeline: trees and grass sway, clouds drift, water ripples and glints, mist and light breathe, and in the cabin and other interiors the outdoor view behind the window moves. Particles (pollen, fireflies, petals, rain, snow) float on a canvas. If WebGL is unavailable the same painted layers are shown with CSS motion. Motion stops when the user turns **Motion** off (Focus toolbar or Settings → *Scene motion*), when the OS asks for reduced motion (unless the user allows it in Settings), while the scene is scrolled out of view and while the tab is hidden.

### Brand assets

Everything is in `client/public/brand/`. The official logo is never redrawn; the resized files are copies of it.

| File | Use |
|---|---|
| `xenova-logo-original.png` | The supplied logo, byte-for-byte (SHA-256 `37069ef1…9767`). Master copy: do not edit. |
| `xenova-logo-trimmed.png`, `-360.png`, `-200.png` | The same logo with the empty transparent border trimmed, at three sizes |
| `xenova-emblem-192.png`, `-96.png` | A crop of the logo's emblem (no wordmark) for the collapsed sidebar and small icons |

`client/public/` also contains `favicon.ico`, `favicon-16/32/48.png`, `apple-touch-icon.png`, `logo192.png` and `logo512.png`, made from the emblem crop on a white tile. In dark mode the logo sits on a soft ivory plate so its dark wordmark stays legible; the logo itself is not recoloured.

## 1. Prerequisites

- **Node.js** v18 or later ([nodejs.org](https://nodejs.org))
- **MongoDB** — either:
  - a local MongoDB instance (`mongod` running on `127.0.0.1:27017`), or
  - a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster and its connection string

## 2. Get the project onto your machine

Copy/clone the `xenova/` folder to your computer, then open a terminal inside it.

## 3. Install dependencies

Install the backend dependencies (from the project root) and the frontend dependencies (inside `client/`):

```bash
# from the xenova/ root
npm install

# frontend dependencies
cd client
npm install
cd ..
```

Or, in one step: `npm run install-all`. `npm ci` (in the root and in `client/`) installs the exact versions in the lockfiles, which include the latest in-range security fixes.

## 4. Configure environment variables

Copy the example env file and fill in your own values:

```bash
cp server/.env.example server/.env
```

Edit `server/.env`:

```env
PORT=5001
MONGO_URI=mongodb://127.0.0.1:27017/xenova     # or your Atlas connection string
JWT_SECRET=replace_this_with_a_long_random_string
CLIENT_URL=http://localhost:3000
NODE_ENV=development
```

Never commit `server/.env` — it's already excluded via `.gitignore`.

## 5. Run the app

From the project root:

```bash
npm run dev
```

This starts the Express API and the React dev server together (via `concurrently`).

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:5001/api

You can also run each side independently:

```bash
npm run server   # Express API only, with nodemon
npm run client   # React dev server only
```

## 6. Create an account

Open http://localhost:3000, click **Create one**, and register. You'll be redirected straight to your dashboard.

## How authentication works

- On register/login, the server signs a JWT and sets it as an **httpOnly cookie** (`token`) — it's never exposed to client-side JavaScript or stored in `localStorage`.
- Axios is configured with `withCredentials: true` so the cookie is sent automatically with every request.
- Protected API routes run through `authMiddleware.js`, which verifies the cookie and attaches the authenticated user to `req.user`.
- Logging out clears the cookie server-side.

## Where certificates are stored

Uploaded certificates (for Activities) are saved to `server/uploads/` on disk and served statically at `http://localhost:5001/uploads/<filename>`. Only PDF, PNG, JPG, and WEBP files up to 5MB are accepted. This folder is git-ignored except for a `.gitkeep` placeholder.

## API overview

| Area | Endpoint | Description |
|---|---|---|
| Auth | `POST /api/auth/register` | Create an account |
| Auth | `POST /api/auth/login` | Log in |
| Auth | `GET /api/auth/me` | Get the current user (401 when signed out) |
| Auth | `GET /api/auth/session` | Who is signed in: `{ user }` or `{ user: null }` (used on page load) |
| Auth | `PUT /api/auth/me/password` | Change password (needs the current one) |
| Auth | `PUT /api/auth/me` | Update name / monthly budget |
| Auth | `POST /api/auth/logout` | Clear the auth cookie |
| Finance | `GET/POST /api/finance/transactions` | List / create transactions |
| Finance | `PUT/DELETE /api/finance/transactions/:id` | Update / delete a transaction |
| Finance | `GET /api/finance/summary` | Income, expenses, budget usage, trends |
| Productivity | `GET/POST /api/productivity/focus-sessions` | List / log Pomodoro sessions |
| Productivity | `GET/POST /api/productivity/activities` | List / create activities (multipart for uploads) |
| Productivity | `PUT/DELETE /api/productivity/activities/:id` | Update / delete an activity |
| Productivity | `GET /api/productivity/summary` | Streak, today's focus minutes, upcoming activities |
| Productivity | `GET/POST /api/productivity/subjects`, `PUT/DELETE /api/productivity/subjects/:id` | Subjects and their topics |
| Productivity | `GET/POST /api/productivity/blocks`, `PUT/DELETE /api/productivity/blocks/:id` | Calendar study blocks |
| Productivity | `GET/PUT /api/productivity/preferences` | Theme, focus scene, sound and motion settings (PUT merges) |
| Productivity | `POST /api/productivity/timer` | Server clock for focus sessions (start/pause/finish) |
| Productivity | `GET/PUT /api/productivity/growth`, `POST /api/productivity/growth/discover` | Growth World progress, companion, discoveries |
| Productivity | `GET /api/productivity/heatmap` | Study heatmap |

All finance and productivity routes are protected and scoped strictly to the authenticated user.

## Troubleshooting

- **"MongoDB connection error"** — make sure `mongod` is running locally, or that your Atlas connection string in `server/.env` is correct and your IP is allow-listed on Atlas.
- **CORS or cookie issues** — confirm `CLIENT_URL` in `server/.env` matches the URL you're opening the app from (`http://localhost:3000` by default).
- **Certificate upload rejected** — only PDF, PNG, JPG, and WEBP under 5MB are accepted (the API answers 400 for a wrong type, 413 for a file that is too large).
- **MongoDB Atlas** — use the `mongodb+srv://…` string from Atlas → Connect → Drivers as `MONGO_URI`, add your IP under Network Access, and keep the database name in the path (e.g. `/xenova`). The app needs no Atlas-specific code; the same Mongoose connection works for local MongoDB and Atlas.
- **Text looks too small or crowded** — the layouts are tested at 1265×590 (a 1080p laptop at 150 % scaling) and on phones; if your browser zoom is above 100 %, the Focus page switches to its compact layout automatically.

## Features

- **Finance:** transactions, monthly budget, charts. **Calendar:** study blocks. **Subjects, Activities, Settings** as before.
- **Subjects** (`/subjects`): subjects with priority, target hours and exam date; topics with Not started → In progress → Completed; log study time; delete with confirmation.
- **Focus** (`/focus`): seven full-screen environments – Cozy Study Room, Japanese Garden, Forest Cabin, Mountain Retreat, Rainy Window, Starry Night, Ocean Sanctuary – each with its own interaction (lamp, petals, fireplace, snowfall, rain on glass plus optional distant thunder, moon glow, sun glints) and curtains where there is a window. Pomodoro modes, browser fullscreen with an exit button, Hide controls, and controls that dim when idle.
- **Sound:** off by default; nothing plays until the user presses Play. Per-environment ambience, optional music bed, mute, volume, fades and crossfades (one track per channel, never stacked). Preferences are saved to the account.
- **My Growth World** (`/growth`): Bloom Garden and Mountain Journey. The chosen companion (Haru, Ren, Yuki or Aiko) only moves when the user clicks or taps (or uses the arrow keys), walks with a full walk cycle, turns, and stops at the destination. Places unlock from **verified** focus sessions only; study achievements and exploration records are stored separately and cannot be claimed twice.

## Tests

Start MongoDB, the API (`npm run server` or `node server/server.js`) and the client (`npm start --prefix client`) with `server/.env` pointing at a database whose name contains `test` (for example `mongodb://127.0.0.1:27017/xenova_test_isolated`). The test tools refuse any other database.

```bash
# server unit tests (no database needed)
cd server && node --test test/*.test.js && cd ..

# API tests against the running API (they register throwaway users)
export API=http://localhost:5001/api MONGO_URI=mongodb://127.0.0.1:27017/xenova_test_isolated
node --test tools/testing/api.integration.test.js      # auth, finance, calendar, preferences, focus, growth
node --test tools/testing/api.extended.test.js         # session, subjects/topics/study logging, activities + uploads,
                                                       # two-user data isolation, password change, partial preference saves

# browser tests (Python 3 + Playwright + Chrome; API on 5001, client on 3000)
MONGO_URI=$MONGO_URI node tools/testing/seed-explorer.js   # test account with 15 verified study days
python3 tools/testing/e2e_browser.py          # 49 checks: auth, focus timer/fullscreen/sound, calendar, finance, settings
python3 tools/testing/e2e_full.py             # 46 checks at 1265x590 (a 1080p laptop at 150 %): every route in both themes,
                                              # navigation, subjects, activities, focus layout/scenes/modes/sound, mountain, leaks
python3 tools/testing/e2e_growth_movement.py  # 26 checks: walking in every direction, facing, obstacles, re-clicks, avatar switching
python3 tools/testing/contrast_audit.py 1265 590 light / /login /dashboard /subjects /focus:study   # WCAG contrast from real pixels
python3 tools/testing/e2e_polish.py           # 47 checks: heatmap contrast, Focus toolbar, moving backgrounds in all 7 scenes,
                                              # sound/haptic gating, greetings, sitting on the bench, blinking
```

## Regenerating art and audio (optional)

The shipped WebP and MP3 files are complete; regeneration is only needed to change them.

```bash
pip install numpy opencv-python-headless cairocffi scipy pillow
gcc -O3 -shared -fPIC -o /tmp/xenova_libterrain.so tools/art/terrain.c   # terrain renderer
python3 tools/art/build_all.py client/public/art /tmp/art-preview          # landscapes
python3 tools/art/scene_interiors.py client/public/art /tmp/art-preview    # study, cabin, rainy window
python3 tools/art/manifest.py client/public/art client/src/scenes/art-manifest.json
python3 tools/audio/gen_audio.py client/public/audio                       # needs ffmpeg
```

Always re-run `manifest.py` after changing art: the client only loads layers listed in the manifest.
