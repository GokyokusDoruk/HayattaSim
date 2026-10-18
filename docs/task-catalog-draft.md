# HayattaSim — Task Kalıpları ve Örnek Taslağı

Durum: **kataloğa dönüştürüldü (görev 3.2).** 150 şablonun tamamı tr + en olarak `packages/content/catalog/tasks.json` dosyasındadır; asıl kaynak artık o dosyadır, bu belge kalıpları anlatır. Puanlar ×10 ölçektedir.

## Kart renkleri

| Zorluk | Süre | Temel şans | Kart arka planı |
|---|---|---|---|
| Kolay | 4 saat | %75 | 🟦 Mavi |
| Orta | 8 saat | %50 | 🟨 Sarı |
| Zor | 12 saat | %25 | 🟥 Kırmızı |

## Kalıplar (ödül paketleri)

Kayıp her zaman ödülün yarısıdır.

| Kalıp | Ne zaman açık | Kolay | Orta | Zor |
|---|---|---|---|---|
| **A. Saf özellik** (Fiziksel / Zihinsel / Finansal) | Her dönem | +40 / −20 | +80 / −40 | +120 / −60 |
| **B. Saf kimlik** (Din / Takım / İdeoloji) | Yetişkinlik ve sonrası | +40 / −20 | +80 / −40 | +120 / −60 |
| **C. Karma** (özellik + kimlik, 9 kombinasyon) | Yetişkinlik ve sonrası | +20 +20 / −10 −10 | +40 +40 / −20 −20 | +60 +60 / −30 −30 |
| **★ Mutluluk eki** (bazı tasklarda, A/B/C'ye eklenir) | — | +10 / −5 | +20 / −10 | +30 / −15 |

- C kalıbında iki alanın toplamı A/B ile aynıdır, böylece karma tasklar saf tasklardan otomatik olarak daha güçlü olmaz (soru 1'e bakın).
- `{din}`, `{takım}`, `{ideoloji}` yerine oyuncunun mensup olduğu grubun adı yazılır (ör. "Mezopotamya Kökü için dağlara çık"). Mensubiyeti yoksa genel bir ad kullanılır.

## Çocukluk (yalnızca kalıp A, bazılarında ★)

| Kategori | 🟦 Kolay | 🟨 Orta | 🟥 Zor |
|---|---|---|---|
| Fiziksel | Emeklemek · Oyuncaklarla oynamak | Evde dolaşmak · Bisiklet sürmeyi öğrenmek | Dışarıda koşmak · Ağaca tırmanmak |
| Zihinsel | Masal dinlemek · Renkleri öğrenmek | Resimli kitap okumak · Yapboz tamamlamak | Okumayı sökmek · Satranç öğrenmek |
| Finansal | Kumbaraya bozuk para atmak · Harçlığı saymak | Limonata satmak · Harçlık pazarlığı yapmak | Bayram harçlığını biriktirmek · Eski oyuncaklarını satmak |

## Yetişkinlik ve sonrası — saf tasklar

| Kategori | 🟦 Kolay | 🟨 Orta | 🟥 Zor |
|---|---|---|---|
| Fiziksel (A) | Sabah yürüyüşü | Spor salonunda antrenman | Maraton koşmak ★ |
| Zihinsel (A) | Kitap okumak | Düşüncelere dalmak ★ | Araştırma tezi yazmak |
| Finansal (A) | Tasarruf yapmak | Parayı değerlendirmek | Borsada yatırım yapmak |
| Din (B) | {din} ritüelini yapmak | {din} tapınağında gece nöbeti | {din} kutsal yerine hac yolculuğu ★ |
| Takım (B) | {takım} maçını izlemek ★ | Tribün koreografisi hazırlamak | Deplasman maçına gitmek ★ |
| İdeoloji (B) | {ideoloji} manifestosunu paylaşmak | {ideoloji} film gecesi düzenlemek ★ | {ideoloji} film festivali düzenlemek |

## Yetişkinlik ve sonrası — karma tasklar (kalıp C)

| Kombinasyon | 🟦 Kolay | 🟨 Orta | 🟥 Zor |
|---|---|---|---|
| Fiziksel + Din | Aynı dinden arkadaşlarla spor yapmak ★ | {din} için dağlara çıkmak | {din} kutsal dağına tırmanmak |
| Fiziksel + Takım | {takım} formasıyla halı saha maçı ★ | {takım} taraftar koşusu | {takım} deplasmanına bisikletle gitmek |
| Fiziksel + İdeoloji | Film müziğiyle koşu | {ideoloji} temalı kaçış odası ★ | {ideoloji} film setinde dublörlük |
| Zihinsel + Din | {din} kutsal metnini okumak | {din} tarihini araştırmak | {din} üzerine kitap yazmak |
| Zihinsel + Takım | {takım} maç istatistiklerini incelemek | {takım} için taktik analizi hazırlamak | {takım} kulüp tarihi belgeseli yazmak ★ |
| Zihinsel + İdeoloji | {ideoloji} film eleştirisi okumak | {ideoloji} senaryosu yazmak ★ | {ideoloji} üzerine makale yayımlamak |
| Finansal + Din | {din} kermesinde stant açmak ★ | {din} hayır çarşısı düzenlemek | {din} vakfının bütçesini yönetmek |
| Finansal + Takım | {takım} kombine bileti almak | {takım} forması satmak | {takım} kulübüne sponsor bulmak |
| Finansal + İdeoloji | {ideoloji} film koleksiyonuna yatırım | {ideoloji} gösterim gecesi bilet satışı | {ideoloji} bağımsız filmine yapımcılık ★ |

## Örnek kart (yetişkin Beyaz Yaka, Güç S2 açık)

> 🟨 **{din} için dağlara çıkmak** · Fiziksel + Din · Orta
> Süre: 8 saat · Başarı şansı: %50 + %10 (Kaslı, Kondisyon Yüklenmesi) = **%60**
> Başarıda: **+100 Fiziksel** (40 × 1,25 × 2) · **+80 Din** (40 × 2)
> Başarısızlıkta: **−20 Fiziksel** · **−20 Din**

## Sayılar

Katalogda 150 şablon var: çocukluk 36 (her hücrede 4), çocukluk sonrası saf 54 (her hücrede 3), karma 60 (her kombinasyon ve zorlukta 2–3). 43 taskta ★ var (9'u çocuklukta). Oyuncuya her seferinde 3 rastgele aday gösterildiği için bir hücrede birden fazla alternatif olması tekrar hissini azaltır. Varsayılanlar: open-decisions T10.
