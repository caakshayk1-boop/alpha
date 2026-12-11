#!/usr/bin/env bash
# Push the commit just made to the current branch (or $1), retrying when another job pushed first.
# 11 Dec 2026: one screen-published dispatch starts six workflows that all commit to main at once. The Tripwire
# ledger's retry ran `git pull --rebase` with other files still modified, git refused ("You have unstaged
# changes") and the night's ledger was never saved. --autostash sets those files aside for the rebase.
set -u
branch="${1:-${GITHUB_REF_NAME:-main}}"
for i in 1 2 3 4 5; do
  git push origin "HEAD:${branch}" && exit 0
  [ "$i" = 5 ] && break
  sleep $((i * 3))
  git pull --rebase --autostash origin "$branch" || { echo "::error::rebase onto ${branch} failed"; git rebase --abort 2>/dev/null; exit 1; }
done
echo "::error::could not push to ${branch} after 5 tries"
exit 1
