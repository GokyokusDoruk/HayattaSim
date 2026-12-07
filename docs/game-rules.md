# HayattaSim — Oyun Kuralları

> **Puan ölçeği (Doruk, 2026-10-18):** tüm puanlar 10 ile çarpılmış ölçektedir, bu sayede bonuslar hiç küsürat üretmez. Tek istisna kayıp azaltmalarının çarpımıdır; orada kayıp **yukarı** yuvarlanır.

Bu belge kullanıcı tarafından verilen kuralların uygulanabilir hâlidir. **[OD-x]** işaretli yerler henüz netleşmemiş kurallardır; uygulamada `open-decisions.md`'deki varsayılan değer kullanılır ve tüm sayısal değerler `packages/shared/src/game-config.ts` içinde tek yerde tutulur.

> **Oyun hızı (T73, T77, T79, T80, T81, 2026-11-30):** task süreleri 24 kat kısadır (`GAME_SPEED = 24`; önce 4, T79'da 8, T80'de tekrar 4, T81'de 16, 2026-11-30'da 24): bu belgedeki 2/4/8 saatlik süreler oyunda 5 dk / 10 dk / 20 dk sürer (nadir/efsanevi 1 sa → 3 dk, 12 sa → 30 dk; dakikaya yukarı yuvarlanır). Ödüller ve kayıplar bu belgede yazdığı gibidir (bölünmez); yetenek maliyetleri T80'de 4 katına çıkmış, T83'te dörtte birine indirilerek T70 değerlerine dönmüştür. Hemen bitir ücreti sabit 5 coindir; işin son 2 gerçek dakikasında hemen bitirilemez (Doruk, 2026-12-07; önceden oyun saati başına 10 coin, T78). Tüm işlerin güncel süre/kazanç/kayıp tablosu: [task-values.md](task-values.md).

> **Oyun süresi (T82):** bir oyun (sezon) **1 hafta** sürer; dönemler 7 güne ölçeklendi (Çocukluk 1. gün, Gençlik 2., Yetişkinlik 3–4., Orta yaş 5–6., Yaşlılık 7. gün; günde +12 yaş). Bu belgede "31 gün", "ay" ya da "13. gün" gibi eski ifadeler bu kurala göre okunmalıdır.

## 1. Dil ve saat

- Ürün dili Türkçe (varsayılan) ve İngilizce; anında geçiş, tercih cihazda ve hesapta kalıcı.
- Ekranlarda sabit metin yok; tüm metinler i18n anahtarlarıyla, katalog içerikleri `tr`/`en` alanlarıyla.
- Oyun saati her zaman `Europe/Istanbul`.

## 2. Hesap, karakter, sezon

- Kayıt: ad, soyad, e-posta ve **13 yaş ve üstü** beyanı. Ad, soyad ve e-posta **özeldir**, başka oyunculara asla gösterilmez. Hesap uygulama içinden silinebilir (Doruk).
- Her hesabın sezon başına **bir aktif karakteri** vardır. Görünen oyuncu adı karakter adıdır.
- Oyuncu birkaç hazır avatardan birini seçer. Ad sezon içinde değiştirilemez; yeni sezonda boşsa aynı ad tekrar alınabilir (Doruk).
- Karakter adı aynı sezonda benzersizdir: Unicode NFKC normalizasyonu + büyük/küçük harf duyarsız karşılaştırma (Türkçe İ/ı kuralı için [OD-3]).
- **Sezon** = İstanbul takviminde **bir hafta** (pazartesi 00:00 – sonraki pazartesi 00:00); oyun 1 haftada biter (Doruk, T82; önceden 1 ay). Sezon anahtarı haftanın pazartesisidir (ör. `2026-11-02`). Her **tam sunucu günü** karakteri **12 yıl** yaşlandırır (T82; önceden 3 yıl).
- Sezon sonunda sıfırlanan: karakter, özellikler, beceriler, kimlik puanları, meslek, aktif tasklar, harcanmamış puanlar, mesajlar (yeni sezonda sohbetler boş başlar; Doruk, T22).
  Korunan: hesap, coin bakiyesi, coinle alınan kalıcı haklar (slot, arkadaş yeri), arkadaşlıklar, sezon sıralama arşivi ve rozetler.
  Sezon bitince "Topla" denmemiş task ve seçimli event sonuçları sayılmaz. Eski karakterden yalnızca adı, avatarı, mesleği, son puanı ve sırası kalır, gerisi silinir; oyuncu yeni sezonda yeni karakter açar (ad başkası almadıysa yeniden alınabilir) [T32].

## 3. Puan türleri ve başlangıç

