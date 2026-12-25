# deploy/ — ikip-api → the box (shared-infra tenant)

ikip ships and deploys **itself**. Only the **backend API** runs on the Contabo box (a shared-infra
tenant); the Next.js frontend is on Vercel. The box has **no public SSH** (ADR 0004: Cloudflare-only),
so CD reaches it over the **Cloudflare Access SSH** route with a service token — exactly like the
retrieva / ktayl-iam tenants.

## The pipeline (`.github/workflows/deploy.yml`)

```
CI passes on main ─▶ release-gate ─▶ build ─▶ deploy ─▶ smoke
  (workflow_run)     safety +        amd64 image      Access SSH     public
                     injection       + SBOM + Trivy   pull/up/        /api/v1/health
                     suites          + cosign sign    health/rollback  == 200 "ok"
```

- **Trigger:** automatically after the **CI** workflow succeeds on a push to `main`; or manually via
  **workflow_dispatch** (optionally a specific SHA — the release-gate still runs, so a manual deploy
  can't skip the safety suite).
- **Image:** `ghcr.io/kanmegnetabouguie/ikip-api:<sha>` (+ `:latest`), built amd64, pushed with
  provenance + SBOM attestations, scanned by Trivy (fails on HIGH/CRITICAL), signed with cosign.
- **Health gate + rollback:** `remote-deploy.sh` runs on the box — `pull → up -d → /api/v1/health →`
  auto-rollback to the previous image if unhealthy; it always exits non-zero on a failed deploy.

## One-time setup

### 1. Repo secrets (Settings → Secrets and variables → Actions)
Reuse the other tenants' values — same box, same `deploy` user, same Access app:

| Secret | What |
|---|---|
| `CF_ACCESS_CLIENT_ID` | Cloudflare Access service-token Client-Id (`ci_deploy_ssh` app) |
| `CF_ACCESS_CLIENT_SECRET` | Cloudflare Access service-token Client-Secret |
| `BOX_SSH_PRIVATE_KEY` | Private key of the box `deploy` user (OpenSSH, no passphrase) |

Optional **variables**: `BOX_SSH_HOST` (default `retrieva-deploy.kanmegne.com`), `BOX_SSH_USER`
(default `deploy`), `PUBLIC_HEALTH_URL` (default `https://ikip.kanmegne.com/api/v1/health`).

> `BOX_SSH_HOST` **must stay single-level** (`retrieva-deploy.kanmegne.com`). The 2-level
> `ssh.int.kanmegne.com` has no edge cert under Universal SSL → `cloudflared access ssh` fails with
> `tls: handshake failure`. See shared-infra `docs/operator-notes.md` §9.

### 2. On the box — the runtime env file
The image carries no secrets; all managed-service creds come from `~/ikip/.env.prod` on the box:

```bash
# as the deploy user on the box
mkdir -p ~/ikip
cp /path/to/this/repo/deploy/.env.prod.example ~/ikip/.env.prod   # then fill real values
chmod 600 ~/ikip/.env.prod
```

Fill it from `deploy/.env.prod.example` — Neon `DATABASE_URL`, Cloudflare R2, Azure OpenAI, Langfuse,
Redis (managed, or the shared box `redis://redis:6379/0`), and OTel → the shared `otel-collector`.

### 3. In shared-infra — the public route (Traefik file provider)
The hardened box daemon can't serve Traefik's Docker provider, so the route is a **file-provider**
entry in the shared-infra repo (same pattern as `traefik/dynamic.prod/ktayl-iam.yml`). Create
`traefik/dynamic.prod/ikip.yml` routing `ikip.kanmegne.com` → `http://ikip-api:8000`, add the
Cloudflare Tunnel ingress + DNS for `ikip.kanmegne.com`, and (if the app sits behind SSO) the
Authentik forward-auth middleware — **but leave `/api/v1/health` unauthenticated** so the smoke test
and the box health checks can reach it. The `ikip-api` container joins the external
`shared-infra-net` (see `docker-compose.prod.yml`) so Traefik resolves it by name.

## Manual deploy / rollback on the box

```bash
cd ~/ikip
# roll to a specific image tag (sha) by hand:
IKIP_API_TAG=<sha> docker compose -f docker-compose.prod.yml --env-file .env.prod pull
IKIP_API_TAG=<sha> docker compose -f docker-compose.prod.yml --env-file .env.prod up -d
docker compose -f docker-compose.prod.yml --env-file .env.prod ps
```

## Files

| File | Role |
|---|---|
| `../apps/api/Dockerfile` | amd64 image (uv, hermetic from `uv.lock`, non-root, `ikip_api.main:app` on :8000) |
| `docker-compose.prod.yml` | the box service (`ikip-api`), `env_file: .env.prod`, joins `shared-infra-net` |
| `remote-deploy.sh` | on-box pull/up + `/api/v1/health` gate + auto-rollback |
| `.env.prod.example` | template for `~/ikip/.env.prod` (managed-service creds; never committed) |
| `../.github/workflows/deploy.yml` | the CD pipeline (release-gate → build/scan/sign → deploy → smoke) |
