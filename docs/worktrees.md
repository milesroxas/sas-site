# Worktrees

Development runs in [T3 Code](https://github.com/pingdotgg/t3code): each thread works in its own git worktree under `~/.t3/worktrees/sas-site/`. Each worktree gets its own `.env`, dev port and Postgres database, so any number of them can run at once. The scripts live in `scripts/worktree/`. A plain `git worktree` in a terminal uses the same scripts.

Conductor ran these scripts until 2026-12-11, from `.conductor/`. They moved here when Conductor was retired for this repo.

## First-time setup

1. The main checkout is `~/Developer/sas/sas-site`. Every worktree is a worktree of it, and its `.env` is the one each worktree copies. The scripts never `git pull` it.
2. Make sure the main dev DB `payload` has content (dev TUI → Pull production content). New worktrees clone it.
3. Save these as the project's scripts in T3 Code (stored in T3 Code, not in this repo). Setup runs the main checkout's copy, so a worktree cut from an older branch still sets up. Each command falls back to `.conductor/`, where the scripts lived before 2026-12-11:

   | Project script | Command | When |
   |---|---|---|
   | Setup worktree | `R="${T3CODE_PROJECT_ROOT:-.}"; bash "$R/$(test -d "$R/scripts/worktree" && echo scripts/worktree || echo .conductor)/setup.sh"` | Automatically on worktree create |
   | Dev | `bash "$(test -d scripts/worktree && echo scripts/worktree || echo .conductor)/run-dev.sh"` | Play button |
   | Storybook | `bash "$(test -d scripts/worktree && echo scripts/worktree || echo .conductor)/run-storybook.sh"` | Manual |
   | Prune worktree DBs (dry run) | `bash "$(test -d scripts/worktree && echo scripts/worktree || echo .conductor)/prune-dbs.sh"` | Manual; add `--yes` in a terminal to drop |

In the main checkout (a T3 thread in local mode) `setup.sh` refuses, since the main checkout keeps its own `.env`, DB `payload` and port 3001, and `run-dev.sh` is plain `pnpm dev`.

## What a worktree gets

| Thing | Where it comes from |
|-------|---------------------|
| Worktree | `~/.t3/worktrees/sas-site/<thread dir>`, made by T3 Code |
| Base | `origin/dev`: setup fast-forwards a fresh worktree onto it, whatever local branch T3 started from (rules in `start_from_origin_dev`, `scripts/worktree/setup.sh`; `WORKTREE_KEEP_BASE=1` skips it) |
| `.env` | Copied from the main checkout (`$T3CODE_PROJECT_ROOT`, or the git main worktree in a terminal). Only `POSTGRES_URL`, `NEXT_PUBLIC_SERVER_URL` and `DEV_PORT` are rewritten. Re-run setup to pick up a changed main `.env` |
| Ports | T3 Code hands out none. Setup takes the first even port in 3200–3298 that no other worktree's `.env` claims and nothing listens on, stores it as `DEV_PORT`, and Storybook runs on `+1` |
| Database | `payload_<worktree dir>` in the one shared `sas-site-postgres-1` container (port 54320), cloned from the main dev DB `payload` |
| Media / R2, Resend, Sentry, … | Shared with the main checkout: same keys, same buckets |

Setup copies only `.env`. Never copy `.env.production.pulled` into a worktree: it holds Neon production credentials. The scripts and the dev TUI read the main checkout's copy instead.

Never create `.env.local` in a worktree. Next.js loads it **over** `.env`, and `vercel env pull` writes it by default with `POSTGRES_URL` = Neon production, so dev push would then offer to drop production tables. `lib.sh` refuses to run setup/dev/storybook while `.env.local` or `.env.development.local` names any DB other than the worktree's (`mv .env.local .env.local.neon-bak`). Pull production env only from the main checkout via the dev TUI, which writes `.env.production.pulled`.

### Isolation from milesroxas-site and other repos

- Docker: compose project `sas-site`, container `sas-site-postgres-1`, volume `sas-site_postgres_data`, host port 54320. milesroxas-site has its own project, container, volume and port (54330). `ensure_postgres` refuses to run when 54320 is published by any other compose project or held by another process.
- Ports: each repo has its own worktree range (sas-site 3200–3298, milesroxas-site 3300–3398). A dev server orphaned from an earlier session (in any repo) can still hold a port, so `run-dev.sh` and `run-storybook.sh` refuse to start on a taken port and print the owning pid and checkout. Stop the stale server (`kill <pid>`) and run again; never fall back to another port, or the worktree's stored URL opens the wrong site.

## Scripts

| Script | When | What |
|--------|------|------|
| `setup.sh` | Worktree created; re-runnable | Fast-forward a fresh worktree to `origin/dev`, copy `.env`, pick `DEV_PORT`, rewrite `POSTGRES_URL` / `NEXT_PUBLIC_SERVER_URL`, `pnpm install`, start postgres if needed, create the worktree DB |
| `run-dev.sh` | Dev (play button) | Re-ensure postgres + DB, `next dev -p $DEV_PORT` |
| `run-storybook.sh` | Storybook | `storybook dev -p $((DEV_PORT+1))` |
| `prune-dbs.sh` | Manual | Drop worktree DBs no live worktree references (dry run unless `--yes`) |

All of them source `lib.sh`, run from the worktree directory, and only touch the DB named in the worktree's `.env`. They need the local Docker container and the main checkout's `.env`.

### Database identity

The DB is keyed on the worktree **directory** (`payload_<worktree dir>`, symlinks resolved), and once `.env` exists its `POSTGRES_URL` is the source of truth, so setup re-runs and prune agree on one database.

T3 Code runs Setup when it creates a worktree, and Dev can start before Setup finishes, so the two take turns creating the DB: a lock directory `worktree-db.lock` in the worktree's git dir (`git rev-parse --absolute-git-dir`) holds the running script's pid, and the second run waits, then finds the DB made. A lock whose pid is gone is cleared on the next run.

Setup and Dev mark each worktree DB with the comment `worktree`, and `prune-dbs.sh` only considers marked DBs (`conductor-workspace`, the older mark, counts too). A hand-made DB (`payload_x`) has no mark, so prune never drops it. T3 Code has no hook when it removes a worktree, so prune is the only cleanup; run it now and then:

```bash
bash scripts/worktree/prune-dbs.sh        # list orphans
bash scripts/worktree/prune-dbs.sh --yes  # drop them
```

Prune counts T3 worktrees (`~/.t3/worktrees/sas-site`) and every git worktree of the checkout as live.

### Seeding and reseeding

New worktree DBs are cloned from the main dev DB `payload` (`CREATE DATABASE … TEMPLATE` when nothing is connected to `payload`, otherwise `pg_dump | psql`). `payload` is itself a production restore (see README → Reset local database), so a clone is prod-equivalent content in seconds, offline. Options from a worktree terminal:

```bash
bash scripts/worktree/setup.sh --reseed                    # fresh clone of payload
bash scripts/worktree/setup.sh --reseed --from production  # pg_dump straight from Neon
```

`--from production` needs `.env.production.pulled` in the main checkout or a logged-in `vercel` CLI; it falls back to the local clone otherwise, and sets `PAYLOAD_SECRET` to production's so encrypted fields decrypt.

### Shared container, never re-created from a worktree

`docker-compose.yml` pins `name: sas-site`, so every checkout addresses the same container. It is a separate container from milesroxas-site's on purpose: `prune-dbs.sh` drops every marked `payload_*` DB that no worktree of *this* repo references, so two repos must never share one container. `docker compose up` re-creates a running container whenever the rendered config differs from the one it started with, dropping every worktree's connections, so `lib.sh` only runs `up` when nothing is running, and the compose file keeps the initdb SQL inline (a bind-mounted directory's absolute path made the config differ per checkout).

## Schema changes across worktrees

At the database level nothing is shared: each worktree's DB is drizzle-**push**-synced from its own branch on `pnpm dev`, exactly like the main checkout. Two worktrees can add, rename or drop fields independently.

The coupling is in the **migration files**. `payload migrate:create` does not look at any database: it diffs the current config against the newest `src/migrations/*.json` snapshot (newest by filename). That gives one rule:

> **Your migration's snapshot must be generated on top of the newest migration on `main` at the time you merge.**

Why: worktree A and worktree B both branch from `main` whose newest snapshot is S₀. A generates `T1_a` (snapshot S₀+A), B generates `T2_b` (snapshot S₀+B). Both migrations apply cleanly in CI. But after both merge, the newest snapshot is S₀+B, which does not know about A. The next `migrate:create` on any branch diffs against S₀+B and re-emits A's `ADD COLUMN`s; CI's `payload migrate` then fails on `already exists` and the deploy is dead.

Procedure for a branch that carries a migration:

1. Before opening / merging the PR: `git fetch origin && git rebase origin/main`.
2. Did `origin/main` gain migration files newer than the one your migration was generated against? Then delete your migration (`.ts` **and** `.json`), and regenerate it with `pnpm migrate:create <name>` (ask first, per `AGENTS.md`), so its snapshot includes main's changes and its timestamp sorts last.
3. `pnpm check:migrations` (enum safety) and `pnpm check:migrations:drift` (newest snapshot == config). The pre-push hook runs both whenever schema source or migrations changed.
4. `src/migrations/index.ts` conflicts: keep both branches' imports/entries in filename order, or let `migrate:create` rewrite it.

`pnpm check:migrations:drift` is the same diff `migrate:create` would run, with no DB connection and no files written. It also catches the older failure mode: a field added after the migration was generated. If drizzle asks a create-vs-rename question during the check, the answer is irrelevant: a prompt already means the snapshot and the config disagree.

Merge order does not matter as long as the last migration to land was regenerated on top of the others. Two worktrees should never generate a migration for the *same* change; one branch owns a schema change.

After rebasing, `pnpm dev` push re-syncs the worktree DB. If push warns about data loss (a column removed on `main`), accept (the worktree DB is disposable) or run `bash scripts/worktree/setup.sh --reseed`.

## Claude Code worktrees

This section is about local worktrees. Cloud sessions: [cloud.md](cloud.md).

Claude Code makes its worktrees (`.claude/worktrees/<name>`: desktop worktree sessions, `claude --worktree`) with a plain `git worktree add` and no setup. Without one, the worktree has no `.env`, or a copied one that shares the `payload` DB and port 3001 with the main checkout, and two branches pushing different schemas into one DB fight each other (columns added and dropped on every restart, data-loss prompts).

So a `SessionStart` hook in `.claude/settings.json` runs `scripts/worktree/claude-session-start.sh`. On a session's first start in a linked worktree whose `.env` names no `payload_*` DB of its own, it runs `setup.sh` there (about 12 s; the first prompt waits for it), so the worktree gets its own `.env`, `DEV_PORT` and `payload_<worktree dir>` DB like a T3 worktree. Later sessions find the DB and do nothing. It skips the main checkout and `~/.t3/worktrees/` (T3 runs its own Setup). Setup's output goes to `claude-worktree-setup.log` in the worktree's git dir (`git rev-parse --git-dir`); the hook never blocks the session, and on failure it says so and names the log.

- The worktree path comes from the hook input's `cwd`: in a desktop worktree session `CLAUDE_PROJECT_DIR` names the main checkout, so the hook (and its script) is the main checkout's copy.
- The desktop app starts dev servers from `.claude/launch.json`: `main-checkout` (port 3001) in the main checkout, `worktree` in a worktree. For `worktree` the app picks a free port from 3280 up and passes it as `PORT`, which `lib.sh` uses instead of `DEV_PORT`.
- Start the dev server with `bash scripts/worktree/run-dev.sh`, never `pnpm dev` (port 3001 is the main checkout's).
- Subagent worktrees (`isolation: "worktree"`) start no session, so they get no setup; they should not run a dev server.
- Archiving a desktop session deletes its worktree but not its DB: `prune-dbs.sh` cleans it up like a removed T3 worktree.
- Any other hand-made `git worktree add`: run `bash scripts/worktree/setup.sh` from inside it. With no T3 env set, the scripts take the worktree from `$PWD` and the root from git.

## Troubleshooting

| Symptom | Cause / fix |
|---------|-------------|
| Dev: `no .env in this worktree` | Setup never ran. T3 Code → Setup worktree, or `bash scripts/worktree/setup.sh` |
| Claude Code worktree session reports `setup failed` | Read `claude-worktree-setup.log` in `git rev-parse --git-dir`, fix the cause (usually Docker not running), then `bash scripts/worktree/setup.sh` in the worktree |
| `this is the main checkout, not a worktree` | Setup ran in the main checkout (a T3 thread in local mode). Nothing to do: it uses `.env` as is |
| `no free port pair in 3200-3298` | 50 worktrees claim ports. Remove stale worktrees in T3 Code, then re-run setup |
| `Docker is not running` | Start Docker Desktop; Dev re-ensures the container |
| Dev server reads/writes the shared `payload` DB although `.env` names `payload_<worktree dir>` | The launcher injected `POSTGRES_URL` into the process env (Next.js prefers process env over `.env`). `lib.sh` exports the worktree URL explicitly; restart Dev |
| `.env.local sets POSTGRES_URL to a database other than …` | `vercel env pull` ran in the worktree. `mv .env.local .env.local.neon-bak`, restart |
| `<main checkout>/.env not found` | The main checkout has no `.env`; create it from `.env.example` |
| Setup slow (~30 s) on "creating database" | Something is connected to `payload` (the main dev server), so `TEMPLATE` was refused and it fell back to dump/restore. Normal |
| Dev server exits right after a schema change | Drizzle push asked to confirm data loss and got no TTY. Run `pnpm dev` once in the worktree terminal and answer, or `setup.sh --reseed` |
| Disk filling with `payload_*` DBs | `bash scripts/worktree/prune-dbs.sh --yes` |
| CI `payload migrate`: `column … already exists` | The snapshot rule above was broken: regenerate the last-merged migration on top of main |
