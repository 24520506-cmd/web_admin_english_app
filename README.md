# English App Admin

The existing Spring API, PostgreSQL stack, and host Caddy stay as they are. This project builds the admin UI as static files and serves them with Nginx in Docker; Node is used only in the image build stage. The frontend container binds only to `127.0.0.1:8081`. The already installed host Caddy handles HTTPS and routes `/admin/` to the frontend.

## VPS routing

Use the existing registered DuckDNS host `doangay.duckdns.org`:

- `https://doangay.duckdns.org/admin/` → admin static site
- Existing API and Swagger routes → unchanged host Caddy configuration

This uses `/admin/` on the existing hostname, so no additional DNS name is needed. Host Caddy already owns ports 80 and 443 and continues to handle HTTPS. Do not start a second proxy container bound to those ports.

Add an admin handler to the existing `doangay.duckdns.org` site in `/etc/caddy/Caddyfile`, before any catch-all handler that currently forwards requests to the backend:

```caddy
redir /admin /admin/ 308
handle_path /admin/* {
    reverse_proxy 127.0.0.1:8081
}
```

Keep the site's existing backend/API handler in place. Then validate and reload the host Caddy configuration with `sudo caddy validate --config /etc/caddy/Caddyfile` and `sudo systemctl reload caddy`.

## Deploy the frontend

The existing backend Compose stack must already be running and publish the API on port `8080`. From the frontend repo on the VPS, run:

```bash
./scripts/deploy-vps.sh
```

This builds and starts only the frontend container. It does not start, rebuild, migrate, or change the API or database. If the account cannot access Docker directly, the script uses `sudo docker`.

The admin is at `https://doangay.duckdns.org/admin/`. The frontend port is bound to loopback only and is not exposed directly to the internet.

## Local development

Install Node.js 20.19+ or 22.12+, then run `npm install && npm run dev`. Open `http://localhost:5173/admin/`. Vite proxies `/api` to `http://localhost:8080` by default.

## Authentication and admin features

Login, session verification, refresh, and logout use the existing backend auth routes. The UI verifies that the session role is `admin` and stores access and refresh tokens in `sessionStorage`. All admin operations remain authorized by the backend.

- Topics: create, edit, activate/hide, reorder, and view topic events.
- Lessons: create and edit from structured fields, save drafts, validate, publish, hide, revoke, view events, and upload/poll/preview/approve WAV audio.
- Progress: inspect progress anomalies.
