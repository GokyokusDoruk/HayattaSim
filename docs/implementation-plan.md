# HayattaSim — Uygulama Planı

Kural: her turda **tek görev**; görev sonunda test/kontrol, kısa rapor, bu belgenin güncellenmesi ve **onay beklenmesi**.
Durum: ✅ bitti · 🔄 sürüyor · ⏳ onay bekliyor · ⬜ başlanmadı

## Faz 0 — Hazırlık

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 0.1 | Ortam/araç raporu + `architecture`, `implementation-plan`, `game-rules`, `open-decisions` belgeleri | Belgeler okundu, onaylandı | ⏳ |
| 0.2 | (Senin tarafında) pnpm kurulumu, PowerShell yürütme ilkesi; repo kararı (T1) | `pnpm --version` | ⬜ |

## Faz 1 — İskelet

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 1.1 | Monorepo iskeleti: pnpm workspaces, Turborepo, TS/ESLint/Prettier, `packages/shared` | `pnpm install`, `pnpm lint`, `pnpm typecheck` | ⬜ |
| 1.2 | `docker-compose.yml` (Postgres + Redis), `.env.example`, README başlangıcı | `docker compose up -d`, sağlık kontrolleri yeşil | ⬜ |
| 1.3 | `apps/api` NestJS iskeleti + `/health` (DB + Redis) + `clock` servisi | `curl localhost:3000/health` | ⬜ |
| 1.4 | `apps/mobile` Expo + Expo Router iskeleti, duyarlı düzen, `pnpm dev:web` | Tarayıcıda `localhost:8081` açılıyor | ⬜ |
| 1.5 | i18n altyapısı (tr/en), dil değiştirici, cihazda kalıcı tercih | Dil anında değişiyor, yenilemede korunuyor | ⬜ |

## Faz 2 — Hesap, sezon, karakter

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 2.1 | Prisma şeması v1 (Account, Season, Character) + ilk migration | `pnpm db:migrate` | ⬜ |
| 2.2 | Kayıt / giriş / çıkış (API + ekranlar), dil tercihinin hesaba yazılması | Uçtan uca kayıt-giriş akışı | ⬜ |
| 2.3 | Sezon servisi: aktif sezonu bul/oluştur, İstanbul ay sınırları | Birim testleri (ay sınırı, saat dilimi) | ⬜ |
| 2.4 | Karakter oluşturma: ad benzersizliği (NFKC + Türkçe küçük harf), 50+50 puan dağıtımı | Testler: "Işık"/"ışık" çakışması, puan toplamı | ⬜ |
| 2.5 | `game-engine`: yaş, kişisel gün, dönem, bonuslar + üst bilgi şeridi | Sahte saatle birim testleri; şerit ekranda | ⬜ |

## Faz 3 — İçerik ve beceriler

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 3.1 | `packages/content`: katalog şemaları, doğrulayıcı, seed betiği (boş/örnek verilerle) | `pnpm content:validate`, `pnpm db:seed` iki kez | ⬜ |
| 3.2 | Task şablonları kataloğu (150) — dosyaya üretilir, sohbete yazılmaz | Doğrulayıcı: sayı, kategori/zorluk dağılımı, tr/en | ⬜ |
| 3.3 | Ortak event (100: 45/45/10) ve seçimli event (100) katalogları | Doğrulayıcı | ⬜ |
| 3.4 | Grup task kataloğu (24) | Doğrulayıcı | ⬜ |
| 3.5 | Puan cüzdanları + ledger, beceri ağaçları (API + ekran), kimlik dağıtımı, mensubiyet | Testler: maliyet, sıra, yetersiz puan | ⬜ |
| 3.6 | Meslek seçimi (yalnızca Gençlik döneminde) | Test: dönem dışı ret | ⬜ |

## Faz 4 — Task motoru ve worker

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 4.1 | BullMQ altyapısı, `worker` süreci, kurtarma taraması | Worker log'ları, yeniden başlatma testi | ⬜ |
| 4.2 | Task adayı üretme (3 rastgele) + başlatma + slot kontrolü | API testleri | ⬜ |
| 4.3 | Task bitişi: sunucu zarı, bonuslar, ödül/kayıp, **idempotency** | Aynı işi 2 kez çalıştır → tek ödül testi | ⬜ |
| 4.4 | Task ekranları: seçim, aday kartları, geri sayım, sonuç | Web'de uçtan uca task | ⬜ |
| 4.5 | Socket.IO gateway + uygulama içi bildirimler (task bitti) | Bildirim canlı geliyor | ⬜ |

## Faz 5 — Eventler

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 5.1 | Ortak günlük event işi (00:00 İstanbul, `unique(date)`) + ekran | Sahte saatle gün geçişi testi | ⬜ |
| 5.2 | Kişisel seçimli event (günde bir, yaş/meslek filtresi, %50→%100) | Testler + ekran | ⬜ |

## Faz 6 — Sosyal

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 6.1 | Arkadaşlık + uyum yüzdesi + engelleme | API testleri, ekran | ⬜ |
| 6.2 | Bire bir mesajlaşma (WS + kayıt) + şikâyet | İki tarayıcı penceresiyle canlı test | ⬜ |
| 6.3 | Grup mesajlaşma | Aynı | ⬜ |
| 6.4 | Puan takası (%25 yukarı yuvarlanan vergi, kilitli transaction) | Vergi ve eşzamanlılık testleri | ⬜ |
| 6.5 | Grup taskları (≤4 kişi) | Uçtan uca | ⬜ |

## Faz 7 — Görevler, coin, sıralama, sezon

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 7.1 | Coin ledger, günlük/haftalık görevler, slot satın alma, süre kısaltma | Testler | ⬜ |
| 7.2 | Mutluluk / profil puanı + canlı sıralama | Testler (formül OD-4'e bağlı) | ⬜ |
| 7.3 | Pazartesi 00:00 Leaderboard Snapshot + arşiv ekranı | Sahte saatle snapshot testi, tekrar çalıştırma güvenli | ⬜ |
| 7.4 | Sezon kapanışı/açılışı: sıfırlama + korunanlar | Uçtan uca sezon geçişi testi | ⬜ |

## Faz 8 — Cilalama ve iOS

| # | Görev | Doğrulama | Durum |
|---|---|---|---|
| 8.1 | Hesap silme, hız sınırlama, hata ekranları, erişilebilirlik turu | Kontrol listesi | ⬜ |
| 8.2 | Playwright web smoke testleri | `pnpm test:e2e` | ⬜ |
| 8.3 | iPhone'da Expo Go ile deneme (LAN IP ayarı) | Telefonda oynanıyor | ⬜ |
| 8.4 | EAS yapılandırması, development build / TestFlight (Apple hesabı gerekir) | TestFlight'ta kurulum | ⬜ |

## Değişiklik günlüğü

- 2026-10-17 — Görev 0.1 tamamlandı, onay bekleniyor.
