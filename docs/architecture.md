# HayattaSim — Mimari

## 1. Genel bakış

```
┌──────────────────────────┐        HTTPS (REST)         ┌──────────────────────────────┐
│ apps/mobile (Expo)       │  ────────────────────────▶  │ apps/api (NestJS)            │
│  • Web (react-native-web)│  ◀──── Socket.IO (WS) ────  │  • HTTP API + WS gateway     │
│  • iOS                   │                             │  • Domain modülleri          │
└──────────────────────────┘                             └──────────┬──────────┬────────┘
                                                                    │          │
                                                        Prisma      │          │ BullMQ
                                                                    ▼          ▼
                                                           ┌────────────┐ ┌─────────┐
                                                           │ PostgreSQL │ │  Redis  │
                                                           └────────────┘ └────┬────┘
                                                                    ▲          │
                                                                    │          ▼
                                                         ┌──────────┴───────────────────┐
                                                         │ apps/api — worker süreci     │
                                                         │ (aynı kod, ayrı giriş noktası)│
                                                         └──────────────────────────────┘
```

- **Modüler monolit:** tek NestJS kod tabanı, iki süreç: `api` (HTTP + WebSocket) ve `worker` (BullMQ işleyicileri + zamanlayıcılar). Mikroservis yok.
- **Sunucu tek doğruluk kaynağıdır:** skor, başarı olasılığı, zar atma, task bitişi, sezon durumu, ödüller ve takas yalnızca sunucuda hesaplanır. İstemci yalnızca niyet gönderir (ör. "şu task adayını başlat"), sonuç değeri göndermez.

## 2. Monorepo yapısı (pnpm workspaces + Turborepo)

```
hayattasim/
├─ apps/
│  ├─ mobile/            Expo + Expo Router (web + iOS)
│  └─ api/               NestJS (src/main.ts = api, src/worker.ts = worker)
├─ packages/
│  ├─ shared/            Ortak TS tipleri, zod şemaları (API sözleşmesi), oyun sabitleri, saat yardımcıları
│  ├─ game-engine/       Saf (yan etkisiz) oyun kuralları: bonus hesapları, olasılık, mutluluk, vergi
│  ├─ content/           Katalog JSON dosyaları + şema doğrulayıcı + seed betiği
│  └─ i18n/              tr.ts / en.ts (eksik anahtar derleme hatası), dil listesi, dil seçme yardımcıları
├─ docker-compose.yml    postgres + redis
├─ docs/
└─ package.json          "dev:web", "dev", "test", "lint", "db:migrate", "db:seed", "content:validate"
```

**Neden `game-engine` ayrı paket:** kurallar saf fonksiyon olunca birim testleri kolaylaşır ve istemci yalnızca *gösterim* için (ör. "tahmini süre") aynı fonksiyonu kullanabilir; yetkili hesap yine sunucudadır.

## 3. İstemci (apps/mobile)

- TypeScript, React Native, Expo (güncel SDK), Expo Router (dosya tabanlı rota; web'de gerçek URL'ler).
- Duyarlı yerleşim: telefon / tablet / masaüstü kırılım noktaları; ortak bileşenler.
- Veri: TanStack Query (REST önbellek) + Socket.IO istemcisi (canlı event, bildirim, mesaj).
- i18n: `i18next` + `react-i18next`, `expo-localization`. Dil tercihi giriş öncesi cihazda (AsyncStorage: web'de localStorage, iOS'ta cihaz deposu), girişten sonra hesapta saklanır; hesaptaki değer önceliklidir.
- Kimlik doğrulama belirteci: iOS'ta SecureStore, web'de httpOnly cookie (bkz. open-decisions).
- Ana ekranın üstünde sabit **Yaşam Dönemi Şeridi**: yaş, dönem, dönem bonusu, kalan kişisel gün, sezon bitişine kalan süre.

## 4. API (apps/api) — modüller

