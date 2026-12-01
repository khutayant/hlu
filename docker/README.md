# HLU Docker

Three Compose files, one project **`hlu`**. Every service joins **`hlu-network`**.

| File | Stack | Rebuild often? | Env template |
|------|--------|----------------|--------------|
| `idp-server.yml` | WSO2 Identity Server | Rarely | `.env.idp.example` |
| `hlu-postgres.yml` | Postgres | **No** — start once | `.env.example` (DB vars) |
| `hlu-server.yml` | Nest API (+ packaged UI) | **Yes** — `--build` here only | `.env.example` |

Pass env with `--env-file` (no hardcoded `.env` paths). Do not commit secrets.

## Network

| Name | Purpose |
|------|---------|
| `hlu-network` | `hlu-idp`, `hlu-postgres`, `hlu-server` |

```bash
docker network inspect hlu-network >/dev/null 2>&1 || docker network create hlu-network
```

## Host ports

| Service | URL / port |
|---------|------------|
| IdP (WSO2) | `https://localhost:9054` — `/console`, `/myaccount` |
| Postgres | `localhost:9055` |
| API / UI | `http://localhost:9056` — `/ui/hlu/`, `/ui/hluwork/` |

### In-network (container → container)

| From | To | Address |
|------|-----|---------|
| `hlu-server` | IdP | `https://hlu-idp:9443` (`WSO2_BASE_URL`) |
| `hlu-server` | DB | `hlu-postgres:5432` |

Do **not** use `localhost:9054` / `localhost:9055` inside API env — those are host-only mappings.

## Volumes (backup these)

| Volume | Contents |
|--------|----------|
| `hlu-pgdata` | Postgres |
| `hlu-data` | API uploads / temps |
| `hlu-idp-data` | WSO2 repository |

## Quick start

```bash
cd hlu-server/docker

docker network inspect hlu-network >/dev/null 2>&1 || docker network create hlu-network

# 1) IdP (slow first boot)
docker compose -f idp-server.yml --env-file /path/to/idp.env up -d

# 2) Postgres once
docker compose -f hlu-postgres.yml --env-file /path/to/hlu.env up -d

# 3) API — rebuild as often as you like; Postgres stays up
docker compose -f hlu-server.yml --env-file /path/to/hlu.env up -d --build
```

Same `--env-file` can serve both `hlu-postgres.yml` and `hlu-server.yml` (DB + app + WSO2 client vars).

### Rebuild API only (uses cache)

```bash
docker compose -f hlu-server.yml --env-file /path/to/hlu.env up -d --build
# Postgres and IdP are untouched
```

### Force rebuild API (no cache)

Use when Dockerfile/entrypoint/migrations don’t seem applied (e.g. no `==> Running database migrations` in logs):

```bash
cd hlu-server/docker

docker compose -f hlu-server.yml --env-file /path/to/hlu.env build --no-cache
docker compose -f hlu-server.yml --env-file /path/to/hlu.env up -d --force-recreate

docker logs hlu-server 2>&1 | head -40
```

| Flag | Meaning |
|------|---------|
| `build --no-cache` | Rebuild every image layer from scratch |
| `up --force-recreate` | Replace the running container with the new image |

On start, `docker/entrypoint.sh` runs TypeORM `migration:run`, then `node dist/src/main.js`.  
Start **Postgres first**; already-applied migrations are skipped.

Env-only change for API (no image rebuild):

```bash
docker compose -f hlu-server.yml --env-file /path/to/hlu.env up -d --force-recreate
```

## IdP notes

- Apple Silicon: image is `linux/amd64` (Docker Desktop emulation).
- `idp/docker-entrypoint.sh` sets public `base_path` / `proxyPort` from `WSO2_HOST_PORT` (9054).
- Browser: `https://localhost:9054/console` — API: `https://hlu-idp:9443`.

Publish SPAs into `../ui/hlu` and `../ui/hluwork` before relying on packaged UI (`npm run publish:patch` in each app).

## Stop

```bash
docker compose -f hlu-server.yml --env-file /path/to/hlu.env down
docker compose -f hlu-postgres.yml --env-file /path/to/hlu.env down
docker compose -f idp-server.yml --env-file /path/to/idp.env down

# Everything in project hlu:
docker compose -f hlu-server.yml -f hlu-postgres.yml -f idp-server.yml down
# add -v only to delete volumes
```
