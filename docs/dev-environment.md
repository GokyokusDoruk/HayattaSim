# HayattaSim — Geliştirme Ortamı Raporu

Kontrol tarihi: 2026-10-17. Kontroller Doruk'un Windows bilgisayarında **yalnızca okuma** amaçlı komutlarla yapıldı; hiçbir şey kurulmadı veya değiştirilmedi.

## Makine

| Özellik | Değer |
|---|---|
| İşletim sistemi | Windows 11 Pro (10.0.26200) |
| RAM | ~31 GB |
| Sanallaştırma (BIOS) | Açık |
| WSL | 3.0.3, `docker-desktop` dağıtımı çalışıyor (WSL 2) |
| PowerShell yürütme ilkesi | `Restricted` (aşağıda not var) |

## 1. Windows'ta web'de çalıştırma (`pnpm dev:web`)

| Araç | Durum | Bulunan sürüm | Not |
|---|---|---|---|
| Node.js | **Kurulu** | v26.11.1 | Çalışmalı. Expo ile sorun çıkarsa Node 24 LTS'e geçilebilir (bkz. open-decisions). |
| npm | **Kurulu** | 11.20.0 | PowerShell'de `npm` boş döndü; nedeni yürütme ilkesi (cmd içinde çalışıyor). |
| pnpm | **Eksik** | — | Zorunlu. Node 25+ ile Corepack artık gelmiyor, bu yüzden npm ile kurulmalı. |
| Corepack | Eksik | — | Gerekli değil (pnpm doğrudan kurulacak). |
| Git | **Kurulu** | 2.56.0 | |
| Docker Desktop + Compose | **Kurulu, çalışıyor** | Docker 29.8.0, Compose v5.5.1, Linux motoru | PostgreSQL ve Redis bununla çalışacak. |
| VS Code | Kurulu | 1.141.0 | İsteğe bağlı ama hazır. |
| Tarayıcı (Chrome/Edge) | Kurulu varsayıldı | — | Edge Windows 11 ile gelir. |
| `psql` / `redis-cli` | Yok | — | **İsteğe bağlı.** Docker konteyneri içinden kullanılabilir (`docker compose exec db psql`). |
| Python | Kurulu | 3.13.15 | Gerekli değil; bazı native npm paketleri için faydalı olabilir. |

**Önerilen tek seferlik adımlar (senin onayınla, sen çalıştırırsın):**

```powershell
# 1) PowerShell'de npm/pnpm betiklerinin çalışabilmesi için (yalnızca kendi kullanıcın için):
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned

# 2) pnpm kurulumu:
npm install -g pnpm
pnpm --version
```

> Yürütme ilkesini değiştirmek istemezsen tüm komutları `cmd` içinde veya VS Code'da terminal profili olarak "Command Prompt" seçerek çalıştırabilirsin.

### Şifre sıfırlama e-postası (geliştirme)

`.env` içinde `SMTP_URL` boşsa e-posta gönderilmez; "Şifremi unuttum" deyince API'nin terminal
çıktısında "E-posta (gönderilmedi, SMTP_URL yok)" satırı ve bağlantı görünür. Bağlantıyı tarayıcıda
aç. Gerçek e-posta için bir SMTP hesabının adresini `SMTP_URL` olarak yaz (ör.
`smtps://kullanici:sifre@smtp.ornek.com:465`).

### Hızlı tasklar (geçici deneme)

`.env` içine `FAST_TASKS=1` yazıp `pnpm dev:web`'i yeniden başlatınca task süreleri kolay 10, orta 20,
zor 30 saniye olur (grup taskları dahil). Yalnızca yeni başlatılan tasklar etkilenir. Kaldırmak için
satırı sil ve yeniden başlat. Production'da bu ayar açılamaz.

### Nadir ve efsanevi tasklar (deneme)

`.env` içine `RARE_TASKS=demo` yazıp `pnpm dev:web`'i yeniden başlatınca task seçiminde 4. kart her
zaman çıkar (%70 nadir, %30 efsanevi). Varsayılan (`normal`) nadir %10, efsanevi %2 çıkar; `off` hiç
çıkarmaz (testler bunu kullanır). Production'da `demo` ve `off` açılamaz. Yeni task listesi için
`pnpm db:migrate:deploy` ve `pnpm db:seed` çalıştır.