| Modül | Sorumluluk |
|---|---|
| `auth` | Kayıt (ad, soyad, e-posta), giriş, oturum, hesap silme |
| `accounts` | Özel hesap verisi, dil tercihi, coin bakiyesi (ledger üzerinden) |
| `seasons` | Sezon oluşturma/kapanış, sezon arşivi |
| `characters` | Karakter oluşturma, ad benzersizliği, başlangıç puanları, yaş/dönem hesabı, meslek |
| `skills` | Beceri ağaçları, seviye açma, kimlik puanı dağıtımı, mensubiyet |
| `tasks` | Aday üretimi, başlatma, bitiş, sonuç, slotlar, süre kısaltma |
| `events` | Ortak günlük event, kişisel seçimli event |
| `social` | Arkadaşlık, uyum yüzdesi, engelleme, şikâyet |
| `groups` | Grup taskları (≤4 kişi) |
| `trades` | Beceri puanı takası (%25 yukarı yuvarlanan vergi) |
| `chat` | Bire bir ve grup mesajları (WS + kalıcı kayıt) |
| `notifications` | Uygulama içi bildirimler |
| `quests` | Günlük / haftalık görevler, coin ödülleri |
| `leaderboard` | Profil puanı, canlı sıralama, pazartesi snapshot'ı |
| `content` | Seed edilmiş katalogların okunması |
| `clock` | Tek saat kaynağı; `Europe/Istanbul` dönüşümleri; testte sahte saat |

## 5. Veri modeli (özet, ayrıntı Prisma şemasında)

- `Account` (özel: ad, soyad, e-posta, dil) — `Character` (sezon başına bir aktif) — `Season`.
- `Character.displayName` + `displayNameKey` (normalize edilmiş anahtar), **unique(seasonId, displayNameKey)**.
- `SkillUnlock` (açılan seviye + geliştirme), `IdentityInvestment` (gruba yatırılan toplam + o toplama ulaşılan an; mensubiyette eşitliği bozar).
- `PointWallet` (harcanmamış puanlar, türe göre; `happiness` türü Mutluluk Sayısıdır; bakiye eksiye düşemez) — her değişiklik `PointLedger` satırıyla (benzersiz `idempotencyKey`).
- `CoinLedger` (hesaba bağlı, sezonlar arası korunur).
- `TaskOffer` (kategori + zorluk başına 3 aday; task başlayınca silinir), `TaskRun` (durum: `RUNNING → SUCCEEDED | FAILED`; süre, şans, kazanç ve kayıp başlangıçta kilitlenir; bitişte zar `roll` yazılır; oyuncu toplayınca `collectedAt` ve bakiyelere gerçekten uygulanan değişim `outcome` yazılır, task o zamana kadar slotu tutar), `GroupTaskRun`, `GroupTaskMember`.
- `DailyEvent` (unique(date)), `PersonalEventChoice` (unique(characterId, date)).
- `Friendship`, `Block`, `Report`, `Conversation`, `Message`, `Notification`, `Trade`.
- `QuestProgress`, `LeaderboardSnapshot` + `LeaderboardSnapshotEntry` (değişmez arşiv).

## 6. Zaman ve sezon

- Tüm iş kuralları `Europe/Istanbul` takvimine göre; veritabanında zaman damgaları UTC (`timestamptz`) saklanır.
- **Sunucu günü:** İstanbul'da 00:00–24:00. **Sezon:** İstanbul takvim ayı.
- **Yaş:** karakterin oluşturulmasından sonra tamamlanan *tam* sunucu günü sayısı × 3 yıl (bkz. game-rules, open-decisions).
- `clock` servisi enjekte edilir; testlerde zaman ileri sarılabilir.

## 7. Zamanlanmış işler (BullMQ) ve tekrar güvenliği

