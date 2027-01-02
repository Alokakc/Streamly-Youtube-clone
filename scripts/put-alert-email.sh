#!/usr/bin/env bash
# One-time (or to change it): store the email address that receives alerts
# (alarms and the monthly cost alert), as SSM SecureString. Run as an admin
# (`aws login`) in your own terminal. The address stays out of git, chat and
# shell history; Terraform (foundation stack) reads it from SSM.
#
#   scripts/put-alert-email.sh [environment]     (default: dev)
#
# Then apply the foundation stack and click "Confirm subscription" in the two
# emails from AWS Notifications (one per region).
set -euo pipefail
export MSYS_NO_PATHCONV=1 # Git Bash would rewrite /streamly/... into a Windows path

env_name="${1:-dev}"
name="/streamly/${env_name}/ops/alert_email"
region="${AWS_REGION:-ap-south-1}"

read -rp "Email address for alerts: " email
[[ "$email" =~ ^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$ ]] ||
  { echo "That doesn't look like an email address."; exit 1; }

tmp="$(mktemp)" # via a file: the value isn't visible in the process list
printf '%s' "$email" > "$tmp"
path="$tmp"
command -v cygpath >/dev/null && path="$(cygpath -m "$tmp")" # aws.exe needs a Windows path
aws ssm put-parameter --region "$region" --name "$name" --type SecureString \
  --value "file://${path}" --overwrite --output text --query Version >/dev/null
rm -f "$tmp"

echo "Stored ${name}."
echo "Next: run streamly-infra with STACK=foundation, ACTION=apply, then confirm the two AWS emails."
