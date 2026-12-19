#!/usr/bin/env bash
# Exchanges the streamly-jenkins user's long-lived key for short-lived role
# credentials and writes them to a credentials file in the workspace (profile
# "ci"). Later stages use AWS_PROFILE=ci, so no secret is ever put on a command
# line, into an env var, or into the build log.
#
# Usage: assume-role.sh <role-name> [duration-seconds]
# Needs: AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY of streamly-jenkins in the
#        environment (Jenkins withCredentials) and AWS_SHARED_CREDENTIALS_FILE set.
set -euo pipefail

role="${1:?usage: assume-role.sh <role-name> [duration-seconds]}"
duration="${2:-3600}"
creds_file="${AWS_SHARED_CREDENTIALS_FILE:?AWS_SHARED_CREDENTIALS_FILE must be set}"

unset AWS_PROFILE # use the user's key from the environment for this call

account="$(aws sts get-caller-identity --query Account --output text)"
session="jenkins-${JOB_BASE_NAME:-local}-${BUILD_NUMBER:-0}"

read -r key secret token < <(
  aws sts assume-role \
    --role-arn "arn:aws:iam::${account}:role/${role}" \
    --role-session-name "${session:0:64}" \
    --duration-seconds "$duration" \
    --query 'Credentials.[AccessKeyId,SecretAccessKey,SessionToken]' \
    --output text
)

mkdir -p "$(dirname "$creds_file")"
umask 077
cat > "$creds_file" <<EOF
[ci]
aws_access_key_id = ${key}
aws_secret_access_key = ${secret}
aws_session_token = ${token}
EOF

echo "Assumed ${role} for ${duration}s as session ${session}"