| İş | Tetik | Benzersiz anahtar |
|---|---|---|
| Günlük ortak event üretimi | Her gün 00:00 İstanbul (repeatable `daily-event`); gün başına tek satır `daily_event_days(date PK)`, iş çalışmasa da günün ilk isteği seçer | `daily-event` |
| Kişisel event günlük sıfırlama | Aynı | (kayıt bazlı unique) |
| Task bitişi | Task başlarken `delay` ile | `task-resolve:{taskRunId}` |
| Grup task bitişi | Aynı | `group-task-resolve:{groupRunId}` |
| Haftalık ve sezon sonu leaderboard snapshot | Her gün 00:00 İstanbul (`leaderboard-snapshot`; pazartesi haftalık, ayın 1'i sezon sonu kaydı alınır) | Kayıt `(tür, anahtar)` benzersiz: `weekly` + pazartesi tarihi, `final` + sezon anahtarı |
| Sezon kapanışı / açılışı | Ayın 1'i 00:00 İstanbul (`season-close`; kaçarsa kurtarma taraması her dakika yeniden dener) | Sezon sonu kaydı `(final, sezon)` bir kez yazılır; eski karakterin verisinin silinmesi ve `seasons.settled_at` aynı işlemde |
| Günlük/haftalık görev sıfırlama | 00:00 / pazartesi 00:00 | tarih/hafta anahtarı |

**"Aynı ödül iki kez verilmez" garantisi üç katmandır:**
1. **BullMQ `jobId`** deterministik: aynı iş kuyruğa iki kez girmez. BullMQ kimlikte `:` kabul etmediği için kuyruktaki kimlik `ad_anahtar` biçimindedir (ör. `task-resolve_42`); ledger anahtarları `:` ile kalır. Biten işler 7 gün, başarısızlar 30 gün saklanır; geçici hatada iş 5 kez yeniden denenir (1, 2, 4, 8, 16 sn).
2. **Koşullu durum geçişi** tek transaction içinde: `UPDATE task_runs SET status='SUCCEEDED'|'FAILED' ... WHERE id=$1 AND status='RUNNING'`; etkilenen satır 0 ise işçi hiçbir şey yapmadan çıkar.
3. **Ledger'da benzersiz `idempotencyKey`** (ör. `task-reward:{taskRunId}:{tür}`, `task-loss:{taskRunId}:{tür}`): ödül satırı ikinci kez yazılamaz (unique constraint).

Task bitişi (`apps/api/src/tasks/task-resolve.handler.ts`): iş, task başlatıldıktan sonra bitiş anına gecikmeli eklenir; kuyruğa eklenemezse task yine başlar, worker'ın her dakika çalışan kurtarma taraması onu bitirir. İşleyici task satırını kilitler, yalnızca `RUNNING` ise zar atar ve sonucu kaydeder; puanlar değişmez. Bitiş anından önce gelen iş hata verip yeniden denenir.

Toplama (`POST /tasks/:id/collect`, Doruk): oyuncu "Topla"ya basınca değişim bakiyelere uygulanır (kayıp bakiyeden fazlaysa bakiye kadar, `settleOutcome`), `collectedAt` ve `outcome` yazılır. Task toplanana kadar slotu tutar (`collectedAt IS NULL`). Satır kilidi ve defter anahtarları ikinci toplamayı engeller (`409 ALREADY_COLLECTED`).

Zar (rastgelelik) sunucuda `crypto.randomInt` ile atılır ve sonuçla birlikte saklanır; yeniden deneme yeni zar atmaz, kayıtlı sonucu kullanır.
**Kurtarma:** worker çökerse açılışta ve sonra her dakika `status='RUNNING' AND endsAt < now()` kayıtları taranıp yeniden kuyruğa alınır (yine aynı anahtarlarla). Kuyrukta bekleyen iş çoğaltılmaz; kuyrukta bitmiş görünen ama veritabanında bitmemiş iş silinip yeniden eklenir. Kod: `apps/api/src/worker/worker.service.ts`; her iş türü bir `JobHandler`dır (`process`, isteğe bağlı `overdue` ve `repeat`). Tüm işler tek `game` kuyruğundadır.

## 8. Gerçek zamanlı (Socket.IO)

- NestJS WebSocket gateway (`apps/api/src/realtime/`), JWT ile el sıkışma: istemci erişim belirtecini `auth.token` ile yollar; geçersizse bağlantı `UNAUTHORIZED` ile reddedilir, istemci belirteci yenileyip yeniden bağlanır.
- Olaylar `packages/shared/src/realtime.ts`'te: `task.finished` (`runId`, `status`, `title`). Worker task bitince `Notifier` ile yayınlar; bildirim gitmese de oyun bozulmaz, ekran açılınca durum REST'ten okunur.
- Redis kanal anahtarı `{QUEUE_PREFIX}-socket.io` (testler kendi ön ekiyle ayrılır).
- Odalar: `account:{id}`, `season:{id}` (günlük event, sıralama), `conversation:{id}`, `group:{id}`.
- Worker olay yayınlamak için `@socket.io/redis-emitter` kullanır; birden fazla API örneği için `@socket.io/redis-adapter`.
- WS yalnızca bildirim taşır; durum değiştiren eylemler REST üzerinden gider (tek doğrulama yolu).

## 9. Güvenlik

- İstemciden gelen tüm girdiler zod/class-validator ile doğrulanır; hesaplanmış alanlar (skor, olasılık, ödül) istek gövdesinde kabul edilmez.
- Para benzeri kaynaklarda (puan, coin) **satır kilidi** (`SELECT ... FOR UPDATE`) veya koşullu güncelleme; negatif bakiye DB `CHECK` ile engellenir.
- Engellenen kullanıcı mesaj, arkadaşlık isteği, takas ve grup daveti gönderemez.
- Hız sınırlama (rate limit, `src/rate-limit`, kurallar `packages/shared/src/rate-limit.ts`): arkadaşlık isteği, mesaj şikâyeti, hesap silme (hesap başına); sabit pencere, sunucu belleğinde; aşılınca 429 `RATE_LIMITED` + `Retry-After`. Giriş ve kayıtta adres başına sınır yok; aynı e-postayla üst üste 3 hatalı şifrede giriş 15 dakika kapanır (`auth/login-attempts.ts`, 429 `LOGIN_LOCKED`); beklemeden girmek için şifre sıfırlama.
- Şifre sıfırlama: `POST /auth/password-reset/request` (kayıtlı olmasa da 204) e-postaya `APP_URL/reset-password?token=…` bağlantısı gönderir (30 dk, tek kullanım, yalnızca özeti saklanır, dakikada bir); `POST /auth/password-reset/confirm` yeni şifreyi yazar, bütün oturumları kapatır ve yeni oturum açar. E-posta `src/mail` (`Mailer`; `SMTP_URL` varsa nodemailer, yoksa günlüğe yazar). Sohbet mesajı sınırı (dakikada 20) veritabanından sayılır.
- Hesap silme (`POST /me/delete`, şifre onayı) hesabı ve bağlı her şeyi kalıcı siler; erişim belirteci her istekte hesabın var olduğuna da bakar. Sıralama arşivindeki satırlar (ad + puan) kalır.
- Özel veriler (ad, soyad, e-posta) hiçbir genel API yanıtında yer almaz; genel profil yalnızca karakter verisi döner.

## 10. İçerik katalogları

- `packages/content/catalog/` altında ayrı dosyalar: `daily-events.json` (100: 45 küçük / 45 orta / 10 büyük), `personal-events.json` (100), `tasks.json` (227), `group-tasks.json` (24), `rare-tasks.json` (45 nadir/efsanevi), `identity-groups.json` (din/takım/ideoloji, her alanda 3).
- Şemalar `packages/content/src/schema.ts`; ödül sayıları katalogda yazılmaz, kalıp ve zorluktan hesaplanır (`templateRewards`). Grup adı metinlerde `{religion}` / `{team}` / `{ideology}` yer tutucusudur.
- Veritabanı: `task_templates` (normal + grup, `kind`), `daily_events`, `personal_events`, `identity_groups`. Katalogdan çıkan öğe silinmez, `retired_at` alır.
- Her öğede sabit `id`, `tr` ve `en` metinleri, uygunluk koşulları (yaş dönemi, meslek), etki tanımları.
- `pnpm content:validate`: zod şeması + sayım/dağılım kontrolü + çeviri eksikliği + yinelenen id ve metin. CI'da zorunlu. Sayım kontrolü katalog tamamlanana kadar uyarıdır (`CATALOG_TARGETS.enforced`).
- `pnpm db:seed`: katalogları id'ye göre tek işlemde upsert eder (tekrar çalıştırılabilir); doğrulama hatası varsa hiçbir şey yazmaz.

## 11. Yerel geliştirme

- `docker compose up -d` → PostgreSQL 17, Redis 7 (adlandırılmış volume'lar).
- `pnpm dev:web` → Docker servislerini kontrol eder, API + worker + Expo web'i birlikte başlatır (varsayılan; bkz. open-decisions). Web URL'si: `http://localhost:8081`, API: `http://localhost:3000`.
- `.env.example` dosyaları; gizli değerler repoya girmez.

## 12. Test

- `packages/game-engine`: Vitest birim testleri (bonuslar, vergi, olasılık sınırları, yaş/dönem).
- `apps/api`: Vitest (NestJS decorator'ları için SWC ile derlenir); Testcontainers yerine Docker Compose'daki test veritabanı ile entegrasyon testleri; worker idempotency testleri (aynı işi iki kez çalıştır → tek ödül). API, NestJS 12 kullandığı için ESM'dir (`"type": "module"`).
- `apps/mobile`: kritik akışlar için Playwright ile web uçtan uca smoke testi.
