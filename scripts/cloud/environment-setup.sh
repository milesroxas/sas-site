#!/bin/bash
# Setup script of the "sas-site" Claude Code cloud environment (docs/cloud.md).
# Paste it into the environment's Setup script field: the environment does not
# read this file, so a change here must be pasted again.
#
# It only warms the cached image. session-start.sh does the same work when
# something is missing, so a failure here slows a session but never breaks it.
apt-get update && apt-get install -y postgresql-16 postgresql-16-pgvector

# Fill pnpm's store when the clone is already there.
for dir in "$PWD" /home/user/sas-site; do
  if [ -f "$dir/pnpm-lock.yaml" ]; then
    (cd "$dir" && pnpm fetch)
    break
  fi
done
exit 0
