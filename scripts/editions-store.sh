#!/usr/bin/env bash
# The members-only Rulebook editions live in a private repository, not in this public one (11 Dec 2026).
# The public repo held every edition as JSON under apps/lockedfree/ledger/editions/, so anyone could read the paid edition on GitHub
# without Cloudflare Access. The folder is now git-ignored; jobs that need editions pull them from the private store and jobs that
# write one push it there.
#
#   pull --strict    Copy every stored edition into apps/lockedfree/ledger/editions. Fails without EDITIONS_TOKEN (deploys, the edition job).
#   pull --fixtures  The same, but without EDITIONS_TOKEN use the made-up fixture edition (pull-request checks, which must not need the secret).
#   pull             The same, but without EDITIONS_TOKEN leave the folder empty and warn.
#   push             Add any edition in the folder that the store does not hold yet. An edition is written once: a stored one is never replaced.
#
# EDITIONS_TOKEN: fine-grained token with Contents read and write on the private repository only.
# EDITIONS_REPO:  owner/name of that repository (default caakshayk1-boop/lockedfree-editions). Editions sit in its editions/ folder.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
DIR=apps/lockedfree/ledger/editions
FIX=apps/lockedfree/tests/fixtures/editions
REPO="${EDITIONS_REPO:-caakshayk1-boop/lockedfree-editions}"
STORE="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/editions-store"
mode="${1:-}"; flag="${2:-}"

clone() {
  rm -rf "$STORE"
  local auth
  auth="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$EDITIONS_TOKEN" | base64 -w0)"
  git -c credential.helper= -c "http.https://github.com/.extraheader=$auth" \
    clone -q --depth 1 "https://github.com/$REPO.git" "$STORE"
  # Keep the token in the store clone's own config: push and pull --rebase run there later and
  # otherwise have no credentials ("could not read Username", 11 Dec 2026). The clone sits in
  # RUNNER_TEMP, which the runner deletes when the job ends.
  git -C "$STORE" config credential.helper ""
  git -C "$STORE" config "http.https://github.com/.extraheader" "$auth"
  mkdir -p "$STORE/editions"
}

case "$mode" in
  pull)
    mkdir -p "$DIR"
    if [ -z "${EDITIONS_TOKEN:-}" ]; then
      case "$flag" in
        --strict) echo "::error::EDITIONS_TOKEN is not set, so the members' editions cannot be read from $REPO. Nothing was built or written."; exit 1 ;;
        --fixtures) cp "$FIX"/*.json "$DIR"/; touch "$DIR/.fixtures"; echo "::warning::EDITIONS_TOKEN is not set; built with the made-up fixture edition only." ; exit 0 ;;
        *) echo "::warning::EDITIONS_TOKEN is not set; no editions pulled."; exit 0 ;;
      esac
    fi
    clone
    n=$(find "$STORE/editions" -maxdepth 1 -name '20??-??-??.json' | wc -l)
    [ "$n" -gt 0 ] && cp "$STORE"/editions/20??-??-??.json "$DIR"/
    echo "pulled $n editions from $REPO"
    ;;
  push)
    [ -n "${EDITIONS_TOKEN:-}" ] || { echo "::error::EDITIONS_TOKEN is not set; the edition was not stored."; exit 1; }
    [ -e "$DIR/.fixtures" ] && { echo "::error::the folder holds the made-up fixture edition; nothing was stored."; exit 1; }
    [ -d "$STORE/.git" ] || clone
    added=0
    for f in "$DIR"/20??-??-??.json; do
      [ -e "$f" ] || continue
      b=$(basename "$f")
      [ -e "$STORE/editions/$b" ] && continue
      cp "$f" "$STORE/editions/$b"; added=$((added + 1))
    done
    [ "$added" -eq 0 ] && { echo "no new edition"; exit 0; }
    cd "$STORE"
    git config user.name "rulebook-edition"; git config user.email "actions@users.noreply.github.com"
    git add editions; git commit -q -m "edition: rulebook $(date -u +%F)"
    for i in 1 2 3; do
      git push -q origin HEAD && { echo "stored $added edition(s) in $REPO"; exit 0; }
      sleep $((i * 5)); git pull -q --rebase origin HEAD
    done
    echo "::error::could not push the edition to $REPO"; exit 1
    ;;
  *) echo "usage: $0 pull [--strict|--fixtures] | push"; exit 2 ;;
esac
