# HayattaSim — Görev (Quest) Şablonları Taslağı

Durum: **günlük (7.1b, T27), haftalık ve sezonluk (7.1c, T29) görevler oyunda.** Henüz olmayan özelliklere bağlı görevler (G22–G24, H17, H18, S9–S12, S22, S23) o özellikler gelince eklenecek.

## Coin bütçesi

Hedef: **ortalama oyuncu ayda ~1000 coin** (bir ek task slotu).

| Tür | Adet | Ödül | Aylık en fazla |
|---|---|---|---|
| Giriş ödülü | Her gün oyuna ilk girişte (Doruk, T26) | 5 coin | ~150 |
| Günlük | Her gün 3 rastgele görev (00:00'da yenilenir) | 5 coin | ~450 |
| Haftalık | Her pazartesi 3 rastgele görev (00:00'da yenilenir) | 25 / 50 / 75 coin (zorluğa göre, T29) | ~600 |
| Sezonluk | Sezon başında rastgele 5 görev (T29) | 25–100 coin | ~250–350 |
| **Toplam** | | | **~1500** |

Her şeyi eksiksiz yapan oyuncu ~1500 coin kazanır (T29 ile haftalık ödüller arttı, sezonluk görev sayısı 5'e indi).

- `{n}` sayıları her dönemde aynıdır; çocuklukta kimlik görevleri gelmez (Doruk, T27).
- Görev ilerlemesi sunucuda sayılır; görev bitince "Görev tamamlandı" ve Topla düğmesi çıkar, coin Topla ile alınır (toplanmayan ertesi gün kendiliğinden eklenir). Task görevlerini yalnızca başarılı task ilerletir (Doruk, T27).

## Günlük görevler (5 coin) — 30 şablon

| # | Görev |
|---|---|
| G1 | {n=2} Fiziksel task tamamla |
| G2 | {n=2} Zihinsel task tamamla |
| G3 | {n=2} Finansal task tamamla |
| G4 | 1 Din taskı tamamla |
| G5 | 1 Takım taskı tamamla |
| G6 | 1 İdeoloji taskı tamamla |
| G7 | {n=3} task başarıyla tamamla |
| G8 | 1 Zor task başlat |
| G9 | 1 Orta task başarıyla tamamla |
| G10 | {n=2} Kolay task başarıyla tamamla |
| G11 | Bugünkü seçimli eventi oyna |
| G12 | Seçimli eventte riskli seçeneği seç |
| G13 | 1 karma task tamamla |
| G14 | 1 saf task tamamla |
| G15 | Aynı anda 3 task çalıştır |
| G16 | Toplam {n=200} puan kazan (task + seçimli event kazancı; kayıp düşülmez; Doruk T27: 100 az) |
| G17 | Toplam {n=20} mutluluk kazan |
| G18 | Bir arkadaşına mesaj gönder |
| G19 | Bir grup taskına katıl |
| G20 | 1 beceri aç veya geliştir |
| G21 | Bir gruba kimlik puanı yatır |
| G22 | Sıralama sayfasına göz at |
| G23 | Bir arkadaşının profilini ziyaret et |
| G24 | Bugünkü ortak eventin kategorisinden 1 task tamamla |
| G25 | Mutluluk eki (★) olan 1 task tamamla |
| G26 | Arka arkaya 2 taskı başarıyla tamamla |
| G27 | Gün içinde 3 farklı kategoride task başlat |
| G28 | 1 takas yap |
| G29 | Bir task başarısız olsa bile 1 task daha başlat |
| G30 | Sabah 10:00'dan önce bir task başlat |

## Haftalık görevler (25 / 50 / 75 coin) — 20 şablon

Coin sütunundaki taslak değerleri oyunda zorluğa göre değişti (Doruk, T29): 20 → 25, 30 → 50, 40 → 75.

| # | Görev | Coin |
|---|---|---|
| H1 | Bu hafta {n=15} task başarıyla tamamla | 30 |
| H2 | Bu hafta {n=5} Zor task başlat | 30 |
| H3 | Bu hafta 6 kategorinin hepsinde en az 1 task tamamla | 40 |
| H4 | 7 günün en az 5'inde seçimli event oyna | 30 |
| H5 | Bu hafta {n=3} grup taskı tamamla | 40 |
| H6 | Bu hafta toplam {n=1400} puan kazan (günlük 200 × 7; T29) | 30 |
| H7 | Bu hafta toplam {n=150} mutluluk kazan | 30 |
| H8 | Bu hafta 2 beceri aç veya geliştir | 40 |
| H9 | Bu hafta bir gruba en az {n=500} kimlik puanı yatır | 20 |
| H10 | Bu hafta {n=10} karma task tamamla | 30 |
| H11 | Bu hafta {n=10} Fiziksel task tamamla | 20 |
| H12 | Bu hafta {n=10} Zihinsel task tamamla | 20 |
| H13 | Bu hafta {n=10} Finansal task tamamla | 20 |
| H14 | Bu hafta {n=6} Din / Takım / İdeoloji taskı tamamla | 20 |
| H15 | Bu hafta 2 takas yap | 20 |
| H16 | Bu hafta yeni bir arkadaş ekle | 20 |
| H17 | Bu hafta 3 farklı arkadaşınla grup taskı yap | 40 |
| H18 | Bu hafta haftalık sıralamada ilk %50'ye gir | 30 |
| H19 | Bu hafta 5 gün boyunca günlük görevlerin hepsini bitir | 40 |
| H20 | Bu hafta seçimli eventte {n=3} riskli seçeneği başar | 30 |

## Sezonluk görevler (rastgele 5) — 24 şablon havuzu

Her sezon başında havuzdan rastgele 5 görev seçilir; her görev kendi coinini verir (Doruk, T29).

| # | Görev | Coin |
|---|---|---|
| S1 | Bir beceri dalını S3'e çıkar | 75 |
| S2 | Bir kimlik dalını S4'e çıkar | 100 |
| S3 | 3 farklı dalda S1 aç | 25 |
| S4 | Bir beceriyi geliştir (ör. Daha Kaslı) | 25 |
| S5 | Sezon içinde {n=100} task başarıyla tamamla | 75 |
| S6 | Sezon içinde {n=20} Zor task başar | 75 |
| S7 | Yaşlılık dönemine ulaş | 50 |
| S8 | Yetişkinliğe girerken meslek seç | 25 |
| S9 | Sezon sonunda baskın dine mensup ol | 50 |
| S10 | Sezon sonunda baskın takıma mensup ol | 50 |
| S11 | Sezon sonunda baskın ideolojiye mensup ol | 50 |
| S12 | Bir pazartesi snapshot'ında ilk 100'e gir | 100 |
| S13 | Toplam {n=2000} mutluluk biriktir | 75 |
| S14 | {n=10} grup taskı tamamla | 50 |
| S15 | Uyumu %75'in üstünde olan bir arkadaşla grup taskı başar | 50 |
| S16 | {n=20} seçimli event oyna | 50 |
| S17 | Seçimli eventlerde 10 riskli seçeneği başar | 50 |
| S18 | 5 takas yap | 25 |
| S19 | Bu sezon 4 yeni arkadaş edin (önceki sezondan kalan arkadaşlar sayılmaz; T29) | 25 |
| S20 | Bir günde 3 Zor taskı başar | 50 |
| S21 | 9 karma kombinasyonun hepsinden en az 1 task tamamla | 75 |
| S22 | Sezonun her haftasında en az 1 haftalık görev bitir | 50 |
| S23 | Cebinde {n=3000} harcanmamış özellik puanıyla sezonu bitir | 75 |
| S24 | Hiç task başarısız olmadan 10 task üst üste başar | 100 |
