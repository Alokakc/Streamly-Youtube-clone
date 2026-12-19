#!/usr/bin/env bash
# Checks the live app through CloudFront, the way a user reaches it.
#   smoke-test.sh <app-url> [api|web|all]
set -euo pipefail

url="${1:?usage: smoke-test.sh <app-url> [api|web|all]}"
what="${2:-all}"

retry() { # retry <attempts> <command...>
  local n="$1"; shift
  for ((i = 1; i <= n; i++)); do
    if "$@"; then return 0; fi
    echo "  attempt ${i}/${n} failed, retrying in 15s"
    sleep 15
  done
  return 1
}

check_api() {
  local body
  body="$(curl -fsS --max-time 10 "${url}/api/health")" || return 1
  grep -q '"status":"ok"' <<<"$body"
}

check_web() {
  local html asset
  html="$(curl -fsS --max-time 10 "${url}/")" || return 1
  grep -q 'id="root"' <<<"$html" || return 1
  # The JS bundle index.html points to must load too (catches half-finished uploads).
  asset="$(grep -oE '/assets/[^"]+\.js' <<<"$html" | head -1)"
  [[ -n "$asset" ]] && curl -fsS --max-time 10 -o /dev/null "${url}${asset}" || return 1
  # A page URL (SPA route) must return the app, not a 403/404.
  curl -fsS --max-time 10 "${url}/video/smoke-test" | grep -q 'id="root"'
}

if [[ "$what" == "api" || "$what" == "all" ]]; then
  echo "API: ${url}/api/health"
  retry 8 check_api && echo "  OK"
fi
if [[ "$what" == "web" || "$what" == "all" ]]; then
  echo "Web: ${url}/ (+ bundle + SPA route)"
  retry 4 check_web && echo "  OK"
fi
