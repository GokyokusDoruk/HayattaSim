# HayattaSim — Uygulama Planı

Kural: her turda **tek görev**; görev sonunda test/kontrol, kısa rapor, bu belgenin güncellenmesi ve **onay beklenmesi**.
Durum: ✅ bitti · 🔄 sürüyor · ⏳ onay bekliyor · ⬜ başlanmadı

## Faz 0 — Hazırlık

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 0.1 | Ortam/araç raporu + `architecture`, `implementation-plan`, `game-rules`, `open-decisions` belgeleri | Belgeler okundu, onaylandı | ✅ |
| 0.3 | Oyun kurallarının Doruk ile netleştirilmesi; task, event, görev ve ad havuzu taslakları | open-decisions'ta oyun maddeleri ✅ | ✅ |
| 0.2 | (Doruk) pnpm kurulumu, PowerShell yürütme ilkesi; repo: GokyokusDoruk/HayattaSim ✅ | `pnpm --version` | ⬜ |

## Faz 1 — İskelet

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 1.1 | Monorepo iskeleti: pnpm workspaces, Turborepo, TS/ESLint/Prettier, `packages/shared`, CI | `pnpm install`, `pnpm lint`, `pnpm typecheck`, `pnpm test` | ✅ |
| 1.2 | `docker-compose.yml` (Postgres 17 + Redis 7, test veritabanı), `.env.example`, README kurulum bölümü, CI servis kontrolü | `pnpm services:up` (`docker compose up -d --wait`), sağlık kontrolleri yeşil | ✅ |
| 1.3 | `apps/api` NestJS iskeleti + `/health` (DB + Redis) + `clock` servisi | `curl localhost:3000/health` | ✅ |
| 1.4 | `apps/mobile` Expo + Expo Router iskeleti, duyarlı düzen, `pnpm dev:web` | Tarayıcıda `localhost:8081` açılıyor | ✅ |
| 1.5 | i18n altyapısı (tr/en), dil değiştirici, cihazda kalıcı tercih | Dil anında değişiyor, yenilemede korunuyor | ✅ |