**Özellik puanları:** Fiziksel, Zihinsel, Finansal. Üçü de aynı mantıkla çalışır (Doruk, 2026-10-18):
- Tasklardan kazanılır, başarısız tasklarda kaybedilir.
- Kendi beceri ağacındaki becerileri açmak için **harcanır**.
- Takasta kullanılabilir.
- Beceri açmak için harcanan özellik puanı **kaybolur**, mutluluğa dönüşmez. Sezon sonunda yalnızca **cepte kalan** (harcanmamış) puan mutluluğa dönüşür: 1 puan = 1 mutluluk, mesleğin alanında ×1,2.
  Yani beceri açmak ile puan biriktirmek arasında bilinçli bir seçim vardır.

**Kimlik puanları:** Din, Takım, İdeoloji (Doruk, 2026-10-18). Tasklardan kazanılır ve iki yerde harcanır:
- **Beceri açmak:** harcanan puan kaybolur, mutluluğa dönüşmez.
- **Gruba yatırmak:** her alanın 3 grubu vardır (3 din, 3 takım, 3 ideoloji). Oyuncu elindeki puanı gruplara istediği oranda dağıtır. Örnek: 1000 Din puanının 750'si 1. dine, 250'si 2. dine. Yatırılan puan cepten çıkar ve geri alınmaz. Yatırım başarı şansını etkilemez.

**Başlangıç (bir kez):**
- **1500 özellik puanı:** oyuncu karakteri oluşturunca 1500 puanı Fiziksel / Zihinsel / Finansal puanlarına dilediği gibi böler; toplam tam 1500 olmalı (ör. 900 Fiziksel + 600 Zihinsel + 0 Finansal). Sonra oyun başlamadan becerileri inceleyebilir ve isterse bu puanlarla beceri açar (ör. Güç S1 = 150 → Fiziksel 750 kalır), istemezse puanı saklar. Hazır olunca "Oyuna başla" der (Doruk).
- **Başlangıçta kimlik puanı verilmez** (Doruk). Kimlik puanları yalnızca yetişkinlikten itibaren tasklardan kazanılır.

## 4. Kimlik seçenekleri ve mensubiyet

| Alan | Seçenek 1 | Seçenek 2 | Seçenek 3 |
|---|---|---|---|
| Din | Mesopotamian Root / Mezopotamya Kökü | Anunnaki Path / Anunnaki Yolu | Solar Mysticism / Güneş Gizenciliği |
| İdeoloji (film temalı) | Romantic Drama Enthusiasts / Romantik Dram Tutkunları | Sci-Fi & Cyberpunk Legion / Bilimkurgu & Distopya Yandaşları | Horror & Thriller Syndicate / Korku & Gerilim Sendikası |
| Takım | Galaktik İdman Yurdu | Anadolu Demirspor | Metropol United |

- **Mensubiyet** = oyuncunun o alanda en çok puan yatırdığı grup. Eşitlikte o puana **ilk ulaşılan** grup (din, takım ve ideoloji için aynı) (Doruk).
- Grup adları için havuz: [name-pool-draft.md](name-pool-draft.md).
- **Grup sıralaması:** sezonda tüm oyuncuların bir gruba yatırdığı **toplam puana** göre. En çok puan alan grup **baskın grup** (1.), en az alan sonuncudur.
- **Mutluluğa etkisi** (Doruk): oyuncunun her gruba yatırdığı puan, o grubun sırasına göre mutluluğa eklenir: 1. grup ×1,2, 2. grup ×1, 3. grup ×0,8. Örnek: 750 puan baskın dinde → 900 mutluluk; 250 puan sonuncu dinde → 200 mutluluk.
- **Karma tasklar (T48, Doruk 2026-10-20):** her taskın bir **ana kategorisi** (ilk kategori) vardır. Başarı şansı, süre, kazanç artışı ve kayıp azaltması yalnızca ana kategorinin becerileri + "tüm tasklar" becerileriyle (+ günün eventiyle) değişir; ikinci kategorinin becerileri etkilemez. Kazanç artışı ve kayıp azaltması taskın tüm puanlarına uygulanır (ör. Güç +%25 fiziksel kazanç, ana kategori Fiziksel ise Fiziksel +50 → +62,5 ve ikinci kategori Zihinsel +10 → +12,5; dönem ve meslek de eklenir). Kategoriye özel eventler şans ve sürede ana kategoriye göre, kazanç ve kayıpta kendi kategorisinin puanına uygulanır. Kartta döküm: "Fiziksel +50+10=60 (Yetenek ağacı)". Temel şans: Kolay %75 (T68), Orta %40, Zor %15.
- **Nadir ve efsanevi tasklar (T45, T51, T69):** seçimde 4. aday olarak çıkar; türü ve süresi seçilen zorluğa göredir. **Nadir** (T72): Kolay %20 → 1 saat (120 kazanç); Orta %15 → 2 saat (240) ve %10 → 4 saat (480); Zor %3 → 8 saat (1440). **Efsanevi**: Kolay %5 (1 saat); Orta %5 (2 saat) ve %4 (4 saat); Zor %3 (8 saat) ve %2 (12 saat). Aynı anda ya nadir ya da efsanevi aday çıkar (tek zar), ikisi birden çıkmaz. 4. aday her zaman seçtiğin kategoriden gelir (taskın ana kategorisi o kategoridir); nadir ve efsanevi tasklar da Fiziksel, Zihinsel, Finansal, Din, Takım ya da İdeoloji kategorilerinden olabilir (1–4 kategori). Ana kategorinin ve "tüm tasklar" yetenekleri, dönem, meslek ve günün eventi sıradan task gibi uygulanır. 95 task; ortak nadir/efsanevi task yoktur. **Adaylar kategori ve zorluk başına rastgele seçilir, kaydedilir ve değişmez** (T69): Fiziksel Orta seçince gelen 3 (+ nadir/efsanevi) aday, o kategori ve zorluktaki bir iş seçilip bitirilerek toplanana kadar aynı kalır; toplayınca yeni rastgele adaylar gelir. **Aynı kategoriden aynı anda tek task:** ana kategorisi aynı olan bir iş sürerken ya da toplanmamışken (zorluk fark etmez) o kategoriden yenisi başlatılamaz; böylece her kategoriden iş yapmaya zorlanılır. Grup taskları bu kurala dahil değildir.

