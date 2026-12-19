#!/usr/bin/env bash
# Rolling deploy: replace every instance of the Auto Scaling group with one
# launched from the current golden AMI (the launch template resolves it from SSM).
#
# MinHealthyPercentage=100 / MaxHealthyPercentage=200: a NEW instance is started
# and must pass the ALB health check before an old one is terminated, so
# capacity never drops (zero downtime, even with a single instance).
# AutoRollback: if the new instances never get healthy, AWS restores the old ones.
#
# Usage: rollout.sh <asg-name>
set -euo pipefail

asg="${1:?usage: rollout.sh <asg-name>}"

refresh_id="$(aws autoscaling start-instance-refresh \
  --auto-scaling-group-name "$asg" \
  --strategy Rolling \
  --preferences '{"MinHealthyPercentage":100,"MaxHealthyPercentage":200,"InstanceWarmup":120,"SkipMatching":false,"AutoRollback":true}' \
  --query InstanceRefreshId --output text)"

echo "Instance refresh ${refresh_id} started on ${asg}"

deadline=$((SECONDS + 40 * 60))
while (( SECONDS < deadline )); do
  read -r status pct reason < <(aws autoscaling describe-instance-refreshes \
    --auto-scaling-group-name "$asg" --instance-refresh-ids "$refresh_id" \
    --query 'InstanceRefreshes[0].[Status,PercentageComplete,StatusReason]' --output text)

  echo "$(date -u +%H:%M:%S)  ${status}  ${pct:-0}%  ${reason:-}"
  case "$status" in
    Successful) exit 0 ;;
    Failed | Cancelled | RollbackSuccessful | RollbackFailed)
      echo "Rollout did not succeed: ${status}"
      exit 1
      ;;
    *) ;; # Pending, InProgress, Baking, RollbackInProgress: keep waiting
  esac
  sleep 20
done

echo "Rollout timed out after 40 minutes"
exit 1