## Faz 2 — Hesap, sezon, karakter

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 2.1 | Prisma şeması v1 (Account, Season, Character) + ilk migration | `pnpm db:migrate` | ✅ |
| 2.2 | Kayıt / giriş / çıkış (API + ekranlar), dil tercihinin hesaba yazılması | Uçtan uca kayıt-giriş akışı | ✅ |
| 2.3 | Sezon servisi: aktif sezonu bul/oluştur, İstanbul ay sınırları | Birim testleri (ay sınırı, saat dilimi) | ✅ |
| 2.4 | Karakter oluşturma: ad benzersizliği (NFKC + Türkçe küçük harf), hazır avatar, sezonda tek karakter (başlangıç 2000 puanı 3.5'te) | Testler: "Işık"/"ışık" çakışması, aynı anda aynı ad, yeni sezonda ad yeniden alınabilir | ✅ |
| 2.5 | `game-engine` + `game-config.ts`: ×10 ölçek, yaş (günde +3), dönemler, bonus birleşimi (dönem+meslek toplanır, beceriyle çarpılır, kayıp azaltmaları çarpılır), %100 şans sınırı + üst bilgi şeridi | Kural testleri (game-rules örnekleri birebir); şerit ekranda | ✅ |

## Faz 3 — İçerik ve beceriler

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 3.1 | `packages/content`: katalog şemaları, doğrulayıcı, seed betiği (boş/örnek verilerle) | `pnpm content:validate`, `pnpm db:seed` iki kez | ✅ |
| 3.2 | Task kataloğu (150): task-catalog-draft.md'den, kalıplar A/B/C + ★, tr/en | Doğrulayıcı: sayı, kalıp, dağılım, tr/en | ✅ |
| 3.3 | Ortak event (100: 45/45/10, taslak hazır) ve seçimli event (100, 50'si taslakta) katalogları; ad havuzu | Doğrulayıcı | ✅ |
| 3.4 | Grup task kataloğu (24) | Doğrulayıcı | ✅ |
| 3.5 | Puan cüzdanları + ledger, beceri ağaçları + geliştirmeler (API + ekran), başlangıç 2000 puan akışı, gruplara kimlik yatırımı, mensubiyet | Testler: maliyet, sıra, yetersiz puan, eşitlik kuralı | ✅ |
| 3.6 | Zorunlu meslek seçimi (11. gün ve sonrası ilk girişte) | Test: meslek yokken task başlatma reddi | ✅ |

## Faz 4 — Task motoru ve worker

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 4.1 | BullMQ altyapısı, `worker` süreci, kurtarma taraması | Worker log'ları, yeniden başlatma testi | ✅ |
| 4.2 | Task adayı üretme (1 saf + 2 karma) + başlatma + 3 slot + sezon bitimi kontrolü | API testleri | ✅ |
| 4.3 | Task bitişi: sunucu zarı, bonuslar, ödül/kayıp, **idempotency** | Aynı işi 2 kez çalıştır → tek ödül testi | ✅ |
| 4.4 | Task ekranları: renkli aday kartları (mavi/sarı/kırmızı, tüm bonuslar hesaplı), geri sayım, slotta sonuç (başarılıysa yeşil, kazanç/kayıp dökümü) + Topla butonu | Web'de uçtan uca task | ✅ |
| 4.5 | Socket.IO gateway + uygulama içi bildirimler (task bitti) | Bildirim canlı geliyor | ✅ |

## Faz 5 — Eventler

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 5.1 | Ortak günlük event işi (00:00 İstanbul, `unique(date)`) + ekran | Sahte saatle gün geçişi testi | ✅ |
| 5.2 | Kişisel seçimli event (günde bir, yaş/meslek filtresi, %50→%100) | Testler + ekran | ✅ |

## Faz 6 — Sosyal

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 6.1 | Arkadaşlık (4 limit, coinle 6'ya kadar) + uyum yüzdesi + engelleme | API testleri, ekran | ✅ |
| 6.2 | Bire bir mesajlaşma (WS + kayıt) + şikâyet | İki tarayıcı penceresiyle canlı test | ✅ |
| 6.3 | Grup mesajlaşma | Aynı | ✅ |
| 6.4 | Karşılıklı farklı türden puan takası (günde 1, %25 vergi, sayfada not) | Vergi ve eşzamanlılık testleri | ✅ |
| 6.5 | Grup taskları (≤4 kişi) | Uçtan uca | ✅ |

## Faz 7 — Görevler, coin, sıralama, sezon

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 7.1 | Coin ledger, slot ve arkadaş yeri satın alma, süre kısaltma | Testler | ✅ |
| 7.1b | Günlük giriş ödülü (5 coin) ve günlük görevler (quests-draft.md) | Testler | ✅ |
| 7.1c | Haftalık ve sezonluk görevler (quests-draft.md) | Testler | ✅ |
| 7.2 | Mutluluk / profil puanı + canlı sıralama | Testler (formül OD-4'e bağlı) | ✅ |
| 7.3 | Pazartesi 00:00 Leaderboard Snapshot + arşiv ekranı | Sahte saatle snapshot testi, tekrar çalıştırma güvenli | ✅ |
| 7.4 | Sezon kapanışı/açılışı: sıfırlama + korunanlar | Uçtan uca sezon geçişi testi | ✅ |

## Faz 8 — Cilalama ve iOS

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 8.1 | Hesap silme, hız sınırlama, hata ekranları, erişilebilirlik turu | Kontrol listesi | ✅ |
| 8.2 | Playwright web smoke testleri | `pnpm test:e2e` | ✅ |
| 8.3 | iPhone'da Expo Go ile deneme (LAN IP ayarı) | Telefonda oynanıyor | ⬜ |
| 8.4 | EAS yapılandırması, development build / TestFlight (Apple hesabı gerekir) | TestFlight'ta kurulum | ⬜ |

## Değişiklik günlüğü

- 2026-10-17 — Görev 0.1 tamamlandı.
- 2026-10-18 — Oyun kuralları Doruk ile netleştirildi (0.3); sıradaki görev 1.1.
- 2026-10-18 — Görev 1.1 PR olarak açıldı, onay bekleniyor.
- 2026-10-18 — Görev 1.2 PR olarak açıldı (1.1 PR'ının üzerine), onay bekleniyor.
- 2026-10-18 — Görev 1.1 (PR #1) main'e birleştirildi.
- 2026-10-18 — Görev 1.2 (PR #2) main'e girdi.
- 2026-10-18 — Görev 1.3 PR olarak açıldı (NestJS 12, `/health`, `clock`), onay bekleniyor.
- 2026-10-18 — Görev 1.3 (PR #3) main'e birleştirildi.
- 2026-10-18 — Görev 1.4 PR olarak açıldı (Expo SDK 58 + Expo Router, telefon/tablet/masaüstü düzeni, `pnpm dev:web` = servisler + API + web), onay bekleniyor.
- 2026-10-18 — Görev 1.4 (PR #4) main'e birleştirildi.
- 2026-10-18 — Görev 1.5 PR olarak açıldı (`packages/i18n` tr/en metinleri, i18next, başlıkta TR/EN seçici, tercih cihazda saklanıyor), onay bekleniyor.
- 2026-10-18 — Görev 1.5 (PR #5) main'e birleştirildi.
- 2026-10-18 — Görev 2.1 PR olarak açıldı (Prisma 7: `accounts`, `seasons`, `characters` tabloları, ilk migration, `pnpm db:migrate`; `/health` artık Prisma ile), onay bekleniyor.
- 2026-10-18 — Görev 2.1 (PR #6) main'e birleştirildi.
- 2026-10-18 — Görev 2.2 PR olarak açıldı (e-posta + şifre ile kayıt/giriş/çıkış, argon2id, 15 dk erişim JWT'si + 30 gün yenileme belirteci, giriş/kayıt ekranları, dil tercihi hesaba yazılıyor), onay bekleniyor.
- 2026-10-18 — Görev 2.2 (PR #7) main'e birleştirildi.
- 2026-10-18 — Görev 2.3 PR olarak açıldı (sezon sınırları `packages/shared/src/season.ts`, `SeasonsService.current()` ayın ilk isteğinde sezonu açar ve süresi dolanı kapatır, `GET /seasons/current`), onay bekleniyor.
- 2026-10-18 — Görev 2.3 (PR #8) main'e birleştirildi.
- 2026-10-18 — Görev 2.4 PR olarak açıldı (ad kuralları `packages/shared/src/character.ts`, `POST /characters` ve `GET /characters/me`, karakteri olmayan oyuncuya oluşturma ekranı, 8 hazır avatar; eski "50+50 puan dağıtımı" maddesi kurallardaki 2000 başlangıç puanıyla değişti ve 3.5'e kaldı), onay bekleniyor.
- 2026-10-18 — Görev 2.4 (PR #9) main'e birleştirildi.
- 2026-10-18 — Görev 2.5 PR olarak açıldı (`packages/game-engine`: yaş/dönem, beceri bonusları, task süresi/şansı/kazancı/kaybı, zar; beceri ağacı ve dönem/meslek bonusları `game-config.ts`'te; ana ekranın üstünde sabit yaşam dönemi şeridi; yuvarlama ve karma task süresi varsayılanları OD-35'te), onay bekleniyor.
- 2026-10-18 — Görev 2.5 (PR #10) main'e birleştirildi; OD-35 yuvarlama ve karma task süresi kuralları Doruk tarafından onaylandı.
- 2026-10-18 — Görev 3.1 PR olarak açıldı (`packages/content`: 5 katalog dosyası, zod şemaları, `pnpm content:validate`; veritabanında 4 katalog tablosu, `pnpm db:seed` tekrar çalıştırılabilir; örnek veriler taslaklardan; varsayılanlar open-decisions T9'da), onay bekleniyor.
- 2026-10-18 — Görev 3.1 (PR #13) main'e birleştirildi; T9 varsayılanları Doruk'un onayını bekliyor.
- 2026-10-18 — Görev 3.2 PR olarak açıldı (`tasks.json` 150 task, tr/en: çocukluk 36, saf 54, karma 60, 34'ünde ★; task sayısı ve her dönem × kategori × zorlukta aday çıkacak kadar şablon artık zorunlu; varsayılanlar open-decisions T10'da), onay bekleniyor.
- 2026-10-18 — Görev 3.2 (PR #15) main'e birleştirildi; T10 varsayılanları Doruk'un onayını bekliyor.
- 2026-10-18 — T9 ve T10 Doruk tarafından onaylandı: çocukluk tasklarına ★ eklendi (9 task), biten tasklar ve çıkmış seçimli eventler yeniden aday olabilir.
- 2026-10-18 — Görev 3.3 PR olarak açıldı (`daily-events.json` 100: 45/45/10, `personal-events.json` 100: çocukluk 30, yetişkinlik 25 + meslek 15, yaşlılık 30; 9 grup; event ve grup sayıları artık zorunlu; varsayılanlar open-decisions T11'de), PR #18 ile birleşti. Doruk T11 onayladı (✅); değişiklik: riskli seçenekte başarısızlıkta mutluluk da yarı oranında kaybedilir.
- 2026-10-18 — Görev 3.4 PR olarak açıldı (`group-tasks.json` 24 grup taskı, tr/en: çocukluk 6, yetişkinlik ve yaşlılık 18; her dönem ve zorlukta en az bir grup taskı zorunlu; 11'inde ★; varsayılanlar open-decisions T12'de), onay bekleniyor.
- 2026-10-18 — Görev 3.4 (PR #20) main'e birleştirildi; T12 Doruk tarafından onaylandı.
- 2026-10-18 — Görev 3.5 PR olarak açıldı (puan cüzdanı + defter, `GET /skills/me`, `POST /skills/start|unlock|upgrade|invest`, başlangıç 2000 puan ekranı, beceri ekranı, gruplara kimlik yatırımı ve mensubiyet; kurallar `packages/game-engine/src/points.ts`; varsayılanlar open-decisions T13'te), onay bekleniyor.
- 2026-10-18 — T13 Doruk onayıyla değişti: başlangıç 2000 puanı üç özelliğe serbestçe bölünüyor, sonra oyuncu becerileri inceleyip isterse açıyor ve "Oyuna başla" diyor (PR #22 güncellendi).
- 2026-10-18 — Görev 3.5 tamamlandı (PR #22 ve #23 birleşti).
- 2026-10-18 — Görev 3.6 PR olarak açıldı (kurallar `packages/game-engine/src/profession.ts`, `POST /characters/me/profession`, task başlatmadan önce çağrılacak `characterForTaskStart` meslek yoksa `PROFESSION_REQUIRED` ile reddeder, meslek seçme ekranı; varsayılanlar open-decisions T14'te), onay bekleniyor.
- 2026-10-18 — Görev 3.6 tamamlandı (PR #24 ve #25 birleşti; T14 ✅).
- 2026-10-18 — Görev 4.1 PR olarak açıldı (BullMQ 6, tek `game` kuyruğu, `src/worker.ts` süreci, açılışta kurtarma taraması, her gün 00:00 İstanbul `season-tick` işi; `pnpm dev:web` artık worker'ı da başlatır), onay bekleniyor.
- 2026-10-18 — Görev 4.1 tamamlandı (PR #26 birleşti).
- 2026-10-18 — Görev 4.2 PR olarak açıldı (`GET /tasks/candidates`, `POST /tasks/start`, `GET /tasks/active`; adaylar `packages/game-engine/src/candidates.ts`, başlıktaki grup adı `packages/content/src/titles.ts`; tablolar `task_offers`, `task_runs`; task bitişi işi 4.3'te; varsayılanlar open-decisions T15'te), onay bekleniyor.
- 2026-10-18 — Görev 4.2 PR #27 ile main'e girdi ✅. Doruk kararı: kimlik yatırımı başarı şansını etkilemez; game-rules §8 düzeltildi.
- 2026-10-18 — Görev 4.3 PR olarak açıldı (`TaskResolveHandler`: sunucu zarı, kazanç/kayıp, tekrar korumalı; task başlatılınca bitiş işi kuyruğa girer; kurtarma taraması geciken taskları bitirir; varsayılanlar open-decisions T16'da), onay bekleniyor.
- 2026-10-18 — Görev 4.3 PR #28 ile main'e girdi. T16 ✅ (Doruk): puanlar "Topla" ile eklenir (`POST /tasks/:id/collect`), task toplanana kadar slot tutar, kuyruk hatasında task yine başlar ve worker her dakika kurtarma taraması yapar; düzeltme ayrı PR'da. 4.4'teki slot ekranı sonucu (başarılıysa yeşil) ve Topla butonunu gösterecek.
- 2026-10-19 — Görev 4.4 PR olarak açıldı (ana ekranda task slotları: geri sayım, başarılıysa yeşil / başarısızsa kırmızı slot, kazanç/kayıp, Topla; `new-task` ekranında kategori + zorluk seçimi ve zorluğa göre renkli 3 aday kartı; varsayılanlar open-decisions T17'de), onay bekleniyor.
- 2026-10-19 — Görev 4.4 PR #30 ile main'e girdi ✅ (T17 ✅).
- 2026-10-19 — Görev 4.5 PR olarak açıldı (Socket.IO + Redis adaptörü, worker `task.finished` yayınlar, uygulamada bildirim kartı ve slot kendiliğinden yenilenir; varsayılanlar open-decisions T18'de), onay bekleniyor.
- 2026-10-19 — Görev 4.5 PR #31 ile main'e girdi ✅ (T18 onay bekliyor).
- 2026-10-19 — Görev 5.1 PR olarak açıldı (her gün 00:00 İstanbul `daily-event` işi günün eventini seçer, `daily_event_days` tablosunda gün başına tek satır; etkiler o gün başlatılan taskların kartına uygulanır, task başladığı günün eventini taşır; `GET /events/today`; ana ekranda yaşam şeridinin altında "Günün eventi"; varsayılanlar open-decisions T19'da), onay bekleniyor.
- 2026-10-19 — Görev 5.1 PR #32 ile main'e girdi ✅. T19 ✅ (Doruk): "mutluluk veren tasklar" kapsamı kaldırıldı; mutluluk eventleri "Tüm tasklarda mutluluk kazancı" oldu (K37, K38, O38, O39).
- 2026-10-19 — Görev 5.2 PR olarak açıldı (oyuncuya günde bir seçimli event, dönemine ve mesleğine göre; `personal_event_days` tablosunda oyuncu+gün başına tek satır; riskli seçenekte sunucu zarı; puanlar "Topla" ile hesaba geçer, toplanmayan sonuç ertesi gün kendiliğinden toplanır; gece yarısından sonraki ilk açılışta yeni event pencerede karşılar; `GET /events/personal/today`, `POST /events/personal/:id/choose`, `POST /events/personal/:id/collect`; kurallar `packages/game-engine/src/personal-event.ts`; ana ekranda "Bugünün seçimi" kartı; open-decisions T20). PR #34 birleşti. Doruk T20'yi onayladı (✅): puanlar "Topla" ile, gece yarısından sonraki ilk açılışta yeni event pencerede; ayrı PR'la eklendi, 5.2 ✅.
- 2026-10-19 — Görev 6.1 PR olarak açıldı (arkadaşlık hesaplar arasında, sezonlar arasında korunur; `friendships` tablosunda iki hesap için tek satır (`pair_key`), `blocks` tablosu, `accounts.friend_slots` 4–6; `GET /friends`, `POST /friends/requests`, `POST /friends/requests/:id/accept`, `DELETE /friends/:id`, `GET/POST/DELETE /blocks`; kabulde iki hesap kilitlenir, yer aşılamaz; uyum kuralı `packages/game-engine/src/social.ts`; mobilde Arkadaşlar ekranı; varsayılanlar open-decisions T21'de), onay bekleniyor.
- 2026-10-19 — Görev 6.1 PR #36 ile main'e girdi ✅. Doruk T21'e cevap verdi: gelen istekler ayrı "Arkadaşlık istekleri" sayfasında yanıtlanır, engellenenler listesi her zaman görünür; arkadaş yeri dolu oyuncu istek gönderemez (T21c); T21 ✅.
- 2026-10-19 — Görev 6.2 PR olarak açıldı (`conversations` (bire birde `pair_key`), `conversation_members` (`last_read_at`), `messages` (1–500 karakter CHECK, `hidden_at`), `message_reports`; `GET /conversations`, `POST /conversations/direct`, `GET/POST /conversations/:id/messages` (50'şer sayfa, `before`), `POST /conversations/:id/read`, `POST /messages/:id/report`; mesaj kaydedildikten sonra Redis üzerinden Socket.IO `chat.message` olayıyla üyelere iletilir; mobilde Mesajlar listesi, sohbet ekranı, mesaj kartı; varsayılanlar open-decisions T22'de), onay bekleniyor.
- 2026-10-19 — Görev 6.2 birleşti (PR #38). T22 cevaplarıyla (PR #39): mesajlar sezonda sıfırlanır (yalnızca bu sezonun mesajları görünür, okunmamış sayılır); sohbet son 10 mesajla açılır, yukarı kaydırınca 10'ar eski mesaj yüklenir (`MESSAGE_PAGE_SIZE`). Görev 6.2 ✅, T22 ✅. Sıradaki: 6.3.
- 2026-10-19 — Görev 6.3 (PR #40): `conversations.name` (3–30 karakter CHECK, yalnızca grupta), `owner_id`, `closed_at`; `POST /conversations/groups`, `PATCH /conversations/:id` (ad), `POST /conversations/:id/members` ve `DELETE /conversations/:id/members/:playerId` (yalnızca yönetici), `POST /conversations/:id/leave` (yönetici ayrılınca grup dağılır, son üyeyle silinir). Gruptaki herkes birbirinin arkadaşı olmalı (`MEMBERS_NOT_FRIENDS`); arkadaşlık bitince ya da engellemede iki oyuncu ortak grupta kalmaz (`FriendsService.separateInGroups`). `chat.message` olayına `groupName`; mobilde "Grup kur", grup bilgisi ekranı, mesajda yazanın adı. T23 Doruk'un cevaplarıyla ✅, görev 6.3 ✅. Sıradaki: 6.4.
- 2026-10-19 — Görev 6.4 PR olarak açıldı (`trade_offers` tablosu: verilen ve istenen tür/miktar, gün, PENDING|ACCEPTED|DECLINED|CANCELLED; CHECK ile farklı tür, Mutluluk yok, en az 4 puan; oyuncu başına günde tek bekleyen teklif kısmi benzersiz indeksle; `GET /trades`, `POST /trades`, `POST /trades/:id/accept`, `POST /trades/:id/decline`, `DELETE /trades/:id`; kabulde iki karakter kilitlenir, bakiye ve günlük hak kilit altında bakılır, defterde `trade` sebebi; vergi `tradeReceivedAmount`; teklif Socket.IO `trade.offer` olayıyla bildirilir; mobilde Takas sayfası; varsayılanlar open-decisions T24'te). Doruk T24'e cevap verdi: en az 4 puan; takas olunca ikisinin de günlük hakkı biter; kalan hak ana ekran düğmesinde, takas sayfasında ve arkadaş adının yanında gösterilir. T24 ✅, görev 6.4 ✅. Sıradaki: 6.5.
- 2026-10-19 — Görev 6.5 PR olarak açıldı (`group_tasks` (LOBBY|STARTED|CANCELLED, ortak şans, uyum, tek zar) ve `group_task_members` (INVITED|JOINED|DECLINED|LEFT) tabloları, `task_runs.group_task_id`; oyun motorunda `previewGroupTask`; `GET /group-tasks`, `POST /group-tasks`, `POST /group-tasks/:id/join|decline|leave|start`; başlatınca her üyeye kendi ödülleriyle bir task kaydı açılır, zar grup satırı kilitlenerek bir kez atılır ve tüm üyelere yazılır; lobi slot tutar (`usedSlots`); davet Socket.IO `group-task.invite` olayıyla bildirilir; mobilde Grup taskı sayfası, ana ekranda lobi kartı ve grup üyeleri; varsayılanlar open-decisions T25'te), onay bekleniyor.
- 2026-10-19 — Görev 6.5, Doruk'un T25 cevaplarıyla PR #43'te güncellendi: lider ve "Başlat" kaldırıldı (`group_tasks.creator_id`); oyuncu kişi sayısını seçip boş slotu olan arkadaşlarını davet eder, hepsi kabul edince task kendiliğinden başlar, biri reddeder ya da vazgeçerse iptal olur; oyuncu aynı anda tek grup taskında olabilir (bekleyen ya da süren/toplanmamış); grup kazancı %50 fazla (`GROUP_TASK_GAIN_PCT`); kategoriye özel günlük eventler grup taskına uygulanmaz; Socket.IO `group-task.update` olayı (başladı/iptal); kart arka planı türe göre (saf mavi, karma yeşil, grup kahverengi). T25'te kalan iki küçük soru onay bekliyor.
- 2026-10-19 — Doruk T25'in kalan sorularını cevapladı: grup taskına yalnızca "tüm tasklar" ve "grup taskları" eventleri uygulanır; kazancı artıran tüm bonuslar (beceri, dönem, meslek, event, grup) tüm tasklarda mutluluk kazancını da artırır (OD-35d değişti; karma taskta kategoriye özel bonus ortalamayla). T25 ✅, görev 6.5 ✅; Faz 6 bitti. Sıradaki: 7.1.
- 2026-10-19 — Görev 7.1 iki parçaya ayrıldı: önce coin, sonra görevler (7.1b, quests-draft.md onayı bekleniyor). 7.1 PR olarak açıldı: `accounts.coins` (CHECK ≥ 0) ve `accounts.task_slots` (3–5), `coin_ledger` tablosu (sebep quest|task_slot|friend_slot|speed_up, sonraki bakiye, benzersiz idempotency anahtarı); `GET /coins`, `POST /coins/task-slot`, `POST /coins/friend-slot`, `POST /tasks/:id/speed-up` (kalan her başlamış saat 20 coin, taskı hemen bitirir, iş yeniden zamanlanır; grup taskı hızlandırılamaz); slot sınırı artık hesaptaki `task_slots`; mobilde Coin sayfası ve "Hemen bitir" düğmesi; varsayılanlar open-decisions T26'da, onay bekleniyor.
- 2026-10-19 — Doruk T26'ya cevap verdi: task slotu 2000'er, arkadaş yeri 1000 / 1500 coin; "Hemen bitir" kalan saati aşağı yuvarlar, saati 10 coin (3 sa 15 dk → 30 coin) ve task'ı zarsız, her zaman başarılı bitirir (`task_runs.sped_up_at`, migration `20261019150000_speed_up`; bekleyen bitiş işi silinir); grup taskında düğme soluk; günlük 5 coin giriş ödülü 7.1b'ye eklendi. T26 ✅, görev 7.1 ✅. Sıradaki: 7.1b.
- 2026-10-19 — Görev 7.1b PR olarak açıldı: `quests` (karakter, dönem, gün, sıra, şablon, hedef, coin, ilerleme, durum; CHECK ile sayaç 0–hedef, hedefe ulaşan tamamlanmış) ve `daily_logins` tabloları, coin sebebi `login_reward`; görev tanımları `@hayattasim/shared` DAILY_QUESTS (27), ilerleme oyun motorunda `advanceQuest`; `GET /quests` (günün ilk açılışında 5 coin, görevler ilk ihtiyaçta seçilir); task başlatma/toplama, grup taskı, seçimli event, mesaj, beceri, kimlik yatırımı ve takas aynı işlemde görevleri ilerletir, biten görevin coini hemen eklenir; mobilde ana ekranda Günlük görevler; varsayılanlar open-decisions T27'de, onay bekleniyor. Haftalık ve sezonluk görevler 7.1c'ye ayrıldı.
- 2026-10-19 — Doruk T27'ye cevap verdi: görev bitince "Görev tamamlandı" ve Topla düğmesi çıkar, coin `POST /quests/:id/collect` ile alınır (`quests.collected_at`, `seen_at` kaldırıldı, migration `20261019170000_quest_collect`; dünden toplanmayan görev ertesi gün ilk açılışta kendiliğinden toplanır); task görevlerini yalnızca başarılı task ilerletir; puan görevi 200 puan (task + seçimli event kazancı, kayıp düşülmez). T27 ✅, görev 7.1b ✅. Sıradaki: 7.1c (Doruk'un haberini bekliyor).
- 2026-10-19 — Doruk T28'e cevap verdi: 1 saatten az kalan taskta "Hemen bitir" yok (API `SPEED_UP_UNDER_HOUR`), slot 2000 coin kalır. T28 ✅.
- 2026-10-19 — Görev 7.1c PR olarak açıldı: `WEEKLY_QUESTS` (18) ve `SEASONAL_QUESTS` (18) `@hayattasim/shared` içinde; hafta pazartesi 00:00 İstanbul (`gameWeekAt`), sezonluk görevler ay anahtarıyla; `GET /quests` artık günlük, haftalık ve sezonluk görevleri, hafta ve sezon bitişini döner, dönemi geçmiş toplanmamış görevleri toplar, yaşam dönemini ve arkadaş sayısını görevlere işler; yeni olaylar: beceri açma/geliştirme (dal, seviye), kimlik puanı miktarı, meslek seçimi, arkadaş ekleme, günün günlük görevlerinin hepsi; mobilde ana ekranda "Haftalık ve sezonluk görevler" düğmesi ve `/quests` sayfası. Yeni tablo yok. Varsayılanlar open-decisions T29'da, onay bekleniyor.
- 2026-10-19 — Doruk T29'a cevap verdi: haftalık 3 görev rastgele, ödülü zorluğa göre 25 / 50 / 75 coin; sezonda rastgele 5 sezonluk görev (coin karışımı yok); "4 arkadaş" görevi yalnızca bu sezon eklenen yeni arkadaşları sayar; çocuklukta haftalık kimlik görevi gelmez. T29 ✅, görev 7.1c ✅.
- 2026-10-19 — Görev 7.2 PR olarak açıldı: oyun motorunda `profileScore` (Mutluluk Sayısı + Özellik Puanı, mesleğin alanı ×1,2 + Kimlik Puanı × grup sırası çarpanı; özellik ve kimlik ayrı yarım yukarı yuvarlanır), `groupStandings` (alan başına en çok ×1,2, en az ×0,8, arası ×1; eşitler aynı; hepsi eşitse ×1), `rankScores` (1, 2, 2, 4); API `GET /leaderboard?scope=all|friends` her istekte bu sezon oyuna başlamış karakterlerden hesaplar (ilk 100 + oyuncunun kendi sırası ve ayrıntısı + grup sıraları); mobilde ana ekranda "Sıralama" düğmesi ve `/leaderboard` sayfası. Yeni tablo yok. Varsayılanlar open-decisions T30'da.
- 2026-10-19 — T30 ✅: Doruk formülü (mutluluk + elde kalan fizik/zihin/finans, mesleğin alanı ×1,2 + kimlik yatırımı × grup sırası ×1,2/×1/×0,8) ve diğer varsayılanları (eşit sıra, ilk 100, yuvarlama) aynen onayladı. Görev 7.2 ✅; sıradaki 7.3.
- 2026-10-19 — Görev 7.3 PR olarak açıldı: tablolar `leaderboard_snapshots` (tür weekly/final + anahtar benzersiz, grupların o anki sırası JSON) ve `leaderboard_snapshot_entries` (bütün oyuncular, ad/avatar/puan ayrıntısı kopyası); tetikleyici güncelleme ve silmeyi reddeder. Worker'da her gün 00:00 `leaderboard-snapshot` işi pazartesi haftalık, ayın 1'i sezon sonu kaydını alır; kaçan kayıt kurtarma taramasıyla alınır. API `GET /leaderboard/snapshots` ve `/leaderboard/snapshots/:id`; mobilde "Geçmiş sıralamalar" ve kayıt sayfası. Varsayılanlar open-decisions T31'de.
- 2026-10-19 — T31 ✅: Doruk varsayılanları onayladı; arşivde Arkadaşlar sekmesi şimdilik yok. Rozet yalnızca sezon sonu kaydında (1. altın, 2–3. gümüş, 4–10. bronz), profil sayfasıyla yapılacak. Görev 7.3 ✅; sıradaki 7.4.
- 2026-10-19 — Görev 7.4 PR olarak açıldı: `seasons.settled_at`; worker'da `season-close` işi (ayın 1'i 00:00 + her dakika kurtarma) biten sezonun toplanmamış task ve seçimli event sonuçlarını "Topla" ile aynı defter anahtarlarıyla ekler, süren task varsa bekler, sezonu kapatır; sezon sonu sıralama kaydı bundan sonra alınır. Sıfırlama silme değil, yeni sezonun yeni karakteridir. Mobilde sezon bitince karakter yeniden yüklenir; oluşturma ekranında geçen sezonun sonucu. Varsayılanlar open-decisions T32'de.
- 2026-10-19 — T32 ✅ (Doruk düzeltti): toplanmayan task ve event sonuçları sayılmaz (kendiliğinden ekleme kaldırıldı, süren task beklenmez); cepteki kimlik puanı yalnızca sezon sonu sıralamasında ×1; kapanışta eski karakterin puanları, becerileri, yatırımları, taskları, eventleri, görevleri ve takasları silinir, `characters.final_score` / `final_rank` kalır (toplanmamış görev coini önce eklenir). Görev 7.4 ✅; Faz 7 bitti, sıradaki 8.1.
- 2026-10-19 — Görev 8.1 PR olarak açıldı: `POST /me/delete` (şifre onayı, kalıcı silme; grup sohbeti dağılır, lobi grup taskı iptal, başlamış grup taskı başka üyeye geçer; silinen hesabın belirteci hemen geçersiz); `src/rate-limit` sabit pencereli hız sınırı (`@RateLimit`, 429 `RATE_LIMITED`, kurallar `shared/rate-limit.ts`) giriş, kayıt, yenileme, arkadaşlık isteği, şikâyet ve hesap silmede; mobilde "Hesabım" sayfası, çöken ekran için hata ekranı, erişilebilirlik turu. Kontrol listesi `docs/checklist-8.1.md`, varsayılanlar open-decisions T33'te.
- 2026-10-19 — T33 ✅ (Doruk düzeltti): giriş, kayıt ve yenilemede adres başına sınır kaldırıldı; yerine aynı e-postayla üst üste 3 hatalı şifrede giriş 15 dakika kapanır (`auth/login-attempts.ts`, 429 `LOGIN_LOCKED`). Diğer varsayılanlar aynen onaylandı. Görev 8.1 ✅; sıradaki 8.2.
- 2026-10-19 — T33 ek (Doruk): "Şifremi unuttum": `POST /auth/password-reset/request` e-postaya bağlantı gönderir, `POST /auth/password-reset/confirm` yeni şifreyi yazıp oturum açar; tablo `password_reset_tokens` (migration 20261019230000_password_reset); `src/mail` (nodemailer 8.0.11, `SMTP_URL` yoksa günlüğe yazar); mobilde `forgot-password` ve `reset-password` ekranları.
- 2026-10-19 — Görev 8.2 PR olarak açıldı: `apps/e2e` (@playwright/test 1.56.1), `pnpm test:e2e` API'yi ve Expo web çıktısını kendisi açar; 7 smoke testi (kayıt→karakter→başlangıç puanı→ana sayfa, hatalı şifre/giriş/çıkış, task başlatma, arkadaşlık + mesaj, sıralama + görevler, şifremi unuttum, hesap silme); CI services işinde çalışır, hata olursa rapor yüklenir. Testler 8.1'deki bir hatayı buldu: yeni kayıt olan oyuncu karakter oluşturma yerine Hesabım sayfasına düşüyordu; Hesabım artık yalnızca ana sayfa durumunda açık. Varsayılanlar open-decisions T34'te.
- 2026-10-19 — T34 ✅ (Doruk): 7 yol, kapsam dışı akışlar, masaüstü Chrome + Türkçe, CI'da bir yeniden deneme ve karakteri olmayana kapalı Hesabım aynen onaylandı. Görev 8.2 ✅.
- 2026-10-20 — Doruk'un istekleri (8.2 sonrası, deneme geri bildirimi): kayıttan sonra karakter ekranından önce oyun tanıtımı; ana ekranın altında Yetenek Ağacı ve Ana Sayfa sekmeleri; yetenek ekranı ağaç görünümü (Fiziksel/Zihinsel/Finansal alt sekmeleri, dallar, çizgiler, silik/parlayan düğümler, "Kaslı++" geliştirme dalı, harcanmamış puan). Din/Takım/İdeoloji ağaçları çocuklukta gizli. Varsayılanlar open-decisions T35 🟡. Ek olarak geçici `FAST_TASKS=1` (task süreleri 10/20/30 sn) Doruk'un denemesi için eklendi, işi bitince kaldırılacak.
- 2026-10-20 — Doruk'un ikinci isteği: alt sekmelere Tasklar ve Eventler eklendi; "Yeni task" düğmesi kalktı (boş slota dokun), süren slota dokununca coinle hemen bitirme penceresi; yaşam şeridi Tasklar sekmesinde; günün eventi avantaj/dezavantaja ve boyuta göre mavi/kırmızı; grup taskına geri düğmesi; yenilemede "sunucuya erişemiyor" titremesi giderildi. Varsayılanlar open-decisions T36 🟡. Task çeşitliliği aynı dalda yapıldı (aşağıya bakın).
- 2026-10-20 — Doruk T36'yı onayladı (✅) ve task çeşitliliğini istedi: kolay task toplamı 60 (saf 60 · ★ 50+10 · karma 50+10 · karma ★ 40+10+10; orta ×2, zor ×3), karma task ana kategorisinin altında çıkar, çocuklukta da 1 saf + 2 karma; 54 yeni karma task (toplam 204), mevcut karma tasklar kimlik ana kategori olacak şekilde çevrildi. Varsayılanlar open-decisions T37 🟡.
- 2026-10-20 — Doruk'un 14 maddelik geri bildirimi 3 PR'a bölündü: A (oyun başı ağaç önizlemesi, "400 puan" düğmesi, zorunlu seçimli event ve sekme kilidi, saniyeli task süresi, puan şeridi; T38 ✅), B (Görevler sekmesi, coin üstte, 4. slot satın alma, görev pop-up'ı), C (Arkadaşlar ve Mesajlar sekmeleri, ana sayfa sadeleşmesi).
- 2026-10-20 — PR A (#55) birleşti. PR B: Görevler sekmesi (günlük/haftalık/sezonluk alt sekmeleri, ilerleme dolgusu, üstte coin), 4. slot satın alma kartı ve penceresi, "görev bitti" kartı; T39 🟡. Ekran görüntüleri `screenshots/8.3b`.
- 2026-10-20 — PR B (#56) birleşti. PR C: Arkadaşlar sekmesi (alt sekmeler, uyum satırda, arkadaş sayfası), Mesajlar sekmesi, rozetler ve istek kartı, ana sayfa sadeleşmesi; T40 🟡. Ekran görüntüleri `screenshots/8.3c`.
- 2026-10-20 — PR C (#57) birleşti. Doruk'un ikinci 11 maddelik isteği bölündü: D (task ilerleme çizgisi, Kasa, 5000 coin slot, takas vergisi hakkı, satın alma akışları; T41, T42), E (Takas sekmesi ve karşı teklif), F (task çeşitliliği, nadir ve efsanevi tasklar; önce birlikte taslak). Ekran görüntüleri `screenshots/8.3d`.
- 2026-10-20 — PR D (#58) birleşti. PR E: Takas sekmesi, ortada teklif penceresi (vergi açık yazılır), karşı teklif (`POST /trades/:id/counter`, durum COUNTERED), arkadaş sayfasından Takas sekmesine geçiş, dar ekran için kısa sekme etiketleri; T43 🟡. Ekran görüntüleri `screenshots/8.3e`.
- 2026-10-20 — PR E (#59) birleşti. PR F1: task seçimi çeşidi (1 saf + 1 karma + 1 karma ★), 23 yeni karma ★ task (227); T44 🟡. Nadir ve efsanevi tasklar (PR F2) Doruk'un cevaplarıyla sürüyor.
- 2026-10-20 — PR F1 (#60) birleşti. PR F2: nadir ve efsanevi tasklar (4. aday, mavi/altın parıltı, 45 task: her dönemde 10 nadir + 5 efsanevi, 2/4/8/12 saatlik, ödül/kayıp/şans tabloları); T45 🟡. Deneme ayarı `RARE_TASKS=demo`. Ekran görüntüleri `screenshots/8.3f`.
- 2026-10-20 — PR F2 (#61) birleşti. PR G: nadir ve efsanevi başarı şansı +15 puan, yetenekler bu taskları etkilemez, 4 özel günlük event (nadir/efsanevi çıkma +%50, şans +%10); T46 🟡.
- 2026-10-20 — PR G (#62) birleşti. PR H: seçim kartında bonus dökümü (kaynağa göre: yetenek ağacı, günlük event, dönem, meslek; şans, süre, kazanç, kayıp) ve akıcı ilerleme çizgisi; T47 🟡.
- 2026-10-20 — PR H (#63) birleşti. Doruk'un 12:07 cevaplarıyla üç PR: I = ana kategori kuralı, tüm şanslardan -10, yeni döküm yazımı (T48); J = ortak task ortalamaları; K = nadir/efsanevi kategorisi ve yeni task'lar. Resimler Doruk fotoları gönderince.
- 2026-10-20 — PR I (#64) birleşti. PR J: ortak task ortalamaları (şans, süre, kazanç, kayıp tüm katılımcıların yetenek ortalaması; uyum bonusu ve grup +%50 kalktı); T49 🟡.
- 2026-10-20 — PR J (#65) ve K0 (#66, her taskta çarpımlı kazanç, T50 ✅) birleşti. PR K: nadir/efsanevi tasklar kategoriye bağlı, yetenekler etkiler, 50 yeni task (95); T51 🟡.
- 2026-10-20 — PR K (#67) birleşti. PR L: Doruk'un 13:31 listesi (adlar, renkler, etiketler, süren işte kazanç/kayıp, kart ve sekme fotoğrafları); T52 🟡. Nadir/efsanevi zarının slot başına bir kez atılması (madde 11) PR M'de.
- 2026-10-20 — PR M: nadir/efsanevi zarı iş seçimi başına bir kez (`pick_rolls`); T53 🟡.
- 2026-10-20 — PR L (#68), M (#69), #70 (kart/sekme fotoğrafları, deneme süresine bonus; T54 ✅) ve #71 (grup işi kuralları sadeleşti; T55 ✅) birleşti; T52 ve T53 ✅.
- 2026-10-24/25 — #72 (yetenek puanları görevler ekranıyla senkron), #73 (alt çubuk sadeleşti; T56), #74 (5 yaşam dönemi, 459 yeni task; T57), #75 (dönem bonusları, kaynak kaynak döküm, yeni süre ve çarpanlar, ucuz yetenekler; T58), #76 (arayüz ve ses; T59) birleşti.
- 2026-10-28 — #77 (T2-T7 altyapı kararları) birleşti.
- 2026-10-29/30 — #78-#82: başlangıç puanı 1500 ve kaydırmalı dağıtım (T60), aksesuar sistemi (envanter, günlük mağaza, görevden düşme, 114 aksesuar, kopya/sat/birleştir; T61-T64), 3B profil karakteri sonra çöp adam (T65 yerine T66 geçti), aksesuar nadirliği task nadirliğine bağlı (T67), geliştirmede giriş ekranı `.env` ile dolu. T61-T64 ve T66 🟡 onay bekliyor.
- 2026-11-01 — #83 ve #84: görev dengesi (kolay %75, grup kazancı ×2, yetenek yüzdeleri, 76 yeni görev; T68), yetenek maliyetleri, rastgele sabit adaylar, kategori başına tek task (T69-T70), düşürülmüş nadir/efsanevi oranları ve 4 saatlik nadir/efsanevi Orta seçimde (T71-T72) birleşti.
- 2026-11-01 — Birleşmemiş kalan `security-hardening` dalı (secret taraması, Dependabot, CI izinleri, `.gitignore`, API güvenlik başlıkları) güncel main üzerine alındı. `background-assets` ve `tasks-tab-photo` dallarının içeriği zaten main'de.
- 2026-11-03 — T79: GAME_SPEED 4 → 8 (süreler 2 kat kısa); docs/task-values.md eklendi (tüm işlerin süre/kazanç/kayıp tablosu).
- 2026-11-03 — T80: GAME_SPEED 8 → 4, yetenek maliyetleri 4 kat (S1 1000 … S4 14000); task-values.md yeniden üretildi.
- 2026-11-03 — T81: GAME_SPEED 4 → 16 (süreler 4 kat daha kısa); task-values.md yeniden üretildi.
- 2026-11-03 — T82: oyun süresi 1 hafta (sezon = pazartesi–pazartesi, anahtar pazartesinin tarihi); dönemler 7 güne ölçeklendi (1 / 2 / 3–4 / 5–6 / 7), günde +12 yaş, meslek 3. günde; haftalık snapshot kalktı.
- 2026-11-04 — T83: yetenek maliyetleri dörtte birine indi (S1 250 … S4 3500; ++ 400 … 4500), `SKILL_COST_MULTIPLIER` kaldırıldı.
- 2026-11-04 — T84: `main`'e her birleşmede otomatik canlıya alma (GitHub Actions `deploy.yml`, SSH); repo gizlileri gerekir.
- 2026-11-04 — T85: tek ekranlı uygulama: alt sekmeler kalktı; ana ekranda yalnız işler, sol üstte profil, ortada gazete (olaylar ve görevler), sağ üstte mesajlar (Sohbetler / Arkadaşlar / Takaslar); grup sohbeti kaldırıldı; pop-up'lar ilgili sayfayı açar; sekme resimleri silindi; e2e testleri yeni düzene uyarlandı.
