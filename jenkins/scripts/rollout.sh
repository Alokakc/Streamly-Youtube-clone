#!/usr/bin/env bash
# Rolling deploy: replace every instance of the Auto Scaling group with one
# launched from the current golden AMI (the launch template resolves it from SSM).
#
# MinHealthyPercentage=100 / MaxHealthyPercentage=200: a NEW instance is started
# and must pass the ALB health check before an old one is terminated, so
# capacity never drops (zero downtime, even with a single instance). That is
# also the safety net: an old instance is only terminated once its replacement
# is healthy, so a bad image leaves the old instances serving.
#
# No AutoRollback: AWS can't roll back a launch template that takes its AMI
# from an SSM parameter (and requires a desired configuration, which such a
# template can't use). A failed or stuck refresh is cancelled instead; to go
# back to the previous image, run streamly-backend with ROLLBACK_TO_AMI (the
# pipeline prints the exact value when a deploy fails).
#
# Usage: rollout.sh <asg-name>
set -euo pipefail

asg="${1:?usage: rollout.sh <asg-name>}"

# Stops the refresh (so it doesn't keep cycling instances after we give up).
cancel() {
  aws autoscaling cancel-instance-refresh --auto-scaling-group-name "$asg" >/dev/null 2>&1 || true
  echo "Instance refresh cancelled; instances not yet replaced keep serving the old image"
}

refresh_id="$(aws autoscaling start-instance-refresh \
  --auto-scaling-group-name "$asg" \
  --strategy Rolling \
  --preferences '{"MinHealthyPercentage":100,"MaxHealthyPercentage":200,"InstanceWarmup":120,"SkipMatching":false}' \
  --query InstanceRefreshId --output text)"

echo "Instance refresh ${refresh_id} started on ${asg}"
started_at="$(date -u +%Y-%m-%dT%H:%M:%S)" # no "Z": compared as text with "...T10:44:00.373+00:00"

# Servers from a broken image never pass the health check: Auto Scaling keeps
# terminating and relaunching them until the deadline (INC-019). Give up after
# this many health-check terminations instead of waiting 40 minutes.
max_unhealthy=3
# A failed lookup must not abort the rollout (the refresh is already running):
# it prints a warning and counts 0, and the 40-minute deadline still applies.
unhealthy_since_start() {
  aws autoscaling describe-scaling-activities --auto-scaling-group-name "$asg" --max-items 50 \
    --query "length(Activities[?StartTime>=\`${started_at}\` && contains(Cause, 'health check failure')])" \
    --output text ||
    { echo "warning: can't read scaling activities; fail-fast check skipped" >&2; echo 0; }
}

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
      [[ "$status" == Failed ]] && cancel
      exit 1
      ;;
    *) ;; # Pending, InProgress, Baking, RollbackInProgress: keep waiting
  esac
  unhealthy="$(unhealthy_since_start)"
  if (( ${unhealthy:-0} >= max_unhealthy )); then
    echo "Rollout failed fast: ${unhealthy} new servers failed the health check (the new image doesn't start?)"
    cancel
    exit 1
  fi
  sleep 20
done

echo "Rollout timed out after 40 minutes"
cancel
exit 1
