# Web arayüzü (Expo web dışa aktarımı) + nginx. API adresi derleme sırasında gömülür.
FROM node:22-bookworm-slim AS build
RUN corepack enable
WORKDIR /repo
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
ARG EXPO_PUBLIC_API_URL
ENV EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL EXPO_NO_TELEMETRY=1
RUN pnpm exec turbo run build --filter=@hayattasim/mobile

FROM nginx:1.27-alpine
COPY docker/nginx.web.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/mobile/dist /usr/share/nginx/html
