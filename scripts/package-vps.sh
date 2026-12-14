#!/usr/bin/env bash
set -euo pipefail

WEB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PARENT_DIR="$(dirname "$WEB_DIR")"
OUTPUT="${1:-/tmp/english-admin-frontend.tar.gz}"

mkdir -p "$(dirname "$OUTPUT")"
tar -czf "$OUTPUT" -C "$PARENT_DIR" \
  --exclude='web_admin_english_app/.git' \
  --exclude='web_admin_english_app/node_modules' \
  --exclude='web_admin_english_app/dist' \
  --exclude='web_admin_english_app/.env' \
  --exclude='web_admin_english_app/.env.local' \
  --exclude='web_admin_english_app/.env.*.local' \
  --exclude='web_admin_english_app/.agents' \
  --exclude='web_admin_english_app/.codex' \
  --exclude='web_admin_english_app/.aws' \
  web_admin_english_app

echo "Frontend-only deployment bundle created: $OUTPUT"
du -h "$OUTPUT"
