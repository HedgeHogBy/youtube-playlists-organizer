#!/usr/bin/env bash
set -euo pipefail

# Check for whitespace errors or merge conflict markers
git diff --cached --check

# Check staged files for forbidden patterns or excessive size
staged_files=$(git diff --cached --name-only --diff-filter=ACM)

if [ -z "$staged_files" ]; then
  exit 0
fi

MAX_BYTES=512000 # 500KB

while IFS= read -r file; do
  # Skip if file was deleted
  [ ! -e "$file" ] && continue

  # 1. Deny forbidden paths / files
  case "$file" in
    .env|.env.*)
      if [[ "$file" != *.example ]]; then
        echo "❌ [Hygiene] Attempting to commit environment file: $file" >&2
        exit 1
      fi
      ;;
    */dist/*|dist/*)
      echo "❌ [Hygiene] Attempting to commit build output: $file" >&2
      exit 1
      ;;
    */coverage/*|coverage/*)
      echo "❌ [Hygiene] Attempting to commit coverage report: $file" >&2
      exit 1
      ;;
    *.tsbuildinfo)
      echo "❌ [Hygiene] Attempting to commit tsbuildinfo: $file" >&2
      exit 1
      ;;
  esac

  # 2. Check file size (exempt lockfiles)
  case "$file" in
    *package-lock.json|*yarn.lock|*pnpm-lock.yaml)
      continue
      ;;
  esac

  size=$(wc -c < "$file" | tr -d ' ')
  if [ "$size" -gt "$MAX_BYTES" ]; then
    echo "❌ [Hygiene] File exceeds 500KB ($size bytes): $file" >&2
    exit 1
  fi
done <<< "$staged_files"

echo "✅ [Hygiene] Staged files hygiene check passed."
