# HayattaSim — Açık Kararlar

Her madde için önerilen **varsayılan** yazılıdır. Sen aksini söylemedikçe geliştirme bu varsayılanlarla ilerler; tüm sayılar `game-config.ts` içinde tek yerden değiştirilebilir olacak. Durum: 🟡 açık · ✅ karar verildi.

## Altyapı ve süreç

| # | Konu | Varsayılan öneri | Durum |
|---|---|---|---|
| T1 | Kod nerede tutulacak? | Doruk'un GitHub hesabında `hayattasim` reposu; PR ile ilerlenecek (Doruk onayladı). | ✅ |
| T2 | `pnpm dev:web` ne başlatsın? | Docker servislerini kontrol eder + API + worker + Expo web'i birlikte başlatır (tek komutla oynanabilir uygulama). | 🟡 |
| T3 | Node sürümü | Mevcut Node 26 ile başla; Expo/NestJS uyumsuzluğu görülürse Node 24 LTS'e geç ve `.nvmrc`/`engines` ile sabitle. | 🟡 |
| T4 | ORM | Prisma (promptta adı geçen, migration aracı olgun). | 🟡 |
| T5 | Kimlik doğrulama | E-posta + şifre (argon2), kısa ömürlü erişim JWT'si + yenileme belirteci. E-posta doğrulama ve şifre sıfırlama MVP sonrası (geliştirmede e-posta konsola yazılır). | 🟡 |
| T6 | Barındırma (production) | MVP yerelde biter; yayın ortamı (ör. Railway/Fly.io/Render + Expo web statik) ayrı bir görevde seçilir. | 🟡 |
| T7 | Apple Developer üyeliği | iOS derleme görevine gelene kadar gerekmez; o aşamada senin kararın. | 🟡 |

## Oyun kuralları

