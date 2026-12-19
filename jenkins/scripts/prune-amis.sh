#!/usr/bin/env bash
# Deletes old Streamly API images (AMI + its EBS snapshots, which cost money).
#
#   prune-amis.sh 3      keep the 3 newest AMIs and the one currently in use
#   prune-amis.sh --all  delete all of them (final teardown)
set -euo pipefail

mode="${1:?usage: prune-amis.sh <keep-count> | --all}"
param="/${PROJECT:-streamly}/${ENVIRONMENT:-dev}/api/ami_id"
current="$(aws ssm get-parameter --name "$param" --query Parameter.Value --output text 2>/dev/null || true)"

# All AMIs built by Packer for this project, newest first
mapfile -t images < <(aws ec2 describe-images --owners self \
  --filters "Name=tag:Project,Values=streamly" "Name=tag:Component,Values=api" \
  --query 'reverse(sort_by(Images,&CreationDate))[].ImageId' --output text | tr '\t' '\n' | sed '/^$/d')

if [[ "$mode" == "--all" ]]; then
  delete=("${images[@]}")
else
  delete=()
  kept=0
  for ami in "${images[@]}"; do
    if [[ "$ami" == "$current" ]]; then continue; fi
    if (( kept < mode )); then kept=$((kept + 1)); continue; fi
    delete+=("$ami")
  done
fi

if (( ${#delete[@]} == 0 )); then
  echo "Nothing to prune (${#images[@]} image(s), current: ${current:-none})"
  exit 0
fi

for ami in "${delete[@]}"; do
  mapfile -t snaps < <(aws ec2 describe-images --image-ids "$ami" \
    --query 'Images[0].BlockDeviceMappings[].Ebs.SnapshotId' --output text | tr '\t' '\n' | sed '/^$/d;/None/d')
  aws ec2 deregister-image --image-id "$ami"
  for snap in "${snaps[@]}"; do aws ec2 delete-snapshot --snapshot-id "$snap"; done
  echo "deleted ${ami} (+ ${#snaps[@]} snapshot(s))"
done

if [[ "$mode" == "--all" && -n "$current" ]]; then
  aws ssm delete-parameter --name "$param" && echo "deleted ${param}"
fi
