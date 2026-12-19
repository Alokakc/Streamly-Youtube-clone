#!/usr/bin/env bash
# Publishes client/dist to the web bucket in the only safe order for a
# single-page app behind a CDN:
#
#   1. assets/   new content-hashed files, cached for a year (immutable).
#                Old files are NOT deleted: browsers with an older index.html
#                open still load them.
#   2. other     favicon etc., cached 5 minutes
#   3. index.html LAST, with Cache-Control: no-cache, so it only ever points to
#                assets that already exist. CloudFront revalidates it on every
#                request, so no cache invalidation is needed.
#   4. prune     assets that are not part of this build AND older than 7 days.
#
# Usage: upload-frontend.sh <dist-dir> <bucket>
set -euo pipefail

dist="${1:?usage: upload-frontend.sh <dist-dir> <bucket>}"
bucket="${2:?usage: upload-frontend.sh <dist-dir> <bucket>}"
keep_days=7

[[ -f "${dist}/index.html" ]] || { echo "${dist}/index.html not found, build first"; exit 1; }

echo "1/4 assets (immutable)"
aws s3 sync "${dist}/assets" "s3://${bucket}/assets" \
  --cache-control "public,max-age=31536000,immutable" --no-progress

echo "2/4 other static files"
aws s3 sync "$dist" "s3://${bucket}" \
  --exclude "assets/*" --exclude "index.html" \
  --cache-control "public,max-age=300" --no-progress

echo "3/4 index.html (no-cache)"
aws s3 cp "${dist}/index.html" "s3://${bucket}/index.html" \
  --cache-control "no-cache" --content-type "text/html; charset=utf-8" --no-progress

echo "4/4 prune assets older than ${keep_days} days that aren't in this build"
cutoff="$(date -u -d "-${keep_days} days" +%Y-%m-%dT%H:%M:%S)"
mapfile -t current < <(cd "$dist" && find assets -type f | sort)
mapfile -t old < <(aws s3api list-objects-v2 --bucket "$bucket" --prefix assets/ \
  --query "Contents[?LastModified<'${cutoff}'].Key" --output text | tr '\t' '\n' | sed '/^$/d;/None/d')

deleted=0
for key in "${old[@]}"; do
  if ! printf '%s\n' "${current[@]}" | grep -qxF "$key"; then
    aws s3 rm "s3://${bucket}/${key}" --only-show-errors
    deleted=$((deleted + 1))
  fi
done
echo "pruned ${deleted} old asset(s)"