### Web smoke testleri (`pnpm test:e2e`)

Oyunun ana yollarını gerçek tarayıcıda baştan sona dener (kayıt, giriş, task, arkadaşlık ve mesaj,
sıralama ve görevler, şifremi unuttum, hesap silme). Önce bir kez:

```
pnpm services:up
pnpm db:migrate:deploy
pnpm db:seed
pnpm --filter @hayattasim/e2e exec playwright install chromium
```

Sonra her seferinde `pnpm build` ve `pnpm test:e2e`. API ve web sunucusu kendiliğinden açılır;
`pnpm dev:web` açıksa onlar kullanılır. Test kendi oyuncularını açar, var olan hesaplara dokunmaz.
Hata olursa `apps/e2e/playwright-report` klasöründe ekran görüntüsü ve iz kaydı kalır. CI her
PR'da bu testleri de çalıştırır.

## 2. iPhone'da deneme (Windows'tan, Mac olmadan)

| Gereksinim | Durum | Not |
|---|---|---|
| iPhone + App Store'dan **Expo Go** | Kontrol edilemedi | Erken aşamada en hızlı yol. Telefon ve PC aynı Wi-Fi'da olmalı (ya da `--tunnel`). |
| Windows Güvenlik Duvarı izni | Kontrol edilemedi | Metro (8081) ve API portu için ilk çalıştırmada izin istenecek. |
| Expo hesabı (ücretsiz) | Bilinmiyor | `--tunnel` ve EAS için gerekir. |
| API'ye telefondan erişim | — | Telefon `localhost`'u göremez; `.env`'de PC'nin LAN IP'si kullanılacak (README'de anlatılacak). |

**Sınır:** Expo Go yalnızca Expo SDK'nin içindeki native modüllerle çalışır. Projeye Expo Go dışı bir native modül eklenirse "development build" gerekir; bunun iOS'a kurulumu için Apple Developer hesabı ve EAS Build lazım (aşağıda).

## 3. iOS derlemesi (TestFlight / App Store)

| Yol | Gerekenler |
|---|---|
| **EAS Build (bulutta, önerilen)** | Expo hesabı, `eas-cli` (`npm i -g eas-cli`, şu an **eksik**), **Apple Developer Program üyeliği (yıllık 99 USD)**. Mac gerekmez; sertifika ve provisioning'i EAS yönetir. Ücretsiz EAS planında aylık sınırlı derleme ve kuyruk beklemesi vardır. |
| **Yerel derleme** | **macOS + Xcode zorunlu.** Windows'ta yerel iOS derlemesi yapılamaz. |
| **Cihaza development build kurma** | Apple Developer üyeliği + cihazın UDID ile kaydı (`eas device:create`). Ücretsiz Apple ID ile EAS üzerinden kurulum desteklenmez. |
| **TestFlight / App Store yükleme** | Apple Developer üyeliği, App Store Connect kaydı, `eas submit`. Mac gerekmez. |

App Store incelemesinde bu proje için kritik olacaklar: hesap silme özelliği, kullanıcı içeriği için engelleme + şikâyet (planda var), gizlilik politikası URL'si ve sanal para (coin) gerçek parayla satılmadığı için IAP gerekmemesi.

## 4. Kendi kontrolün için komutlar

```powershell
node --version; cmd /c "npm --version"; pnpm --version; git --version
docker --version; docker compose version; docker info --format '{{.ServerVersion}}'
wsl -l -v
Get-ExecutionPolicy
eas --version   # yalnızca iOS derlemesi aşamasında gerekli
```

## Özet

- **Kurulu:** Node.js, npm, Git, Docker Desktop (+Compose, WSL 2), VS Code, Python.
- **Eksik (zorunlu):** pnpm. PowerShell yürütme ilkesi de pnpm'in PowerShell'de çalışması için gevşetilmeli (veya cmd kullanılmalı).
- **Eksik (sonraki aşamalar):** `eas-cli`, Expo hesabı, iPhone'da Expo Go, Apple Developer üyeliği (yalnızca iOS derlemesi ve TestFlight için).
- **İsteğe bağlı:** `psql`, `redis-cli`, Node 24 LTS.
