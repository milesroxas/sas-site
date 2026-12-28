#!/usr/bin/env bash
# Claude Code SessionStart hook (.claude/settings.json; docs/worktrees.md).
#
# Claude Code makes its own worktrees (.claude/worktrees/<name> for desktop
# sessions and `claude --worktree`) without running any setup. Such a worktree has no .env, or a copied one that shares
# the main checkout's 'payload' DB and port 3001, and two branches pushing
# different schemas into one DB fight each other.
#
# The first session in a linked worktree with no worktree DB runs setup.sh, so
# it gets its own .env, DEV_PORT and payload_<dir> DB like a T3 Code worktree.
# Later sessions find the DB in .env and do nothing. T3 Code worktrees are left
# to T3's own Setup script, and the main checkout is never touched.
#
# Never fails the session: it always exits 0. What it prints reaches Claude as
# session context; setup's own output goes to a log in the worktree's git dir.
set -uo pipefail

# The session's directory is the hook input's `cwd`. In a desktop worktree
# session CLAUDE_PROJECT_DIR names the main checkout, not the worktree, so it is
# only the fallback.
input="$(cat 2>/dev/null || true)"
dir="$(printf '%s' "$input" | node -e '
  let s = "";
  process.stdin.on("data", (d) => (s += d)).on("end", () => {
    try { process.stdout.write(String(JSON.parse(s).cwd || "")); } catch {}
  });
' 2>/dev/null || true)"
dir="${dir:-${CLAUDE_PROJECT_DIR:-$PWD}}"
cd "$dir" 2>/dev/null || exit 0

git_dir="$(git rev-parse --path-format=absolute --git-dir 2>/dev/null)" || exit 0
common_dir="$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null)" || exit 0
# The main checkout keeps its own .env, 'payload' DB and port 3001.
[ "$git_dir" = "$common_dir" ] && exit 0

real_dir="$(pwd -P)"
case "$real_dir" in
"$(cd "$HOME" && pwd -P)/.t3/worktrees/"*) exit 0 ;; # T3 Code runs setup itself
esac

# Already set up: .env points at this worktree's own payload_* DB.
if grep -Eq '^POSTGRES_URL=.*@127\.0\.0\.1:54320/payload_[a-z0-9_]+' .env 2>/dev/null; then
  exit 0
fi

script_dir="$(cd "$(dirname "$0")" && pwd -P)"
log="$git_dir/claude-worktree-setup.log"
echo "worktree: Claude Code worktree $(basename "$real_dir") has no database of its own; running scripts/worktree/setup.sh (log: $log)"
if bash "$script_dir/setup.sh" >"$log" 2>&1; then
  tail -n1 "$log"
  echo "worktree: start the dev server with 'bash scripts/worktree/run-dev.sh' (its port is DEV_PORT in .env), never 'pnpm dev' (port 3001 belongs to the main checkout)."
else
  echo "worktree: setup failed; read $log, fix the cause, then run 'bash scripts/worktree/setup.sh' here. Do not start a dev server until it succeeds."
  tail -n5 "$log" | sed 's/^/  /'
fi
exit 0
