#!/usr/bin/env bash
# SOFAZ: publish your changes to the live site (https://mustafa-ahmadov.github.io/).
#
#   ./publish.sh "what you changed"
#
# Saves every change in this folder as one commit and sends it to GitHub. GitHub then builds the
# site and puts it live in about 2-3 minutes (browsers may show the old copy for up to 10 more).
set -euo pipefail
cd "$(dirname "$0")"

SITE="https://mustafa-ahmadov.github.io/"
ACTIONS="https://github.com/mustafa-ahmadov/mustafa-ahmadov.github.io/actions"

if [ -z "$(git status --porcelain)" ]; then
  echo "Nothing changed since the last publish."
  exit 0
fi

echo "These changes will be published:"
git status --short
echo

MESSAGE="${1:-}"
if [ -z "$MESSAGE" ]; then
  read -r -p "Describe the change in a few words (Enter = \"Update site\"): " MESSAGE
  MESSAGE="${MESSAGE:-Update site}"
fi

git add -A
git commit -q -m "$MESSAGE"
git push -q origin main

echo
echo "Sent. The site updates in about 2-3 minutes: $SITE"
echo "Watch the progress here: $ACTIONS"