| # | Konu | Varsayılan öneri | Durum |
|---|---|---|---|
| OD-1 | Yaş ve dönem | Karakter 0 yaşında başlar, her gün +3 yaş. Gün 1–10 Çocukluk (0–29), 11–20 Yetişkinlik (30–59), 21+ Yaşlılık (60–90+). Meslek yetişkinliğe geçerken seçilir (Doruk). | ✅ |
| OD-2 | Ay ortasında katılan oyuncu | Ek telafi yok; ama sezonun son 3 gününde oluşturulan karakter bir sonraki sezona "erken kayıt" olarak geçebilsin mi? Varsayılan: hayır, MVP'de basit tut. | 🟡 |
| OD-3 | Ad benzersizliği ve Türkçe harfler | Anahtar = NFKC + Türkçe kurallı küçük harf (`İ→i`, `I→ı`) + boşluk kırpma. Böylece "Işık" ve "ışık" aynı sayılır. 3–20 karakter, harf/rakam/boşluk/`_`. | 🟡 |
| OD-4 | **Mutluluk formülü** (profil puanı) | Doruk tanımladı: Mutluluk Sayısı (event + seçimli event + task) + meslek katsayılı Fiziksel/Zihinsel/Finansal + sezon sonundaki Din/İdeoloji/Takım puanı. Ayrıntı game-rules §12. Kalan varsayım: 1 puan = 1 mutluluk; sezon ortasındaki haftalık snapshot'larda kimlik puanının o anki değeri kullanılır. | ✅ |
| OD-5 | Puan türleri | Özellik puanları: kazanılır, beceride harcanır, takas edilir; elde kalan sezon sonunda mutluluğa döner. Başlangıç 50 özellik puanı önce beceri açar, artan özellik puanına döner (Doruk). Ayrıntı game-rules §3. | ✅ |
| OD-6 | Mensubiyet eşitliği | Eşitlikte puana ilk ulaşılan seçenek mensubiyet olur. | 🟡 |
| OD-7 | Beceri etkileri | Doruk tek tek tanımladı (game-rules §6). | ✅ |
| OD-8 | Meslek değişimi | Gençlik döneminde bir kez seçilir, sezon boyunca değişmez. Seçmeyen oyuncu Yaşlılığa meslek bonusu olmadan girer. | 🟡 |
| OD-9 | Bonusların birleşimi | **Toplanır** (Doruk): iki +%50 → ödül ×2. | ✅ |
| OD-10 | Task kaybı | Kayıp = ödülün yarısı (Doruk). | ✅ |
| OD-10a | Task mutluluğu | Yalnızca bazı tasklar mutluluk verir; başarısızlıkta mutluluk düşer (Doruk). | ✅ |
| OD-11 | Task slotu | 3 slot; coin ile 4. ve 5. slot, çok pahalı (ör. 1000 coin) (Doruk). **Açık:** kalıcı mı, sezonluk mu; 5. slot daha mı pahalı. | 🟡 |
| OD-12 | Coin ekonomisi | Günlük görev 10–20 coin, haftalık 100. Slot: 300 coin. Süre kısaltma: kalan her saat için 10 coin. | 🟡 |
| OD-13 | Ortak günlük event seçimi ve etkisi | Ağırlıklı rastgele: küçük %60, orta %35, büyük %5; aynı event sezon içinde tekrar etmez. Etki: o gün belirli kategorilere süre/olasılık/ödül değiştiricisi. | 🟡 |
| OD-14 | Sezon sonunda mesajlar | Mesaj geçmişi korunur (arkadaşlıklar korunduğu için). | 🟡 |
| OD-15 | Uyum yüzdesi | İki oyuncunun 9 kimlik seçeneği dağılımı ve 3 özellik dağılımı vektörleri arasındaki kosinüs benzerliği (%70 kimlik, %30 özellik). | 🟡 |
| OD-16 | Takas kuralları | Karşılıklı, farklı türden puan; oyuncu başına günde 1 takas; her iki tarafa %25 vergi (10→7); kural takas sayfasında yazılı (Doruk). | ✅ |
| OD-17 | "Romantik Döküm" çevirisi | Promptta "Romantik Döküm / Duygu Odaklılar" yazıyor; muhtemelen yazım hatası. Öneri: **Romantik Dram Tutkunları**. | 🟡 |
| OD-18 | Sezon sonu sıralaması | Pazartesi snapshot'larına ek olarak sezonun son anında "Sezon Finali" snapshot'ı alınır; sezon arşivi bu snapshot'tır. | 🟡 |
| OD-19 | Kişisel event'i kaçırmak | Kullanılmayan günlük hak birikmez. | 🟡 |
| OD-20 | Grup taskı kuralları | Kurucu başlatır, davet edilenler kabul eder, herkes 1 slot kullanır; başarı olasılığı üyelerin ortalamasından + üye başına %5; ödül herkese ayrı verilir. | 🟡 |
| OD-21 | Kimlik yatırımının etkisi | Yatırım başarı şansını etkilemez; yalnızca mensubiyet ve mutluluk (Doruk). | ✅ |
| OD-22 | Başlangıçtaki 2000 kimlik puanı | Kimlik S1'leri açmak ve gruplara yatırmak için kullanılır; artanı cepte kalır. | 🟡 |
| OD-23 | Grup sıralaması | Gruba tüm oyuncuların yatırdığı toplam puana göre; yatırılan puan grubun sırasına göre ×1,2 / ×1 / ×0,8 mutluluk (Doruk). | ✅ |
| OD-24 | Karma task bonusları | Her bonus yalnızca kendi kategorisinin kısmına uygulanır (Doruk). | ✅ |
| OD-25 | Puan dengesi | Maliyetler 4 katı ve tüm sayılar ×10 (Doruk). Simülasyon: özenli Beyaz Yaka 2 dalı ~27. günde bitiriyor, günde 2 giren 1 dalı bitiremiyor. | ✅ |
| OD-26 | Üst sınırlar | Başarı en fazla %100; kayıp azaltmaları çarpılır, kayıp asla sıfır olmaz (Doruk). | ✅ |
| OD-27 | Beceri geliştirmeleri | +%5→+%10, %25→%40, %10→%15; maliyet 2000/6000/10000/12000 (Doruk onayladı). | ✅ |
| OD-28 | Sezon sonunda cepte kalan kimlik puanı | Mutluluğa ×1 ile eklenir (özellik puanlarıyla aynı mantık). | 🟡 |
| OD-29 | Geç katılan oyuncu | 20. günden sonra katılan yetişkinliğe hiç ulaşmaz ve meslek seçemez. Öneri: sezonun son 7 gününde yeni karakter açılamaz, oyuncu bir sonraki sezonu bekler. | 🟡 |

## Uygunluk / App Store

| # | Konu | Varsayılan öneri | Durum |
|---|---|---|---|
| C1 | Hesap silme | Uygulama içinden hesap silme (App Store zorunluluğu). | 🟡 |
| C2 | Yaş sınırı | 13+ (mesajlaşma var). Kayıtta yaş beyanı onay kutusu. | 🟡 |
| C3 | Gerçek din/takım benzerliği | Adlar kurgusal kalır; içerik kataloğunda gerçek dinlere/takımlara atıf yapılmaz. | 🟡 |
