#!/usr/bin/env bash
# One-time (and on rotation): store the app's secrets in SSM Parameter Store as
# SecureString, encrypted with KMS. Run as an admin (`aws login`).
#
# Values are taken from server/.env and client/.env on this machine and passed
# to AWS via a temporary file, so they never show up on a command line, in shell
# history or in Terraform state.
#
#   scripts/put-app-secrets.sh [environment]     (default: dev)
set -euo pipefail
cd "$(dirname "$0")/.."
# Git Bash on Windows would rewrite /streamly/... into C:/Program Files/Git/streamly/...
export MSYS_NO_PATHCONV=1

env_name="${1:-dev}"
prefix="/streamly/${env_name}"
region="${AWS_REGION:-ap-south-1}"

read_env() { # read_env <file> <KEY>  ->  value, trimmed (like dotenv does)
  sed -nE "s/^[[:space:]]*$2[[:space:]]*=(.*)$/\1/p" "$1" | tail -1 | tr -d '\r' |
    sed -E 's/^[[:space:]]+//; s/[[:space:]]+$//; s/^"(.*)"$/\1/; s/^'"'"'(.*)'"'"'$/\1/'
}

put() { # put <name> <type> <value>
  local tmp path
  tmp="$(mktemp)"
  printf '%s' "$3" > "$tmp"
  path="$tmp"
  # Git Bash on Windows: aws.exe needs a Windows path, not /tmp/...
  command -v cygpath >/dev/null && path="$(cygpath -m "$tmp")"
  aws ssm put-parameter --region "$region" --name "$1" --type "$2" \
    --value "file://${path}" --overwrite --output text --query Version >/dev/null
  rm -f "$tmp"
  echo "stored ${1} (${2})"
}

mongo="$(read_env server/.env MONGO)"
jwt="$(read_env server/.env ACCESS_TOKEN_SECRET)"
firebase_key="$(read_env client/.env VITE_API_KEY)"

[[ -n "$mongo" && -n "$jwt" ]] || { echo "MONGO or ACCESS_TOKEN_SECRET missing in server/.env"; exit 1; }

# Production gets its OWN JWT secret, different from local development.
if [[ "${REUSE_LOCAL_JWT:-no}" != "yes" ]]; then
  # 48 random bytes -> ~64 chars. (Not `tr </dev/urandom | head`: with pipefail
  # that dies with SIGPIPE when head closes the pipe.)
  jwt="$(head -c 48 /dev/urandom | base64 | tr -d '/+=\n')"
fi

put "${prefix}/app/MONGO" SecureString "$mongo"
put "${prefix}/app/ACCESS_TOKEN_SECRET" SecureString "$jwt"
# Firebase web API keys are public by design (they ship in the JS bundle).
[[ -n "$firebase_key" ]] && put "${prefix}/web/VITE_API_KEY" String "$firebase_key"
