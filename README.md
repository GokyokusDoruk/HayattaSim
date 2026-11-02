# HayattaSim

iOS ve web için Türkçe/İngilizce yaşam simülasyonu (React Native + Expo, NestJS, PostgreSQL, Redis).

## Gereksinimler

- Node.js 22 veya üstü
- pnpm (`npm install -g pnpm`) — Windows'ta ayrıntılar için [geliştirme ortamı](docs/dev-environment.md)
- Docker Desktop (PostgreSQL ve Redis için)

## İlk kurulum

```bash
pnpm install
cp .env.example .env          # Windows (cmd): copy .env.example .env
pnpm services:up              # PostgreSQL + Redis'i başlatır, ikisi de "healthy" olana kadar bekler
pnpm build                    # paketleri derler (API ortak paketi kullanır)
pnpm db:migrate               # veritabanı tablolarını oluşturur / günceller
pnpm db:seed                  # içerik kataloglarını (task, event, grup adları) veritabanına yazar
pnpm dev:web                  # servisleri, API'yi ve web uygulamasını birlikte başlatır
```

Canlıya alma: [docs/deploy.md](docs/deploy.md). Hız ölçeği: `GAME_SPEED` (docs/game-rules.md, T73).

Web uygulaması <http://localhost:8081> adresinde açılır (ilk açılışta derleme birkaç saniye sürebilir). Durdurmak için terminalde `Ctrl+C`.

API'yi kontrol etmek için tarayıcıda <http://localhost:3000/health> aç. Her şey yolundaysa şunu görürsün:

```json
{
  "status": "ok",
  "checks": { "database": "up", "redis": "up" },
  "time": "...",
  "gameDate": "2026-10-18"
}
```

PostgreSQL ya da Redis kapalıysa ilgili satır `"down"` olur ve sayfa 503 hatası döner. `gameDate`, oyunun saat dilimine (İstanbul) göre bugünün tarihidir.

### Hesap (kayıt / giriş)

<http://localhost:8081> açıldığında giriş ekranı gelir; "Kayıt ol" ile hesap açılır. Şifreler argon2id ile özetlenir, oturum 30 gün kullanılmazsa kapanır. Yerelde `.env` içindeki `JWT_SECRET` boş bırakılabilir (sabit geliştirme anahtarı kullanılır); production'da en az 32 karakterlik gizli bir değer zorunludur.

| Uç nokta              | Ne yapar                                                            |
| --------------------- | ------------------------------------------------------------------- |
| `POST /auth/register` | ad, soyad, e-posta, şifre (en az 8), 13 yaş beyanı → hesap + oturum |
| `POST /auth/login`    | e-posta + şifre → oturum                                            |
| `POST /auth/refresh`  | yenileme belirteciyle yeni erişim belirteci (eskisi geçersiz olur)  |
| `POST /auth/logout`   | bu cihazdaki oturumu kapatır                                        |
| `GET/PATCH /me`       | kendi hesabını görür / dil tercihini hesaba yazar                   |

| Servis        | Adres            | Not                                                                              |
| ------------- | ---------------- | -------------------------------------------------------------------------------- |
| PostgreSQL 17 | `localhost:5432` | kullanıcı/şifre/veritabanı: `hayattasim` (testler için ayrıca `hayattasim_test`) |
| Redis 7       | `localhost:6379` | BullMQ kuyrukları                                                                |

Servisler yalnızca bu bilgisayardan erişilebilir (`127.0.0.1`). Veriler Docker volume'larında saklanır; `pnpm services:down` silmez. Her şeyi sıfırlamak için: `docker compose down -v`.

Port doluysa (bilgisayarda başka bir PostgreSQL/Redis varsa) `.env` içinde `POSTGRES_PORT` / `REDIS_PORT` ve URL'leri değiştir.

Veritabanı şeması `apps/api/prisma/schema.prisma` dosyasındadır (Prisma). Şemayı değiştirdikten sonra `pnpm db:migrate` çalıştır; komut `apps/api/prisma/migrations/` altına yeni bir migration yazar ve uygular. Veritabanı testlerini çalıştırmak için test veritabanına da migration uygula:

```bash
# bash
DATABASE_URL=postgresql://hayattasim:hayattasim@localhost:5432/hayattasim_test pnpm db:migrate:deploy
DATABASE_URL_TEST=postgresql://hayattasim:hayattasim@localhost:5432/hayattasim_test pnpm test
```

