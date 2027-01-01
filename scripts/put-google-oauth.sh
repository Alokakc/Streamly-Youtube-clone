#!/usr/bin/env bash
# One-time (and on rotation): store the Google OAuth client that Cognito uses
# for "Continue with Google", as SSM SecureString (KMS). Run as an admin
# (`aws login`) in your own terminal: it asks for the values with hidden input,
# so they never appear on screen, in shell history or in git.
#
#   scripts/put-google-oauth.sh [environment]     (default: dev)
#
# Then apply the data stack (STACK=data) to connect Google to Cognito.
set -euo pipefail
export MSYS_NO_PATHCONV=1 # Git Bash would rewrite /streamly/... into a Windows path

env_name="${1:-dev}"
prefix="/streamly/${env_name}/auth"
region="${AWS_REGION:-ap-south-1}"

put() { # put <name> <value>   (via a temp file: not visible in the process list)
  local tmp path
  tmp="$(mktemp)"
  printf '%s' "$2" > "$tmp"
  path="$tmp"
  command -v cygpath >/dev/null && path="$(cygpath -m "$tmp")" # aws.exe needs a Windows path
  aws ssm put-parameter --region "$region" --name "$1" --type SecureString \
    --value "file://${path}" --overwrite --output text --query Version >/dev/null
  rm -f "$tmp"
  echo "stored ${1}"
}

read -rsp "Google OAuth Client ID: " client_id; echo
read -rsp "Google OAuth Client secret: " client_secret; echo

[[ "$client_id" == *.apps.googleusercontent.com ]] ||
  { echo "That doesn't look like a Google client ID (…apps.googleusercontent.com)."; exit 1; }
[[ ${#client_secret} -ge 20 ]] || { echo "The client secret looks too short."; exit 1; }

put "${prefix}/GOOGLE_CLIENT_ID" "$client_id"
put "${prefix}/GOOGLE_CLIENT_SECRET" "$client_secret"
echo "Done. Next: run streamly-infra with STACK=data, ACTION=apply."
