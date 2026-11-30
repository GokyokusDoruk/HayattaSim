# HayattaSim — Canlıya alma (dorukplays.com)

## Düzen

| Adres | Ne | Nereden |
| --- | --- | --- |
| `https://hayattasim.dorukplays.com` | Oyun (Expo web, nginx) | Cloudflare Tunnel → `web` |
| `https://hayattasim-api.dorukplays.com` | API + Socket.IO | Cloudflare Tunnel → `api:3000` |

`docker/compose.prod.yml`: `db` (PostgreSQL 17), `redis`, `api` (başlarken `prisma migrate deploy` ve katalog seed), `worker`, `web` (nginx), `cloudflared`. Veritabanı ve Redis yalnız iç ağdadır; sunucuda açık port yoktur, TLS Cloudflare'dedir. Aynı düzen Warlock080'de kullanılan Cloudflare Tunnel düzenidir.

İlk etapta yığın Doruk'un bilgisayarında çalışır (kapalıyken oyun kapalıdır). Kalıcı çözüm: küçük bir VPS (2 vCPU / 2 GB yeter); aynı dosyalar ve aynı komutla taşınır (`db-data` yedeğiyle).

## Kurulum

1. Gizli değerleri üret (repoya girmez, ekrana yazılmaz): `node docker/prod-secrets.mjs` → `docker/.env.prod` (`POSTGRES_PASSWORD`, `JWT_SECRET`).
2. Cloudflare Tunnel (Zero Trust → Networks → Tunnels → "hayattasim", Cloudflared). Zero Trust Free planı bu hesapta henüz açılmadı (hesap sahibi plan seçer). Tunnel token'ını `docker/.env.prod` içindeki `TUNNEL_TOKEN` alanına yaz. "Published application" yolları:
   - `hayattasim.dorukplays.com` → `http://web:80`
   - `hayattasim-api.dorukplays.com` → `http://api:3000`
   (Tunnel yayınlanan her adres için DNS CNAME kaydını kendisi ekler.)
3. E-posta: `SMTP_URL=smtps://kullanici:sifre@sunucu:465` yaz. Henüz SMTP yoksa `MAIL_OFF=1` kalır: şifre sıfırlama e-postası gitmez ve günlüğe yazılmaz.
4. Başlat: `docker compose -f docker/compose.prod.yml --env-file docker/.env.prod up -d --build`
5. Kontrol: `https://hayattasim-api.dorukplays.com/health` → `{"status":"ok",...}`; `https://hayattasim.dorukplays.com` → açılış animasyonu ve giriş.
6. Ana siteyi aç: `dorukplays` reposunda HayattaSim kutusu `<a class="game" href="https://hayattasim.dorukplays.com">` olur (Cloudflare Pages `master`'dan yayınlar). Oyun yayında olunca birleştir.

## Cloudflare'de önerilen ek ayarlar

- SSL/TLS: Full (strict), Always Use HTTPS.
- WAF → Rate limiting: `hayattasim-api.dorukplays.com/auth/*` için IP başına dakikada ~20 istek (misafir ve kayıt kötüye kullanımına karşı).

## Güvenlik ve bayraklar

- Production'da `JWT_SECRET` (≥32 karakter, geliştirme anahtarı olamaz), `APP_URL` ve (`SMTP_URL` ya da `MAIL_OFF=1`) zorunludur; eksikse API açılmaz.
- `FAST_TASKS` yoktur; `RARE_TASKS=demo/off` production'da reddedilir. Demo hesap/veri yoktur.
- `docker/.env.prod` `.gitignore` kapsamındadır (`.env.*`); asla commit etme.

## Güncelleme ve yedek

- Kod değişince: `git pull` + 4. adımdaki komut (göçler başlarken otomatik uygulanır).
- Yedek: `docker compose -f docker/compose.prod.yml --env-file docker/.env.prod exec db pg_dump -U hayattasim hayattasim > yedek.sql`
- Hız ayarı: `packages/shared/src/game-config.ts` içindeki `GAME_SPEED` (yalnız süre, T73/T77); ödül/maliyet bölücüsü `VALUE_DIVISOR`.
- **Otomatik dağıtım (T84):** `main`'e her birleşmede `.github/workflows/deploy.yml` çalışır: `git archive HEAD` ile temiz kopyayı yeni klasöre açar, `docker/.env.prod`'u taşıyıp klasörleri yer değiştirir (`~/hayattasim-old` bir önceki sürümün yedeğidir; kopyanın üstüne açmak main'de silinen dosyaları canlıda bırakır ve Expo onları yine rota yapar), `docker compose ... up -d --build` çalıştırır, sonra `/health` kontrol eder. Repo gizlileri (Settings → Secrets and variables → Actions): `DEPLOY_SSH_KEY` (sunucuya girebilen özel anahtarın tamamı), `DEPLOY_HOST` (sunucu IP'si), `DEPLOY_USER` (`ubuntu`). Gizliler yoksa iş hata verir (eskiden sessizce atlanıyordu). Elle tetiklemek için Actions → Deploy → Run workflow.
