#!/usr/bin/env bash
# Quality gate: tests are the spec, so a PR may ADD tests (new files, new
# cases, new checks) but must not remove or rewrite existing test lines.
# Lists every test file with removed lines and exits 1 if there is any.
#
# Usage: scripts/check-test-changes.sh [base-ref]   (default: origin/main)
set -euo pipefail

base="${1:-origin/main}"

changed=$(git diff --numstat "$base"...HEAD -- \
  '*.spec.ts' '*.int-spec.ts' '*.test.ts' '*.test.tsx' 'apps/frontend/e2e/**')

if [ -z "$changed" ]; then
  echo "No test files changed against $base."
  exit 0
fi

echo "Test files changed against $base (added / removed lines):"
echo "$changed" | awk '{ printf "  +%s -%s  %s\n", $1, $2, $3 }'

# numstat prints "-" for binary files; treat those as rewritten.
rewritten=$(echo "$changed" | awk '$2 == "-" || $2 > 0 { print $3 }')

if [ -n "$rewritten" ]; then
  echo
  echo "::error::These test files have removed or rewritten lines. Changing a test changes the spec, so the PR must say why:"
  echo "$rewritten" | sed 's/^/  /'
  echo
  git diff "$base"...HEAD -- $rewritten
  exit 1
fi

echo
echo "Only added lines. OK."
