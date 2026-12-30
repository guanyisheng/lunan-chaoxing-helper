#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/路南云🏅学习通AI研习助手|刷课+答题+API专刷.js"
files=(
  "$root/src/00-header.js"
  "$root/src/10-sidebar-api.js"
  "$root/src/20-zhs-engine.js"
  "$root/src/30-paste-unlock.js"
)
for file in "${files[@]}"; do
  if [[ ! -f "$file" ]]; then
    echo "missing module: $file" >&2
    exit 1
  fi
done
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT
: > "$tmp"
for i in "${!files[@]}"; do
  if [[ $i -gt 0 ]]; then printf '\n' >> "$tmp"; fi
  cat "${files[$i]}" >> "$tmp"
done
mv "$tmp" "$out"
trap - EXIT
"$root/scripts/sync-userjs.sh"
echo "built -> 路南云🏅学习通AI研习助手|刷课+答题+API专刷.js"
