#!/usr/bin/env bash
# Before building the platform: everything the instances need at boot must exist,
# otherwise the Auto Scaling group would start servers that can never become healthy.
set -euo pipefail

prefix="/${PROJECT:-streamly}/${ENVIRONMENT:-dev}"
required=(
  "${prefix}/api/ami_id"              # golden image (streamly-backend pipeline)
  "${prefix}/app/MONGO"               # secret (scripts/put-app-secrets.sh)
  "${prefix}/app/ACCESS_TOKEN_SECRET" # secret (scripts/put-app-secrets.sh)
)

missing="$(aws ssm get-parameters --names "${required[@]}" --query 'InvalidParameters' --output text)"
if [[ -n "$missing" && "$missing" != "None" ]]; then
  echo "Preflight failed. Missing SSM parameters:"
  tr '\t' '\n' <<<"$missing" | sed 's/^/  - /'
  echo
  echo "  api/ami_id               -> run the streamly-backend pipeline first"
  echo "  app/MONGO, app/ACCESS_*  -> run scripts/put-app-secrets.sh (once, as admin)"
  exit 1
fi

ami="$(aws ssm get-parameter --name "${prefix}/api/ami_id" --query Parameter.Value --output text)"
state="$(aws ec2 describe-images --image-ids "$ami" --query 'Images[0].State' --output text 2>/dev/null || echo missing)"
if [[ "$state" != "available" ]]; then
  echo "Preflight failed: AMI ${ami} from ${prefix}/api/ami_id is '${state}'."
  exit 1
fi

echo "Preflight OK: AMI ${ami} available, secrets present."