```bat
:: Windows (cmd)
set "DATABASE_URL=postgresql://hayattasim:hayattasim@localhost:5432/hayattasim_test" && pnpm db:migrate:deploy
set "DATABASE_URL_TEST=postgresql://hayattasim:hayattasim@localhost:5432/hayattasim_test" && pnpm test
```

(`set` ile verilen değerler yalnızca o terminal penceresinde geçerlidir; iş bitince pencereyi kapat.)

`DATABASE_URL_TEST` tanımlı değilse veritabanı testleri atlanır, diğer testler yine çalışır.

Veritabanına bağlanmak için ayrıca araç gerekmez:

```bash
docker compose exec db psql -U hayattasim
docker compose exec redis redis-cli
```

## İçerik katalogları

Tasklar, eventler ve din/takım/ideoloji grupları `packages/content/catalog/` altındaki JSON dosyalarındadır: `tasks.json`, `group-tasks.json`, `daily-events.json`, `personal-events.json`, `identity-groups.json`. Her metin Türkçe (`tr`) ve İngilizce (`en`) yazılır; oyuncunun grubunun adı `{religion}`, `{team}`, `{ideology}` yer tutucularıyla geçer. Bir dosyayı değiştirdikten sonra:

```bash
pnpm content:validate   # şema, eksik çeviri, yinelenen kimlik/metin, hedef sayılar
pnpm db:seed            # veritabanına yazar
```

Doğrulama hatası varsa seed hiçbir şey yazmaz. Katalogdan silinen bir öğe veritabanından silinmez, "kullanımdan kaldırıldı" olarak işaretlenir. Hedef sayılara (150 task, 100 + 100 event, 24 grup task, her alanda 3 grup) ulaşılmadığı sürece doğrulayıcı yalnızca uyarı verir; katalog tamamlandığında bu kontrol zorunlu hâle getirilir.

## Komutlar

```bash
pnpm install        # bağımlılıkları kur
pnpm lint           # ESLint
pnpm typecheck      # TypeScript kontrolü
pnpm test           # birim testleri
pnpm build          # paketleri derle
pnpm format         # Prettier ile biçimlendir
pnpm services:up    # PostgreSQL + Redis'i başlat
pnpm services:down  # servisleri durdur (veriler kalır)
pnpm services:status # servislerin durumu
pnpm db:migrate     # şema değiştiyse yeni migration üretir ve uygular (geliştirme)
pnpm db:migrate:deploy # var olan migration'ları uygular (CI / sunucu)
pnpm db:reset       # yerel veritabanını silip tüm migration'ları baştan uygular (sonunda seed de çalışır)
pnpm db:seed        # katalogları doğrular ve veritabanına yazar; tekrar çalıştırmak güvenli
pnpm content:validate # katalogları doğrular (hata varsa çıkış kodu 1)
pnpm dev:web        # PostgreSQL + Redis + API + web uygulaması (http://localhost:8081)
pnpm dev:api        # yalnızca API (http://localhost:3000)
```

## Yapı

```
apps/
  api/       NestJS sunucusu (/health, clock servisi, auth, /me); prisma/ altında veritabanı şeması ve migration'lar
  mobile/    Expo + Expo Router istemcisi (web ve iOS); ekranlar src/app/ altında
docker/      servis yapılandırması (PostgreSQL ilk açılış betikleri)
packages/
  content/   içerik katalogları: catalog/*.json (tr + en), şemaları ve doğrulayıcısı
  shared/    ortak tipler ve oyun sabitleri (game-config.ts)
  game-engine/ saf oyun kuralları: yaş/dönem, bonusların birleşimi, task süresi/şansı/kazancı/kaybı
  i18n/      arayüz metinleri: tr.ts (kaynak) ve en.ts; yeni metin önce tr.ts'e eklenir
docs/        mimari, plan, oyun kuralları, açık kararlar, içerik taslakları
```

## Belgeler

- [Mimari](docs/architecture.md)
- [Uygulama planı](docs/implementation-plan.md)
- [Oyun kuralları](docs/game-rules.md)
- [Açık kararlar](docs/open-decisions.md)
- [Geliştirme ortamı](docs/dev-environment.md)