## 5. Yaşam dönemleri

"Kişisel gün" = karakter oluşturulduktan sonra tamamlanan tam sunucu günü (1. kişisel gün oluşturma günüdür, [OD-1]).

| Dönem | Kişisel gün | Yaş (0'dan başlar, günde +12) | Bonus |
|---|---|---|---|
| Çocukluk | 1 | 0 | **Zihni Açık:** zihinsel kazanç +%10, zihinsel task süresi %10 kısa |
| Gençlik | 2 | 12 | **Bedensel Gelişim:** fiziksel kazanç +%10, fiziksel task süresi %10 kısa |
| Yetişkinlik | 3–4 | 24–36 | **İş Hayatı:** finansal kazanç +%10, finansal task süresi %10 kısa, ideoloji kazancı +%10 |
| Orta yaş | 5–6 | 48–60 | **Gelir Geçer:** tüm kayıplar %25 az, takım kazancı +%10 |
| Yaşlılık | 7 | 72 | **Olgunluk:** tüm tasklarda kazanç +%25, dini kazanç +%10 |

Dönem bonusu yalnız o dönemde geçerlidir; sonraki döneme geçince kaybolur (Doruk, T58). Kategoriye özel kazanç ve süre bonusu taskın **ana kategorisi** (ilk kategori) eşleşince taskın tüm puanlarına (mutluluk dahil) uygulanır; seçimli eventlerde kazancı o puanın kategorisine göre eşleşir. Meslek bonusu ile toplanır.

- Yetişkinliğe geçerken oyuncudan **meslek seçmesi istenir** (Beyaz Yaka / İşçi / Sanatçı). Seçim **zorunludur**: oyuncu 3. gün veya sonra ne zaman bağlanırsa bağlansın, meslek seçmeden yeni task başlatamaz (Doruk).
- Dönem sayısı ve günleri T57 ile 3'ten 5'e çıktı (Doruk). Din, Takım ve İdeoloji tasklarının kilidi Gençlikte açılır; meslek yetişkinlikte seçilir. Yetişkinlik tasklarının tamamı Gençlik, Orta yaş ve Yaşlılıkta da çıkar; her dönemin kendine özel tasklari da vardır.
- Çocuklukta tasklar kendi özelliğinin puanını verir; bazıları ek mutluluk da verir (bkz. §8).

Dönem, yaş, bonus ve kalan süre ana ekranın üstünde sabit bir bilgi şeridinde sürekli gösterilir.
Sezonun herhangi bir gününde karakter açılabilir; geç katılan daha kısa yaşar, sonraki dönemlere ulaşamayabilir. Bu bilinçli bir dezavantajdır (Doruk).

## 6. Beceri ağaçları (Doruk, 2026-10-18)

Maliyet (T69): **S1 = 250, S2 = 1000, S3 = 2000, S4 = 3500** puan; geliştirme (++) **400 / 1250 / 3000 / 4500** (T70; T80'in 4 katı T83'te dörtte birine indirildi). Yetenek adlarıyla liste: `docs/yetenek-listesi.md`. Her dal kendi yolunda sırayla açılır: Güç S1'i açan Güç S2'ye geçebilir; dilerse önce Sağlık S1 veya Karizma S1'i açabilir. Dallar birbirinden bağımsızdır; bir dalın S2'si ancak o dalın S1'i açıkken açılır (S3 için S2, S4 için S3). Beceriler unvan değildir, oyuncuya kalıcı (sezonluk) bir etki verir.

Her seviye kendi kategorisinde **+%5 başarı şansı** verir; S2 ve sonrası buna ek bir etki ekler. "Tüm tasklar" etkileri her kategoride geçerlidir.

| Ağaç | Dal | S1 | S2 | S3 | S4 (250) |
|---|---|---|---|---|---|
| Fiziksel | GÜÇ | Kaslı: +%5 | Kondisyon Yüklenmesi: +%5, fiziksel kazanç +%25 | Taş Gibi: +%5, tüm tasklarda kazanç +%10 | — |
| Fiziksel | SAĞLIK | Dengeli Beslenme: +%5 | Hızlı Rehabilitasyon: +%5, fiziksel süre −%10 | Hasta Olmaz: +%5, tüm tasklarda süre −%10 | — |
| Fiziksel | KARİZMA | Yakışıklı & Güzel: +%5 | Etkileyici: +%5, fiziksel kayıp −%25 | Baştan Çıkartıcı: +%5, tüm tasklarda kayıp −%10 | — |
| Zihinsel | EĞİTMEN | Kitap Kurdu: +%5 | Kütüphaneci: +%5, zihinsel kazanç +%25 | Öğretmen: +%5, tüm tasklarda kazanç +%10 | — |
| Zihinsel | ZEKA | Yaratıcılık: +%5 | Odaklanma: +%5, zihinsel süre −%10 | Hızlı Öğrenme: +%5, tüm tasklarda süre −%10 | — |
| Zihinsel | AKADEMİK | İnek Öğrenci: +%5 | Problem Çözme: +%5, zihinsel kayıp −%25 | Profesör: +%5, tüm tasklarda kayıp −%10 | — |
| Finansal | EKONOMİ | Bütçe Oluşturma: +%5 | Finansal Okuryazarlık: +%5, finansal kazanç +%25 | Kriz Yönetimi: +%5, tüm tasklarda kazanç +%10 | — |
| Finansal | YATIRIM | Piyasayı Okumak: +%5 | Girişim: +%5, finansal süre −%10 | StartUp: +%5, tüm tasklarda süre −%10 | — |
| Finansal | TİCARET | Tasarruf: +%5 | Pazarlık: +%5, finansal kayıp −%25 | Risk Sever: +%5, tüm tasklarda kayıp −%10 | — |
| Din | DİN | İnanç: +%5 | İbadet: +%5, dini süre −%10 | Mistik: +%5, dini kayıp −%25 | Avatar: +%5, tüm tasklarda kazanç +%10 |
| Takım | FANATİZM | Acemi: +%5 | Amigo: +%5, takım kayıp −%25 | Takım Kaptanı: +%5, takım kazanç +%25 | Klüp İkonu: +%5, tüm tasklarda süre −%10 |
| İdeoloji | FİKİR | Manifesto: +%5 | Radikal: +%5, ideoloji kazanç +%25 | Doktrin Ustası: +%5, ideoloji süre −%10 | Supreme Leader: +%5, tüm tasklarda kayıp −%10 |

(+%5 = o kategorideki tasklarda başarı şansı.)

**Geliştirme (Doruk, 2026-10-18):** her beceri ek puanla bir kez güçlendirilebilir (ör. Kaslı +%5 → **Daha Kaslı** +%10). Geliştirme, becerinin değerlerini aşağıdaki gibi yükseltir (eskisinin yerine geçer, üstüne eklenmez):

| Etki | Normal | Geliştirilmiş |
|---|---|---|
| Kategori başarı şansı | +%5 | +%10 |
| Kategoriye özel kazanç / kayıp | %25 | %40 |
| Kategori süresi ve "tüm tasklar" etkileri | %10 | %15 |

Geliştirme maliyeti: S1+ 2000, S2+ 6000, S3+ 10000, S4+ 12000. Açılmış her seviye istenen zaman geliştirilebilir; sıra şartı yok (Doruk). Geliştirmelerin adları içerik görevinde yazılacak (Daha Kaslı gibi).

**Birleşme:** kazanç, süre ve başarı bonusları toplanır (dönem, meslek, beceri). Başarı şansı en fazla **%100**'dür (%100 = kesin başarı). Başarısızlıkta **her zaman bir miktar kayıp olur**: kayıp azaltmaları toplanmaz, **çarpılır** (Doruk). Örnek: %50 ve %50 azaltma → kayıp %25'e iner. Kayıp sonucu yukarı yuvarlanır, en az 1'dir.

## 7. Meslekler (Yetişkinliğe geçerken seçilir)

| Meslek | Task bonusu | Mutluluk çarpanı |
|---|---|---|
| Beyaz Yaka | Başarılı **normal** task ödülü +%50 | Finansal × 1,2 |
| Sanatçı | **Normal** tasklar %10 hızlı | Zihinsel × 1,2 |
| İşçi | **Normal** task kayıpları −%50 | Fiziksel × 1,2 |

Meslek bonusları normal tasklarda, grup tasklarında ve seçimli eventlerde **geçerlidir** (Doruk, T55). Meslek sezon sonuna kadar değişmez.

**Bonusların birleşimi (Doruk, 2026-10-18):**
- Dönem bonusu ile meslek bonusu **toplanır**: Genç Beyaz Yaka, fiziksel task → ödül ×(1 + 0,1 + 0,5) = ×1,6.
- Kazançta ana kategorinin beceri bonusu ile "tüm tasklar" bonusu **çarpılır** (%115 × %105; Doruk, T50), sonra dönem+meslek çarpanıyla çarpılır. Şans, süre ve kayıp azaltması kendi kurallarında kalır.
  Örnek: Kondisyon Yüklenmesi (+%25) olan genç Beyaz Yaka, 80'lik fiziksel task → 80 × 1,25 × 1,6 = 160.
- Süre: beceri hızları toplanır, dönem/meslek hızıyla çarpılır. Örnek: Çocuk + Hızlı Rehabilitasyon (−%10), zihinsel orta task → 4 saat × 0,9 × 0,9 = 3 sa 14 dk.
- **Kartta döküm (Doruk, T58):** her değer kaynak kaynak yazılır; kazanç, kayıp, süre ve şans için: "Fiziksel: 50 (Task) +5 (Bedensel Gelişim) +15 (Yetenek Ağacı) −5 (Günün olayı) = 65". Sıra: Task, dönem bonusunun adı, Yetenek Ağacı, Meslek, Günün olayı.
- Kayıp azaltmaları her durumda çarpılır (§6).

## 8. Tasklar

- 6 kategori: Fiziksel, Zihinsel, Finansal, Dini, Fanatizm, İdeolojik.
- 3 zorluk:

| Zorluk | Süre | Temel başarı olasılığı |
|---|---|---|
| Kolay | 2 saat | %75 |
| Orta | 4 saat | %40 |
| Zor | 8 saat | %15 |

Sıradan task getirisi ve kaybı Kolay ×1, Orta ×2, Zor ×3'tür (Doruk, T58). **Nadir ve efsanevi tasklar (T68, Doruk 2026-10-31):**

| Tür | Süre | Başarı şansı | Toplam kazanç | Kayıp |
|---|---|---|---|---|
| Nadir | 1 / 2 / 4 / 8 saat | %50 / %30 / %15 / %10 (T72) | 120 / 240 / 480 / 1440 | 30 / 60 / 120 / 240 |
| Efsanevi | 1 / 2 / 4 / 8 / 12 saat | %40 / %30 / %15 / %8 / %5 (T72) | 480 / 960 / 1920 / 2880 / 4320 | 30 / 60 / 120 / 180 / 270 |

Paylar eskisi gibi dağılır (her kategori ve Mutluluk 1 birim, kalan ana kategoriye). **Grup tasklarında** süre ve başarı şansı eskisi gibidir (Kolay %65, Orta %40, Zor %15); kazançları sıradan taskın iki katıdır (120 / 240 / 360), kayıp kazancın yarısıdır.

Başarı şansı yalnızca taskın kategorisine uyan becerilerle artar; kimlik yatırımı başarı şansını etkilemez (Doruk, 2026-10-18; OD-21).

- Oyuncu kategori + zorluk seçer → sunucu **3 rastgele aday** sunar: **1 saf** task + **2 karma** task (çocuklukta da; Doruk, T37) → oyuncu birini başlatır. Karma task yalnız **ana kategorisinin** altında çıkar (Fiziksel + Zihinsel task Fiziksel seçilince gelir, Zihinsel seçilince gelmez).
- Süre gerçek zamanlıdır; bitişte sonuç sunucuda belirlenir (zar sunucuda, sonuç kaydedilir).
- Biten task (başarılı ya da başarısız) havuzdan silinmez; aynı şablon daha sonra yine aday olarak çıkabilir (Doruk).
- Sezon bitmeden bitmeyecek task başlatılamaz; kartta "sezon bitimine yetişmez" yazar (Doruk).
- Task başlıkları **günlük hayattan olaylar** gibidir ve çeşitlidir (ör. Fiziksel: emeklemek, spor yapmak; Zihinsel: kitap okumak, düşüncelere dalmak; Finansal: tasarruf yapmak, yatırım yapmak).
- **Her task şablonunun kendi ödül paketi vardır** (Doruk):
  - **Ödül kalıpları (Doruk, T37; kolay task, orta ×2, zor ×3):** her task kolayda toplam **60** puan verir. Özellik taskları (Fiziksel / Zihinsel / Finansal): *saf* 60 · *saf ★* 50 + 10 Mutluluk · *karma* 50 ana + 10 ikinci özellik · *karma ★* 40 ana + 10 ikinci + 10 Mutluluk. Kimlik taskları (Din / Takım / İdeoloji) aynı kalıpta: *saf* 60 Din · *Din + özellik* 50 Din + 10 Fiziksel · *Din + özellik ★* 40 Din + 10 Fiziksel + 10 Mutluluk. **Ana kategori** (oyuncunun seçtiği) her zaman daha çok puan verir. Örnek: *Emeklemek* (Kolay) +60 Fiziksel; *Oyuncaklarla oynamak* ★ +50 Fiziksel +10 Mutluluk; *Parmak oyunları oynamak* +50 Fiziksel +10 Zihinsel; *Tekerleme oyunu oynamak* ★ +40 Fiziksel +10 Zihinsel +10 Mutluluk. Orta ve zor aynı oranlarla ×2 ve ×3 (ör. orta saf 120, zor karma 150 + 30).
  - **Başarısızlıkta** task, ödül verdiği alanlarda **eksi** etki yapar: kayıp = ödülün **yarısı** (ör. 60 kazandıran task başarısızlıkta 30 kaybettirir) (Doruk).
  - **Çocuklukta Dini, Fanatizm ve İdeolojik tasklar tamamen kapalıdır.**
  - **Karma tasklar** iki kategoriyi birleştirir (özellik + özellik ya da kimlik + özellik); ödül ve kayıp iki alanı da etkiler. Çocuklukta kimlik taskları kapalı olduğu için yalnızca özellik + özellik vardır.
  - Task bitince sonuç ekranda yazılır. Örnek: "Task başarısız tamamlandı. Kayıplar: 20 Fiziksel puan, 20 Din puanı."
  - **Topla (Doruk, 2026-10-18):** biten task slotta kalır; başarılıysa yeşil, yanında kazançlar ve kayıplar yazar. Puanlar ancak oyuncu **Topla** butonuna basınca eldeki puanlara eklenir ya da düşülür; toplanana kadar task slotu tutar. Kayıp eldeki puandan fazlaysa eldeki kadar düşülür, puan eksiye inmez (ör. kayıp 20 Fiziksel, elde 15 → 15 düşülür).
  - Hiçbir task sunucu hatası yüzünden takılı kalmamalıdır (Doruk): bitiş işi kuyruğa girmese bile worker her dakika bitiş anı geçmiş taskları bitirir.
- Aktif task slotu: **3**. Coin ile 4. ve 5. slot açılabilir, çok pahalıdır (2000'er coin; coin bu ölçekten bağımsızdır) [OD-11].
- Hız bonusları süreyi kısaltır (Çocukluk zihinsel %10, Gençlik fiziksel %10, Yetişkinlik finansal %10, Sanatçı %10). Coin ile süre kısaltma da var [OD-12].
- **Task kartı (Doruk):** oyuncu seçmeden önce her aday kartta tüm bonuslar uygulanmış hâliyle görür: süre, başarı şansı, başarıda kazançlar, başarısızlıkta kayıplar. Kart arka planı task türüne göre: **tek özellik yükselten (saf) task mavi, iki özellik yükselten (karma) task yeşil, grup taskı kahverengi**; çerçeve rengi zorluğu gösterir (Kolay mavi, Orta sarı, Zor kırmızı) (Doruk, T25).
- Task kalıpları ve örnekler: [task-catalog-draft.md](task-catalog-draft.md).

## 9. Eventler

- **Ortak günlük event:** her sunucu günü 00:00'da tüm sunucu için tek event; o gün herkese uygulanan bir değiştiricidir (ör. "Ekonomik Kriz: finansal tasklarda kayıplar %25 fazla"). Katalog 100: 45 küçük, 45 orta, 10 büyük; boyut etkinin gücünü belirler. Taslak: [daily-events-draft.md](daily-events-draft.md).
- **Kişisel seçimli event:** günde bir kez, yaş dönemine ve mesleğe uygun. Bir durum ve 2 seçenek; sonuç anında çıkar, puanlar "Topla"ya basınca hesaba geçer (Doruk). Gece yarısından sonraki ilk açılışta yeni günün eventi oyuncuyu karşılar (Doruk). Riskli seçeneğin temel şansı %50, seçeneğin kategorisindeki her beceri +%5, üst sınır %100. Başarısızlıkta mutluluk dahil ödüllerin yarısı kaybedilir (Doruk). O gün kullanılmayan hak yanar (Doruk). Daha önce çıkmış seçimli event yine rastgele çıkabilir (Doruk). Taslak: [personal-events-draft.md](personal-events-draft.md).

## 10. Sosyal

- **Arkadaşlık:** istek / kabul / ret / silme. Başta en fazla **4 arkadaş**; coin ile 5. (1000 coin) ve 6. (1500 coin) yer açılır, kalıcıdır (Doruk).
- **Uyum yüzdesi** = din, takım ve ideolojiden kaçında aynı gruba mensup olunduğu: 1 ortak %33, 2 ortak %67, 3 ortak %100. Uyum artık grup taskının şansını etkilemez (Doruk, T49); arayüzde hiçbir yerde gösterilmez (T59).
- **Grup taskları:** 2–4 kişi (arkadaşlar arasında), 24 şablonluk ayrı katalog. Bir oyuncu taskı ve kişi sayısını seçer, boş slotu olan arkadaşlarını davet eder; davet edilenlerin hepsi kabul edince task kendiliğinden başlar, biri reddeder ya da vazgeçerse iptal olur. Kuranın ayrıca bir yetkisi yoktur. Katılan herkes bir slot kullanır; oyuncu aynı anda yalnızca bir grup taskında olabilir. Hep birlikte başarı ya da başarısızlık olur (tek sonuç). Şans, süre, kazanç ve kayıp tüm katılımcıların yeteneklerinin **ortalamasıyla** hesaplanır (ana kategoriye göre, en yakın tam sayıya yuvarlanır; ör. +15 ve +35 → +25). Kategori kazancı ile "tüm tasklar" kazancı çarpılır (%115 × %105); günün eventi de etkiler; ödül dökümünde bonuslar + olarak gösterilir. Grup +%50 kazancı kaldırıldı. Ödülü herkes kendi dönemiyle alır. Süreler 2/4/8 saat (T58); günün eventleri normal tasklardaki gibi uygulanır: "tüm tasklar", "grup taskları" ve ana kategoriye özel etkiler (Doruk, T55; T25 değişti). Her üye kendi dönemi ve mesleğiyle alır. Katalog: çocukluk 6, yetişkinlik ve yaşlılık 18 grup taskı; grup taskı adlarında din, takım ve ideoloji adı geçmez (T12).
- **Şikâyet:** 3 farklı oyuncudan şikâyet alan mesaj otomatik gizlenir; yönetici sayfası sonra (Doruk).
- **Bildirimler:** ilk sürümde yalnızca uygulama içi; iPhone push bildirimleri iOS aşamasında (Doruk).
- **Takas** (Doruk): iki arkadaş harcanmamış puanlarını **karşılıklı** ve **farklı türden** takas eder; her oyuncu **günde en fazla 1** takas yapar. Her iki tarafa ulaşan miktardan %25 vergi (yukarı yuvarlanır) kesilir. Örnek: A 100 Fiziksel, B 100 İdeoloji verir → A 75 İdeoloji, B 75 Fiziksel alır. Bu hesap takas sayfasında oyunculara not olarak gösterilir. Takas teklifle olur: arkadaş kabul edince takas yapılır ve ikisinin de o günkü hakkı biter; kalan hak oyuncuya gösterilir. Miktarlar eşit olmak zorunda değil; Mutluluk takas edilmez; en az 4 puan takas edilir (4 → 3). Kesilen vergi oyundan çıkar (Doruk, T24).
- **Mesajlaşma:** bire bir ve grup; engelleme ve şikâyet; uygulama içi bildirimler. Bire bir mesajı yalnızca arkadaşlar yazar; arkadaşlık bitince eski mesajlar okunur, yenisi gönderilemez. Mesaj en fazla 500 karakter, dakikada en fazla 20 mesaj. Sohbet son 10 mesajla açılır, yukarı kaydırınca 10'ar eski mesaj yüklenir. Mesajlar silinmez, düzenlenmez; sezon bitince sıfırlanır (Doruk, T22). Grup: bir oyuncu adını verip en az 2 arkadaşıyla kurar; grupta yalnızca kuranın arkadaşları olur ve herkes birbirinin arkadaşıdır (engelleşenler aynı grupta olamaz). Kuran yöneticidir ve değişmez: üye ekler, çıkarır, ad değiştirir. Yönetici ayrılırsa grup dağılır, kimse yazamaz (Doruk, T23).

## 11. Coin ve görevler

- Günlük (her gün değişir), haftalık (sezon 1 hafta olduğundan sezonla birlikte yenilenir) ve sezonluk görevler coin verir. Coin **gerçek parayla satın alınamaz**.
- Hedef: ortalama oyuncu ayda **~1000 coin** kazanır, yani ayda bir ek slot alabilir (Doruk). Şablonlar: [quests-draft.md](quests-draft.md).
- Her gün oyuna ilk girişte **5 coin** "oyuna girdin" ödülü verilir (Doruk, T26).
- Her gün 3 günlük görev verilir (5'er coin, 00:00'da yenilenir). Görev bitince ana ekranda "Görev tamamlandı" ve **Topla** düğmesi çıkar; coin Topla ile alınır. Toplanmayan görevin coini ertesi gün ilk açılışta kendiliğinden eklenir. Task görevlerini yalnızca **başarılı** task ilerletir. Puan görevi taskların (normal ve grup) ve seçimli eventlerin kazandırdığı puanları sayar; kaybedilen puan düşülmez. Çocuklukta kimlik görevleri gelmez (Doruk, T27).
- Her pazartesi 00:00'da havuzdan rastgele 3 haftalık görev gelir; ödülü zorluğa göre 25, 50 ya da 75 coin. Sezon başında rastgele 5 sezonluk görev gelir (25–100 coin). Oyuncu görev seçmez. Ana ekrandaki "Haftalık ve sezonluk görevler" düğmesi bu görevlerin sayfasını açar ve toplanacak görev sayısını gösterir. Çocuklukta haftalık kimlik görevleri gelmez (Doruk, T29).
- Harcama (her satın almadan önce onay sorulur): 4. ve 5. task slotu 2000'er coin (kalıcı); 5. ve 6. arkadaş yeri 1000 / 1500 coin (kalıcı) (Doruk, T26).
- Coin hesaptadır, sezon bitince korunur. **Hemen bitir:** her süren taskın kartında düğme vardır; onaydan sonra task hemen ve **her zaman başarılı** biter, şansa bağlı değildir. İşin üstüne basınca "5 coin karşılığında işi bitirmek ister misin?" diye sorulur. Ücret her zaman 5 coin; bitmesine 2 dakika ya da daha az kalan iş hemen bitirilemez (Doruk, 2026-12-07; önceden saat başı 10 coin, T28). Grup taskında düğme soluktur, basılamaz (Doruk, T26).

## 12. Profil puanı ve sıralama

- Profil puanı **mutluluk formülüyle** hesaplanır (Doruk, 2026-10-17):

  ```
  Mutluluk = Mutluluk Sayısı + Özellik Puanı + Kimlik Puanı

  Mutluluk Sayısı = ortak eventlerden + seçimli eventlerden + tasklardan kazanılan mutluluk toplamı
                    ("cash mutluluk puanı": hepsi tek bakiyede toplanır, kaynağa göre ayrılmaz; Doruk)
  Özellik Puanı   = sezon sonunda ELDE KALAN Fiziksel × kF + Zihinsel × kZ + Finansal × kFin
                    (mesleğin alanı için k = 1,2; diğerleri 1)
  Kimlik Puanı    = gruplara yatırılan her puan × o grubun sezon sırası çarpanı
                    (baskın grup ×1,2, ortadaki ×1, sonuncu ×0,8; becerilere harcanan kimlik puanı sayılmaz)
  ```

  - Her event ve task şablonunun kataloğunda kendi **mutluluk** değeri olur (başarıda artı, başarısızlıkta eksi olabilir).
  - Meslek seçilmemişse tüm k değerleri 1'dir.
  - Haftalık snapshot'larda Kimlik Puanı o anki değerlerle hesaplanır; sezon finali snapshot'ında sezon sonundaki değerler kullanılır [OD-4].
- Canlı sıralama sezon içinde güncellenir: ana ekrandaki "Sıralama" düğmesi oyuncunun puan ayrıntısını, herkesin ya da yalnızca arkadaşların sıralamasını (ilk 100) ve grupların sezon sırasını gösterir. Sezon ortasında grup çarpanı o anki sıraya göredir; eşit puanlılar aynı sırayı alır [T30]. Gruba yatırılmamış kimlik puanı sezon içinde sayılmaz, sezon sonu sıralamasında ×1 sayılır [T32]. Snapshot'larda coin ödülü yoktur; üst sıralara profilde görünen **rozet** verilir (Doruk): yalnızca sezon sonu kaydında 1. altın, 2–3. gümüş, 4–10. bronz; haftalık kayıtlarda rozet yoktur [T31].
- **Resmî Leaderboard Snapshot:** her pazartesi 00:00 `Europe/Istanbul` anında alınır ve değiştirilemez şekilde arşivlenir. Sezon sonunda ayrıca son snapshot alınır [OD-18]. Sezon 1 hafta olduğundan her pazartesi aynı zamanda sezon sonudur: haftalık kayıt ayrıca alınmaz, yalnızca sezon sonu kaydı vardır (T82). Kayıtta oyuna başlamış bütün oyuncular ad, avatar ve puan ayrıntısıyla, gruplar da o anki toplam ve çarpanla saklanır. Sıralama sayfasındaki "Geçmiş sıralamalar" düğmesi bütün sezonların kayıtlarını ve oyuncunun her kayıttaki sırasını gösterir [T31].
