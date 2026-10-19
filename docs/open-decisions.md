# HayattaSim — Açık Kararlar

Her madde için önerilen **varsayılan** yazılıdır. Sen aksini söylemedikçe geliştirme bu varsayılanlarla ilerler; tüm sayılar `game-config.ts` içinde tek yerden değiştirilebilir olacak. Durum: 🟡 açık · ✅ karar verildi.

## Altyapı ve süreç

| # | Konu | Varsayılan öneri | Durum |
|---|---|---|---|
| T1 | Kod nerede tutulacak? | Doruk'un GitHub hesabında `hayattasim` reposu; PR ile ilerlenecek (Doruk onayladı). | ✅ |
| T2 | `pnpm dev:web` ne başlatsın? | Docker servislerini kontrol eder + API + worker + Expo web'i birlikte başlatır (tek komutla oynanabilir uygulama). | 🟡 |
| T3 | Node sürümü | Mevcut Node 26 ile başla; Expo/NestJS uyumsuzluğu görülürse Node 24 LTS'e geç ve `.nvmrc`/`engines` ile sabitle. | 🟡 |
| T4 | ORM | Prisma (promptta adı geçen, migration aracı olgun). | 🟡 |
| T5 | Kimlik doğrulama | E-posta + şifre (argon2id), kısa ömürlü erişim JWT'si + yenileme belirteci. E-posta doğrulama ve şifre sıfırlama MVP sonrası (geliştirmede e-posta konsola yazılır). Doruk onayladı (2026-10-18): şifre en az 8 karakter (en fazla 128), erişim belirteci 15 dk, oturum 30 gün kullanılmazsa kapanır (her açılışta süre baştan başlar), bir hesapla birden çok cihazda oturum açılabilir. Sayılar `packages/shared/src/auth.ts` içinde. | ✅ |
| T6 | Barındırma (production) | MVP yerelde biter; yayın ortamı (ör. Railway/Fly.io/Render + Expo web statik) ayrı bir görevde seçilir. | 🟡 |
| T7 | Apple Developer üyeliği | iOS derleme görevine gelene kadar gerekmez; o aşamada senin kararın. | 🟡 |
| T8 | Karakter adı ve avatar | Görev 2.4 varsayılanları: ad 3–20 karakter; yalnızca harf (Türkçe harfler dahil), rakam ve kelimeler arasında tek boşluk (ör. "Işık 34" olur, "Ada_34" ve "Ada!" olmaz); büyük/küçük harf yazıldığı gibi görünür. 8 hazır avatar (tilki, panda, aslan, kurbağa, ahtapot, baykuş, kaplumbağa, arı), çizimler gelene kadar emoji. Küfür/yasaklı ad listesi yok (şikâyet sistemiyle 6.2'de bakılır). Sayılar `packages/shared/src/character.ts` içinde. | 🟡 |
| T9 | İçerik kataloğu kuralları (görev 3.1) | Görev 3.1 varsayılanları: (a) Hedef sayıya ulaşmamış katalog yalnızca uyarı verir, katalog tamamlandığı görevde zorunlu olur. Doruk: seçimli eventler 3.3'te 100'e tamamlanacak (şu an 3) ve daha önce çıkmış event yine rastgele çıkabilir. (b) Biten task havuzdan silinmez, tekrar aday çıkabilir (Doruk). Katalogdan silinen öğe de veritabanından silinmez, "kullanımdan kaldırıldı" işaretlenir ve bir daha aday olarak çıkmaz; geri eklenirse yeniden açılır. (c) Ödül sayıları katalogda yazılmaz, kalıptan hesaplanır: Orta C taskı (Fiziksel + Din) → +40 Fiziksel, +40 Din; ★ varsa +20 mutluluk. (d) Ortak event etkisi boyut sınırını aşamaz: küçük eventte şans en fazla ±%5, kazanç/kayıp/süre ±%10. (e) Grup adları metinlerde `{religion}`, `{team}`, `{ideology}` ile yazılır; bir task yalnızca kendi kategorisinin grubunu anabilir. | ✅ |
| T10 | Task kataloğu (görev 3.2) | Görev 3.2 kararları (Doruk onayladı, 2026-10-18): (a) Dağılım: çocukluk 36 (3 kategori × 3 zorluk × 4), yetişkinlik/yaşlılık saf 54 (6 kategori × 3 zorluk × 3), karma 60 (9 kombinasyon × 6, artı 6 kombinasyonda bir orta task daha). (b) Çocukluk sonrası tüm tasklar yaşlılıkta da çıkar; yalnızca yaşlılığa özel task yok. (c) Çocuklukta da ★ var (Doruk): her kategori/zorlukta 1, toplam 9. (d) ★ 150 taskın 43'ünde (çocukluk 9, çocukluk sonrası 34). (e) Her seçimde aday çıkabilmesi zorunlu: çocuklukta her kategori/zorlukta en az 3 saf task; sonra en az 1 saf + 2 karma. Ör. Takım + Kolay seçen yetişkin: 3 saf adaydan 1'i, 6 karma adaydan 2'si. (f) Grup adı değiştiği için metinde ada ek bitişmez ("{team}'a" değil "{team} için"); İngilizcede adın önüne "a/an" gelmez. | ✅ |
| T11 | Event katalogları (görev 3.3) | Görev 3.3 varsayılanları: (a) Seçimli event dağılımı: çocukluk 30, yetişkinlik 25 (herkese açık) + 15 meslek eventi (Beyaz Yaka, Sanatçı, İşçi 5'er), yaşlılık 30. (b) Meslek eventleri yalnızca yetişkinlikte çıkar; yaşlılıkta herkese açık 30 event var. (c) Riskli seçenekte başarısızlıkta mutluluk dahil tüm ödüllerin yarısı kaybedilir (Doruk): ör. "Ağaca tırman" başarıda +120 Fiziksel ve +20 Mutluluk, başarısızlıkta −60 Fiziksel ve −10 Mutluluk. (d) Her dönemde herkese açık en az bir seçimli event olması zorunlu, böylece meslek seçmemiş oyuncuya da event çıkar. (e) Ortak eventlerde taslaktaki "aynı event bir sezonda iki kez çıkmaz" kuralı korunur; seçimli eventler ise tekrar edebilir (Doruk). (f) Din, takım ve ideoloji için ⭐ işaretli 9 grup kullanılır. | ✅ |
| T12 | Grup task kataloğu (görev 3.4) | Görev 3.4 kararları (Doruk onayladı, 2026-10-18): (a) Dağılım: çocukluk 6 (Fiziksel, Zihinsel, Finansal; her zorlukta 2), yetişkinlik ve yaşlılık 18. (b) Çocukluk sonrası her kategoride 3 grup taskı: kolay ve zor tek kategorili, orta karma (ör. "Tribün koreografisi hazırlamak" Orta: +40 Fiziksel, +40 Takım). (c) Çocukluk sonrası grup taskları hem yetişkinlikte hem yaşlılıkta açık. (d) 24 taskın 11'inde ★ mutluluk var. (e) Grup taskı adlarında din, takım ve ideoloji adı geçmez, çünkü gruptaki arkadaşlar farklı gruplara mensup olabilir: "{team} deplasmanına gitmek" yerine "Birlikte deplasman maçına gitmek". (f) Davet eden oyuncu her dönemde her zorlukta en az bir grup taskı bulabilmeli; doğrulayıcı bunu zorunlu kılar. | ✅ |
| T13 | Puanlar ve beceriler (görev 3.5) | Doruk onayladı (a ve b değişti): (a) Başlangıçtaki 2000 puanı oyuncu Fiziksel / Zihinsel / Finansal arasında dilediği gibi böler (ör. 1200 / 800 / 0); toplam tam 2000 olmalı. (b) Dağıtım karakter oluşturulduktan hemen sonra bir kez yapılır; ardından oyuncu becerileri inceleyip isterse açar ve "Oyuna başla" ile ana ekrana geçer. (c) Geliştirme, açılmış her seviyede istenen zaman yapılabilir; sıra şartı yok. Ama bir dalın S2'si için o dalın S1'i açık olmalı (seviyeler sırayla açılır). (d) Kimlik yatırımında en az 1 puan, üst sınır cepteki puan; aynı gruba defalarca yatırılabilir. (e) Geliştirilmiş becerinin adı şimdilik "Kaslı+" gibi gösterilir. (f) Beceri adlarının İngilizcesi: ör. Kaslı = Muscular, Taş Gibi = Rock Solid, Amigo = Cheerleader. | ✅ |
| T14 | Zorunlu meslek (görev 3.6) | Doruk onayladı: (a) Meslek 11. günden (yetişkinlik) önce seçilemez. (b) 11. gün ve sonrasında meslek seçmemiş oyuncu girişte meslek ekranını görür ve meslek seçene kadar hiçbir şey yapamaz: ana ekran ve beceriler kapalı, sunucu da task başlatmayı reddeder (Doruk). (c) Uygulama açıkken gece yarısı 11. güne geçilirse ekran bir sonraki açılışta ya da yenilemede gelir; bu arada sunucu task başlatmayı yine reddeder. (d) Seçilen meslek üst şeritte görünür (ör. "İşçi"). (e) "Bu mesleği seç"ten sonra onay sorulur: "İşçi mesleğini seçiyorsun. Sezon sonuna kadar değiştiremezsin. Emin misin?" → "Evet, seç" / "Vazgeç" (Doruk). | ✅ |
| T15 | Task adayları ve başlatma (görev 4.2) | Görev 4.2 varsayılanları: (a) Aynı kategori + zorluk için sunulan 3 aday, oyuncu bunlardan birini başlatana kadar değişmez; sayfayı yenileyerek yeni aday çekilemez (ör. Fiziksel + Kolay seçip beğenmeyen oyuncu aynı 3 adayı görür; Zihinsel + Kolay ayrı bir seçimdir). Oyuncu yeni döneme geçince (ör. 11. gün) adaylar yenilenir. (b) Kartta görülen süre, şans, kazanç ve kayıp task başlatıldığı anda kilitlenir; sonradan açılan beceri çalışan taskı değiştirmez. (c) Mensubiyeti olmayan oyuncunun task başlığında genel ad yazar: "Dinin ritüelini yapmak", "Takımın maçını izlemek", "İdeolojin için afiş tasarlamak". (d) Sezona yetişmeyen aday da gösterilir, kartında "sezon bitimine yetişmez" yazar ve başlatılamaz. (e) Başlangıç puanı dağıtılmadan task açılmaz. (f) Kimlik yatırımı karma taskların başarı şansını artırmaz; game-rules §8 OD-21'e göre düzeltildi (Doruk ✅). | 🟡 |
| T16 | Task bitişi (görev 4.3) | Doruk onayladı (b, c, d değişti): (a) Kayıp eldeki puandan fazlaysa eldeki kadar düşülür, puan eksiye inmez (ör. kayıp 20 Fiziksel, elde 15 → 15 düşülür, 0 kalır). (b) Tasklardan, ortak ve seçimli eventlerden gelen mutluluk tek bir "cash mutluluk puanı"dır (Mutluluk Sayısı), kaynağa göre ayrı hesaplanmaz; oyun sonunda diğer puanlar çarpanlarıyla buna eklenir. (c) Task sunucu hatası yüzünden başarısız olmamalı: bitiş işi kuyruğa giremese de task başlar, worker her dakika bitiş anı geçmiş taskları bitirir. (d) Task bitince sonuç kaydedilir, slotta kalır (başarılıysa yeşil, yanında kazanç ve kayıplar); puanlar oyuncu **Topla**'ya basınca eklenir ya da düşülür, task o zamana kadar slotu tutar. | ✅ |
| T17 | Task ekranları (görev 4.4) | Doruk PR #30'u birleştirip devam dedi (itiraz yok): (a) Başarısız task slotta kırmızı görünür (başarılı yeşil). (b) Süre dolduğu an sonuç birkaç saniye "Sonuç hesaplanıyor…" yazar, sonra renk ve puanlar gelir. (c) 3 slot doluyken "Yeni task" düğmesi yerine "Slotların dolu" yazar; toplanmamış biten task da slot tutar. (d) Task başlatınca ana ekrana dönülür. (e) Çocuklukta kategori seçiminde yalnızca Fiziksel, Zihinsel, Finansal görünür. (f) Aday kartlarında kayıplar eksi ve kırmızı, kazançlar artı ve yeşil yazar (ör. +40 Fiziksel, −20 Fiziksel). | ✅ |
| T18 | Anlık bildirimler (görev 4.5) | Görev 4.5 varsayılanları: (a) Task bitince ekranın üstünde 6 saniyelik bir kart çıkar: başarılıysa yeşil "“Top yuvarlamak” başarıyla bitti!", başarısızsa kırmızı; dokununca kapanır. Slot aynı anda kendiliğinden yeşile/kırmızıya döner. (b) Bildirim yalnızca uygulama açıkken gelir; uygulama kapalıyken biten task, açılınca slotta görünür (telefon bildirimi iOS aşamasında). (c) Aynı hesap iki cihazda açıksa ikisine de gelir. | 🟡 |

## Oyun kuralları

| # | Konu | Varsayılan öneri | Durum |
|---|---|---|---|
| OD-1 | Yaş ve dönem | Karakter 0 yaşında başlar, her gün +3 yaş. Gün 1–10 Çocukluk (0–29), 11–20 Yetişkinlik (30–59), 21+ Yaşlılık (60–90+). Meslek yetişkinliğe geçerken seçilir (Doruk). | ✅ |
| OD-2 | Geç katılan oyuncu | Kısıtlama yok; geç giren dezavantajlı olur (Doruk). | ✅ |
| OD-3 | Ad benzersizliği | NFKC + Türkçe küçük harf; "Işık" = "ışık" (Doruk). | ✅ |
| OD-4 | **Mutluluk formülü** (profil puanı) | Doruk tanımladı: Mutluluk Sayısı (event + seçimli event + task) + meslek katsayılı Fiziksel/Zihinsel/Finansal + sezon sonundaki Din/İdeoloji/Takım puanı. Ayrıntı game-rules §12. Kalan varsayım: 1 puan = 1 mutluluk; sezon ortasındaki haftalık snapshot'larda kimlik puanının o anki değeri kullanılır. | ✅ |
| OD-5 | Puan türleri | Özellik puanları: kazanılır, beceride harcanır, takas edilir; elde kalan sezon sonunda mutluluğa döner. Başlangıç 2000 puanı oyuncu Fiziksel / Zihinsel / Finansal arasında dilediği gibi böler, sonra isterse beceri açar (Doruk, T13). Ayrıntı game-rules §3. | ✅ |
| OD-6 | Mensubiyet eşitliği | Puana ilk ulaşılan grup; din, takım, ideoloji için aynı (Doruk). | ✅ |
| OD-7 | Beceri etkileri | Doruk tek tek tanımladı (game-rules §6). | ✅ |
| OD-8 | Meslek kapsamı | Yetişkinliğe girerken seçilir, sezon boyunca değişmez; grup tasklarında geçerli değil, seçimli eventlerde geçerli (Doruk). | ✅ |
| OD-9 | Bonusların birleşimi | Dönem + meslek toplanır; beceri bonusları toplanıp bununla çarpılır; kayıp azaltmaları çarpılır (Doruk). | ✅ |
| OD-10 | Task kaybı | Kayıp = ödülün yarısı (Doruk). | ✅ |
| OD-10a | Task mutluluğu | Yalnızca bazı tasklar mutluluk verir; başarısızlıkta mutluluk düşer (Doruk). | ✅ |
| OD-11 | Task slotu | 3 slot; coin ile 4. ve 5. slot 1000'er coin, kalıcı (Doruk). | ✅ |
| OD-12 | Coin ekonomisi | Ortalama oyuncu ayda ~1000 coin; süre kısaltma 20 coin/saat; arkadaş yeri 500/1000 (Doruk). Görev ödülleri quests-draft.md'de. | ✅ |
| OD-13 | Ortak günlük event | Günlük değiştirici; boyut gücü belirler (Doruk). Katalog taslağı daily-events-draft.md. | ✅ |
| OD-14 | Sezon sonunda mesajlar | Korunur (Doruk). | ✅ |
| OD-15 | Uyum yüzdesi | Ortak mensubiyet sayısı (%33/%67/%100); grupta ikililerin ortalaması (Doruk). | ✅ |
| OD-16 | Takas kuralları | Karşılıklı, farklı türden puan; oyuncu başına günde 1 takas; her iki tarafa %25 vergi (10→7); kural takas sayfasında yazılı (Doruk). | ✅ |
| OD-17 | Grup adları | "Romantik Dram Tutkunları"; ad havuzu name-pool-draft.md'de, Doruk seçecek. | ✅ |
| OD-18 | Sıralama ödülleri | Coin yok, profilde rozet; sezon finali snapshot'ı arşiv (Doruk). | ✅ |
| OD-19 | Kişisel event'i kaçırmak | O gün kullanılmayan hak yanar (Doruk). | ✅ |
| OD-20 | Grup taskı kuralları | Davet, herkes 1 slot, tek zar, ortalama beceri bonusu + uyum, ödül kişiye özel bonuslarla (Doruk). | ✅ |
| OD-21 | Kimlik yatırımının etkisi | Yatırım başarı şansını etkilemez; yalnızca mensubiyet ve mutluluk (Doruk). | ✅ |
| OD-22 | Başlangıç kimlik puanı | Başlangıçta kimlik puanı verilmez (Doruk). | ✅ |
| OD-23 | Grup sıralaması | Gruba tüm oyuncuların yatırdığı toplam puana göre; yatırılan puan grubun sırasına göre ×1,2 / ×1 / ×0,8 mutluluk (Doruk). | ✅ |
| OD-24 | Karma task bonusları | Her bonus yalnızca kendi kategorisinin kısmına uygulanır (Doruk). | ✅ |
| OD-25 | Puan dengesi | Maliyetler 4 katı ve tüm sayılar ×10 (Doruk). Simülasyon: özenli Beyaz Yaka 2 dalı ~27. günde bitiriyor, günde 2 giren 1 dalı bitiremiyor. | ✅ |
| OD-26 | Üst sınırlar | Başarı en fazla %100; kayıp azaltmaları çarpılır, kayıp asla sıfır olmaz (Doruk). | ✅ |
| OD-27 | Beceri geliştirmeleri | +%5→+%10, %25→%40, %10→%15; maliyet 2000/6000/10000/12000 (Doruk onayladı). | ✅ |
| OD-28 | Cepte kalan kimlik puanı | Sezon sonunda ×1 ile mutluluğa eklenir (Doruk). | ✅ |
| OD-29 | Geç katılan oyuncu | OD-2 ile aynı: kısıtlama yok (Doruk). | ✅ |
| OD-30 | Meslek dengesi | İşçi simülasyonda ~%25 geride; test aşamasında yeniden bakılacak (Doruk). | ✅ |
| OD-31 | Mensubiyetin ek etkisi | Yok; mutluluk etkisi yeterli (Doruk). | ✅ |
| OD-32 | Task adayları | 1 saf + 2 karma (çocuklukta 3 saf); karma ödül iki alana bölünür (Doruk). | ✅ |
| OD-33 | Şikâyet, bildirim, avatar, ad | 3 şikâyette otomatik gizleme; yalnız uygulama içi bildirim; hazır avatarlar; ad sezon içinde sabit (Doruk). | ✅ |
| OD-34 | Sezon sonu ve meslek zorunluluğu | Sezon bitimine yetişmeyen task başlatılamaz; meslek seçilmeden task başlatılamaz (Doruk). | ✅ |
| OD-35 | Motorun küçük hesap kuralları (görev 2.5) | (a) Kazanç küsüratlıysa en yakın tama yuvarlanır, tam yarı yukarı: 20 × 1,55 × 1,5 = 46,5 → 47. (b) Süre dakikaya yukarı yuvarlanır: 8 sa × 0,9 × 0,9 = 388,8 dk → 6 sa 29 dk. (c) Karma taskta kategoriye özel hız taskın yarısına uygulanır: Din+Fiziksel 8 saatlik taskta Hızlı Rehabilitasyon (−%10) → −%5 → 7 sa 36 dk; "tüm tasklarda" hız tamamına uygulanır. (d) Mutluluk ödülü bonuslardan etkilenmez; başarısızlıkta yarısı (yukarı yuvarlanarak) düşer: +20 mutluluk → −10. (e) Kayıp ödülün yarısıdır, tek sayıda yukarı yuvarlanır (5 → 3). (Doruk onayladı). | ✅ |

## Uygunluk / App Store

| # | Konu | Varsayılan öneri | Durum |
|---|---|---|---|
| C1 | Hesap silme | Uygulama içinden (Doruk). | ✅ |
| C2 | Yaş sınırı | 13+ (Doruk). | ✅ |
| C3 | Gerçek din/takım benzerliği | Adlar kurgusal (Doruk). | ✅ |
