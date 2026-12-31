#!/usr/bin/env bash
# Start or stop the RDS instance around platform sessions.
#   db-power.sh start [--require]   start it (if stopped) and wait until it accepts connections
#   db-power.sh stop                stop it (only storage is billed while stopped)
# --require: fail if the database doesn't exist (the platform needs it).
# A stopped instance is started again by AWS after 7 days; the data stack's
# auto-stop Lambda stops it again.
set -euo pipefail

action="${1:?usage: db-power.sh start|stop [--require]}"
require="${2:-}"
db="${DB_INSTANCE_ID:-${PROJECT:-streamly}-${ENVIRONMENT:-dev}}"

status() {
  aws rds describe-db-instances --db-instance-identifier "$db" \
    --query 'DBInstances[0].DBInstanceStatus' --output text 2>/dev/null || echo missing
}

s="$(status)"
echo "Database ${db}: ${s}"

case "$action:$s" in
  *:missing)
    if [[ "$require" == "--require" ]]; then
      echo "No database ${db}: apply the data stack first (STACK=data, ACTION=apply)."
      exit 1
    fi
    exit 0 ;;
  start:available) ;;
  start:stopping)
    aws rds wait db-instance-stopped --db-instance-identifier "$db"
    aws rds start-db-instance --db-instance-identifier "$db" --query 'DBInstance.DBInstanceStatus' --output text ;;
  start:stopped)
    aws rds start-db-instance --db-instance-identifier "$db" --query 'DBInstance.DBInstanceStatus' --output text ;;
  stop:stopped | stop:stopping)
    exit 0 ;;
  stop:*)
    # starting, backing-up, modifying... : it can only be stopped once available
    [[ "$s" == "available" ]] || aws rds wait db-instance-available --db-instance-identifier "$db"
    aws rds stop-db-instance --db-instance-identifier "$db" --query 'DBInstance.DBInstanceStatus' --output text
    echo "Stopping ${db}. Storage is still billed; compute isn't."
    exit 0 ;;
esac

# start: wait until it accepts connections (typically 3-8 minutes from stopped)
if [[ "$(status)" != "available" ]]; then
  echo "Waiting for ${db} to become available..."
  aws rds wait db-instance-available --db-instance-identifier "$db"
fi
echo "Database ${db}: available"
