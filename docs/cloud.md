# Claude Code cloud sessions

A cloud session is a fresh clone of the GitHub repo on a throwaway Ubuntu 24.04 VM. It only sees pushed commits.

## How a session gets ready

A `SessionStart` hook in `.claude/settings.json` runs `scripts/cloud/session-start.sh`. It exits at once unless `CLAUDE_CODE_REMOTE` is `true`, so it never touches a local machine. In the cloud it:

1. Writes `.env` with a local database URL and random throwaway secrets, if there is none.
2. Installs pgvector for Postgres 16, if missing.
3. Starts a Postgres cluster on port 54320 (the local port) with a `payload` database.
4. Runs `pnpm install --frozen-lockfile`.

Output goes to `/tmp/sas-site-cloud-setup.log`. If a step fails, the session still starts and Claude is told which one. Then `pnpm dev` serves port 3001, and Drizzle push builds the schema on the first start.

The hook must be on the branch the session starts from.

## The environment

Settings of the `sas-site` environment (environment selector, New environment, Cloud):

| Field | Value |
|---|---|
| Name | `sas-site` |
| Network access | Limited, with Allow package managers checked |
| Environment variables | none |
| Setup script | the contents of `scripts/cloud/environment-setup.sh` |

The setup script only fills the cached image so sessions start faster. The environment holds its own copy: paste it again after changing the file.

## What differs from local

- **Postgres 16, not 18.** The VM ships 16. Production-specific or version-specific SQL is checked locally.
- **No content.** The database starts empty, and `pnpm seed` needs existing images, so it cannot fill it. Create the first admin user at `/admin`.
- **No production keys.** Media storage, email, Ask and analytics are off. Anyone who can use an environment can read its variables, so never put a production key or database URL there.
- **Same database rules.** Never run `payload migrate`, and ask before `pnpm migrate:create` ([AGENTS.md](../AGENTS.md)).
