# HayattaSim

iOS ve web için Türkçe/İngilizce yaşam simülasyonu (React Native + Expo, NestJS, PostgreSQL, Redis).

## Gereksinimler

- Node.js 22 veya üstü
- pnpm (`npm install -g pnpm`) — Windows'ta ayrıntılar için [geliştirme ortamı](docs/dev-environment.md)

## Komutlar

```bash
pnpm install        # bağımlılıkları kur
pnpm lint           # ESLint
pnpm typecheck      # TypeScript kontrolü
pnpm test           # birim testleri
pnpm build          # paketleri derle
pnpm format         # Prettier ile biçimlendir
```

`pnpm dev:web` komutu web uygulaması eklendiğinde (Görev 1.4) gelecek.

## Yapı

```
apps/        uygulamalar (mobile, api — sonraki görevlerde)
packages/
  shared/    ortak tipler ve oyun sabitleri (game-config.ts)
docs/        mimari, plan, oyun kuralları, açık kararlar, içerik taslakları
```

## Belgeler

- [Mimari](docs/architecture.md)
- [Uygulama planı](docs/implementation-plan.md)
- [Oyun kuralları](docs/game-rules.md)
- [Açık kararlar](docs/open-decisions.md)
- [Geliştirme ortamı](docs/dev-environment.md)
