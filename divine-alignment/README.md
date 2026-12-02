# Divine Alignment

A private, local-first personal operating system: goals, tasks, milestones and a Command Center, organized into My Life, Our Life and My Legacy.

This folder is a **separate app**. It is not part of the Simpli Luxe website, is never deployed by pushing to `main`, and runs only on your own computer.

## Important: where your private data lives

This code lives in a **public** GitHub repository. So:

- Your database is `data/divine-alignment.db`. Git ignores it.
- Your personal starting content is `seed/personal.json`. Git ignores it.
- Backups go in `backups/` or `data/backups/`. Git ignores both.

Nothing personal is ever committed. Keep `seed/personal.json` and your backup files somewhere safe and private (an encrypted folder or password manager attachment). If you lose them, the app code alone cannot bring them back.

## First-time setup (about 10 minutes)

You need Node.js 20.18 or newer. Check with `node -v` in Terminal. If it is missing or older, install the LTS version from nodejs.org.

1. Open Terminal and go to this folder:
   ```
   cd path/to/simpli-luxe/divine-alignment
   ```
2. Install the app's parts (one time, and again after updates):
   ```
   npm install
   ```
3. Put your personal seed file at `seed/personal.json` (Claude gave it to you separately).
4. Build and start the app:
   ```
   npm run build
   npm start
   ```
5. Open **http://localhost:3100** in your browser.
6. Enter your first name and choose a passphrase of at least 12 characters. A short sentence works well.
7. On the welcome page, click **Preview** under Personal seed, read the counts, then click **Load these records**.

To stop the app, press `Control + C` in Terminal. To open it again later, run `npm start` in this folder and visit http://localhost:3100. Your data is still there.

For day-to-day use you can also run `npm run dev` instead of build and start. It is slower but picks up code changes instantly.

## Backing up

- **In the app:** Settings, Data, **Download backup**. Saves one `.json` file with all your planning data (no sign-in details).
- **From Terminal:** `npm run backup` saves a full copy of the database into `backups/`. It works while the app is running.

Back up weekly, and before any update. Restoring is in the same Settings, Data page: choose the file, check the preview, then confirm. The app saves your current data to `data/backups/` before replacing anything.

## What is built (Phase 1)

Command Center with configurable widgets, Goal Manager, Master Task Manager, Milestones, the three life-domain pages, Archive, Settings, sign-in, backup, restore and delete. See `IMPLEMENTATION_ROADMAP.md` for the full checklist and what comes next.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Installs dependencies |
| `npm run build` then `npm start` | Runs the app at http://localhost:3100 |
| `npm run dev` | Development mode |
| `npm test` | Runs the automated tests |
| `npm run typecheck` | Checks types |
| `npm run backup` | Saves a database copy to `backups/` |

## Settings you can change

- `DA_DATA_DIR=/some/private/folder npm start` keeps the database somewhere other than `data/`.
- `DA_SECURE_COOKIES=1` is required if the app is ever served over HTTPS. Do not host it anywhere without reading `PRIVACY_SECURITY.md` first.

## More documentation

`PRODUCT_REQUIREMENTS.md`, `DESIGN_SYSTEM.md`, `DATA_MODEL.md`, `PRIVACY_SECURITY.md`, `IMPORT_GUIDE.md`, `IMPLEMENTATION_ROADMAP.md`, `TESTING.md`, `CHANGELOG.md`, and `CLAUDE.md` (instructions for future Claude Code sessions).
