#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker Engine with the Compose plugin is required." >&2
  exit 1
fi

# Prefer the caller's Docker permissions. On VPS accounts that are not in the
# docker group, use sudo for Docker only so the project files stay user-owned.
DOCKER=(docker)
if ! docker info >/dev/null 2>&1; then
  if ! command -v sudo >/dev/null 2>&1; then
    echo "Cannot access Docker. Add this account to the docker group or install sudo." >&2
    exit 1
  fi
  DOCKER=(sudo docker)
fi

if ! "${DOCKER[@]}" compose version >/dev/null 2>&1; then
  echo "Docker Engine with the Compose plugin is required." >&2
  exit 1
fi

if [[ ! -f .env ]]; then
  cp .env.example .env
  chmod 600 .env
fi

"${DOCKER[@]}" compose config --quiet
"${DOCKER[@]}" compose up -d --build

admin_port="$(sed -n 's/^ADMIN_HTTP_PORT=//p' .env | tail -n 1)"
echo "Admin frontend is listening on 127.0.0.1:${admin_port:-8081}."
echo "Configure the existing host Caddy to route /admin/* to this port."
echo "Backend and database were left unchanged."
