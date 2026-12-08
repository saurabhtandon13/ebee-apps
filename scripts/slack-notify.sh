#!/bin/bash
# Usage: summon ./scripts/slack-notify.sh "Your message here"
set -euo pipefail

MESSAGE="${1:?Usage: $0 <message>}"

curl -s -X POST "$SLACK_WEBHOOK" \
  -H "Content-Type: application/json" \
  -d "{\"message\": $(printf '%s' "$MESSAGE" | python3 -c 'import json,sys; print(json.dumps(sys.stdin.read()))')}"
