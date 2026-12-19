#!/usr/bin/env bash
# After a destroy: list anything still tagged as belonging to the stack.
# (The Resource Groups Tagging API can lag a few minutes behind deletions.)
#   check-leftovers.sh <stack-tag-value>     e.g. platform
set -euo pipefail

stack="${1:?usage: check-leftovers.sh <stack>}"
mapfile -t left < <(aws resourcegroupstaggingapi get-resources \
  --tag-filters "Key=Project,Values=${PROJECT:-streamly}" "Key=Stack,Values=${stack}" \
  --query 'ResourceTagMappingList[].ResourceARN' --output text | tr '\t' '\n' | sed '/^$/d')

if (( ${#left[@]} == 0 )); then
  echo "No resources tagged Stack=${stack} remain."
else
  echo "Still tagged Stack=${stack} (may be eventual consistency; check again in a few minutes):"
  printf '  %s\n' "${left[@]}"
fi
