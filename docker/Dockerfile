# Build from repo root (hlu-server/):
#   docker compose -f docker/hlu-server.yml --env-file … build
# Postgres is separate: docker/hlu-postgres.yml (do not rebuild with the API).
FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY nest-cli.json tsconfig.json tsconfig.build.json ./
COPY libs ./libs
COPY src ./src
COPY migrations ./migrations

RUN npm ci \
  && npm run build \
  && npm prune --omit=dev

FROM node:24-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3300
ENV STORAGE_DIR=/data
ENV TEMP_DIR=/data/temps

COPY --from=build /app/package.json ./
COPY --from=build /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY ui ./ui
COPY res ./res
COPY docker/entrypoint.sh /entrypoint.sh

RUN mkdir -p /data/uploads /data/temps \
  && chmod +x /entrypoint.sh

EXPOSE 3300

# Migrate (idempotent) then start — Postgres must already be reachable.
ENTRYPOINT ["/entrypoint.sh"]
