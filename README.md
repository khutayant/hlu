# HLU Server

NestJS 12 API for Heartland Union.

## Setup

```bash
cp .env-mock .env
# edit .env (DATABASE_* + WSO2_CLIENT_ID / WSO2_CLIENT_SECRET)
npm install
npm run migration:ts:run   # includes keycloakId → idpSubject
npm run start:dev
```

## Endpoints

| Path | Description |
|------|-------------|
| `/` | Redirect to default UI (`UI_BASE_URL`, usually `/ui/hlu/`) |
| `/ui/{app}/` (+ SPA) | Packaged UI from `ui/{app}/` (`hlu`, `hluwork`, …) |
| `/health` | Liveness `{ status: "ok" }` |
| `/api/hlu/ping` | `{ status: "pong", timestamp }` |
| `/api/hlu/version` | App version info |
| `GET /api/hlu/v1/auth/login` | Start WSO2 OIDC login (PKCE); returns `authorizeUrl` |
| `POST /api/hlu/v1/auth/callback` | Exchange `code` + `state` for tokens |
| `POST /api/hlu/v1/auth/refresh` | Refresh tokens |
| `POST /api/hlu/v1/auth/logout` | Revoke refresh token |
| `GET /api/hlu/v1/auth/me` | Current user (Bearer token) |

Default port: **3300** (`PORT` in `.env`).

## Auth (WSO2 Identity Server)

Keycloak has been removed. Login uses **WSO2 IS** OIDC (Authorization Code + PKCE) against the **HLUMM** organization (`hlumm` app).

| Env | Purpose |
|-----|---------|
| `WSO2_BASE_URL` | IS base (`https://localhost:3101`) |
| `WSO2_TENANT` | Tenant (`carbon.super`) |
| `WSO2_ORG_ID` | Organization UUID (HLUMM) |
| `WSO2_CLIENT_ID` / `WSO2_CLIENT_SECRET` | Application **Protocol** tab (OIDC client id/secret) |
| `WSO2_REDIRECT_URIS` | SPA callbacks (must match the WSO2 app) |
| `WSO2_ACCOUNT_URL` | Optional My Account URL (change password) |
| `WSO2_TLS_INSECURE` | `true` for local self-signed HTTPS only |

Discovery URL (loaded at startup):

`{WSO2_BASE_URL}/t/{WSO2_TENANT}/o/{WSO2_ORG_ID}/oauth2/token/.well-known/openid-configuration`

Register redirect URIs in WSO2, e.g.:

- `http://localhost:5192/ui/hluwork/auth/callback`
- `http://localhost:5191/ui/hlu/auth/callback`

Also register **Allowed logout URLs** (post-logout redirects), e.g.:

- `http://localhost:5192/ui/hluwork/auth/login`
- `http://localhost:5191/ui/hlu/auth/login`

Login uses `prompt=login` and logout redirects through WSO2 `oidc/logout` so SSO cannot silently re-enter the app.

Prefer **JWT access tokens** on the WSO2 application (Protocol → Access Token). Opaque tokens still work via token introspection.

Entities live under `libs/entity/src/` (`bases/`, `enums/`, `entities/`). Users store the IdP subject in `user_master.idpSubject`.

## Migrations (normal DB)

```bash
npm run migration:ts:create     # empty migration
npm run migration:ts:generate   # from entities
npm run migration:ts:run
npm run migration:ts:revert
npm run migration:ts:show
npm run migration:ts:auto       # generate + run
npm run migration:run           # run compiled migrations from dist/
```

Entities live in `libs/entity/src/`. Migration files go under `migrations/`.

## Scripts

```bash
npm run start:dev
npm run build
npm run git:push
```
