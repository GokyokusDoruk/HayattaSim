# API, worker ve Expo (mobile) aynı imajı kullanır. Monorepo kökünden derlenir.
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/* && corepack enable
WORKDIR /repo

# Önce yalnız paket listeleri: kod değişince bağımlılık katmanı önbellekten gelir
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/e2e/package.json apps/e2e/
COPY apps/mobile/package.json apps/mobile/
COPY packages/content/package.json packages/content/
COPY packages/game-engine/package.json packages/game-engine/
COPY packages/i18n/package.json packages/i18n/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm exec turbo run build --filter=@hayattasim/api --filter=@hayattasim/mobile^...
ENV EXPO_NO_TELEMETRY=1
