# HayattaSim — Ortak Günlük Event Taslağı

Durum: **kataloğa dönüştürüldü (görev 3.3).** 100 event (45 küçük, 45 orta, 10 büyük) tr + en olarak `packages/content/catalog/daily-events.json` dosyasındadır; asıl kaynak artık o dosyadır.

## Kurallar

- Her gün 00:00'da (İstanbul) tüm sunucu için tek event seçilir ve o gün boyunca herkese uygulanır.
- Etki, o gün **başlatılan** tasklara uygulanır (gün içinde başlayıp ertesi gün biten task, başladığı günün eventini taşır).
- Seçim ağırlığı (öneri): küçük %60, orta %35, büyük %5. Aynı event bir sezonda iki kez çıkmaz.
- Güç ölçüsü:
  - **Küçük:** tek kategoride ±%5 şans, ya da ±%10 kazanç / kayıp / süre.
  - **Orta:** ±%10 şans, ya da ±%25 kazanç / kayıp, ±%15 süre; bazen iki kategori.
  - **Büyük:** tüm tasklar, ya da özel bir kural.
- Ana ekranın üstünde, yaşam dönemi şeridinin yanında gösterilir.

## Küçük (45)

| # | Ad | Etki |
|---|---|---|
| K1 | Güneşli Pazar | Fiziksel tasklarda şans +%5 |
| K2 | Sağanak Yağmur | Fiziksel tasklarda süre +%10 |
| K3 | Kütüphane Haftası | Zihinsel tasklarda şans +%5 |
| K4 | Elektrik Kesintisi | Zihinsel tasklarda süre +%10 |
| K5 | Maaş Günü | Finansal tasklarda kazanç +%10 |
| K6 | Kur Dalgalanması | Finansal tasklarda kayıp +%10 |
| K7 | Kandil Gecesi | Din tasklarında şans +%5 |
| K8 | Transfer Dedikodusu | Takım tasklarında şans +%5 |
| K9 | Film Gösterimi | İdeoloji tasklarında şans +%5 |
| K10 | Polen Mevsimi | Fiziksel tasklarda şans −%5 |
| K11 | Sınav Haftası | Zihinsel tasklarda kayıp +%10 |
| K12 | İndirim Kuponu | Finansal tasklarda şans +%5 |
| K13 | Bahar Temizliği | Fiziksel tasklarda kazanç +%10 |
| K14 | Bulmaca Günü | Zihinsel tasklarda kazanç +%10 |
| K15 | Pazar Yeri | Finansal tasklarda süre −%10 |
| K16 | Tapınak Bakımı | Din tasklarında süre +%10 |
| K17 | Hakem Skandalı | Takım tasklarında kayıp +%10 |
| K18 | Eleştirmen Fırtınası | İdeoloji tasklarında kayıp +%10 |
| K19 | Bisiklet Günü | Fiziksel tasklarda süre −%10 |
| K20 | Podcast Patlaması | Zihinsel tasklarda süre −%10 |
| K21 | Vergi Beyannamesi | Finansal tasklarda süre +%10 |
| K22 | Hayır Çarşısı | Din tasklarında kazanç +%10 |
| K23 | Antrenman Açık | Takım tasklarında kazanç +%10 |
| K24 | Festival Afişi | İdeoloji tasklarında kazanç +%10 |
| K25 | Sisli Sabah | Fiziksel tasklarda kayıp +%10 |
| K26 | Uykusuz Gece | Zihinsel tasklarda şans −%5 |
| K27 | Bozuk ATM | Finansal tasklarda şans −%5 |
| K28 | Sessiz Ayin | Din tasklarında kayıp −%10 |
| K29 | Deplasman Yasağı | Takım tasklarında süre +%10 |
| K30 | Sansür Tartışması | İdeoloji tasklarında süre +%10 |
| K31 | Spor Kıyafeti İndirimi | Fiziksel tasklarda kayıp −%10 |
| K32 | Sınav Sonuçları | Zihinsel tasklarda kayıp −%10 |
| K33 | Faiz İndirimi | Finansal tasklarda kayıp −%10 |
| K34 | Hacı Kafilesi Dönüşü | Din tasklarında süre −%10 |
| K35 | Taraftar Yürüyüşü | Takım tasklarında süre −%10 |
| K36 | Fragman Yayınlandı | İdeoloji tasklarında süre −%10 |
| K37 | Komşu Kavgası | Mutluluk veren tasklarda mutluluk −%10 |
| K38 | Güzel Haber | Mutluluk veren tasklarda mutluluk +%10 |
| K39 | Rüzgârlı Gün | Fiziksel tasklarda kazanç −%10 |
| K40 | Bilgi Yarışması | Zihinsel tasklarda şans +%5, süre +%10 |
| K41 | Esnaf Bayramı | Finansal tasklarda kazanç +%10, süre +%10 |
| K42 | Mistik Rüya | Din tasklarında şans +%5, Fiziksel tasklarda şans −%5 |
| K43 | Kupa Kurası | Takım tasklarında şans +%5, Zihinsel tasklarda şans −%5 |
| K44 | Gece Yarısı Seansı | İdeoloji tasklarında şans +%5, Fiziksel tasklarda süre +%10 |
| K45 | Sakin Gün | Etki yok; seçimli eventte güvenli seçenekler +10 Mutluluk |

## Orta (45)

| # | Ad | Etki |
|---|---|---|
| O1 | Ekonomik Kriz | Finansal tasklarda kayıp +%25 |
| O2 | Borsa Rallisi | Finansal tasklarda kazanç +%25 |
| O3 | Olimpiyat Ateşi | Fiziksel tasklarda şans +%10 |
| O4 | Grip Salgını | Fiziksel tasklarda şans −%10 |
| O5 | Bilim Ödülü | Zihinsel tasklarda kazanç +%25 |
| O6 | İnternet Çöktü | Zihinsel tasklarda süre +%15 |
| O7 | Kutsal Bayram | Din tasklarında kazanç +%25 |
| O8 | Şampiyonluk Maçı | Takım tasklarında kazanç +%25 |
| O9 | Film Festivali | İdeoloji tasklarında kazanç +%25 |
| O10 | Sıcak Hava Dalgası | Fiziksel tasklarda süre +%15, kayıp +%10 |
| O11 | Kitap Fuarı | Zihinsel tasklarda şans +%10 |
| O12 | Altın Yükselişi | Finansal tasklarda şans +%10 |
| O13 | Tapınak Yangını | Din tasklarında kayıp +%25 |
| O14 | Küme Düşme Hattı | Takım tasklarında kayıp +%25 |
| O15 | Gişe Fiyaskosu | İdeoloji tasklarında kayıp +%25 |
| O16 | Ulusal Spor Günü | Fiziksel tasklarda kazanç +%25 |
| O17 | Hackathon | Zihinsel tasklarda süre −%15 |
| O18 | Bayram İkramiyesi | Finansal tasklarda süre −%15 |
| O19 | Toplu Dua | Din tasklarında şans +%10 |
| O20 | Derbi Haftası | Takım tasklarında şans +%10 |
| O21 | Ödül Töreni | İdeoloji tasklarında şans +%10 |
| O22 | Deprem Tatbikatı | Tüm tasklarda süre +%10 |
| O23 | Ulusal Tatil | Tüm tasklarda süre −%10 |
| O24 | Enflasyon Raporu | Finansal tasklarda şans −%10 |
| O25 | Gece Hayatı | İdeoloji tasklarında kazanç +%25, Zihinsel tasklarda şans −%5 |
| O26 | Maraton Sabahı | Fiziksel tasklarda şans +%10, süre +%15 |
| O27 | Yapay Zekâ Devrimi | Zihinsel tasklarda kazanç +%25, Finansal tasklarda kayıp +%10 |
| O28 | Hasat Bayramı | Finansal ve Fiziksel tasklarda kazanç +%10 |
| O29 | Mezhep Tartışması | Din tasklarında şans −%10, İdeoloji tasklarında şans +%5 |
| O30 | Taraftar Olayları | Takım tasklarında şans −%10 |
| O31 | Sansür Yasası | İdeoloji tasklarında şans −%10 |
| O32 | Okul Tatili | Zihinsel tasklarda kayıp −%25 |
| O33 | Spor Sigortası | Fiziksel tasklarda kayıp −%25 |
| O34 | Devlet Teşviki | Finansal tasklarda kayıp −%25 |
| O35 | Hacca Gidiş | Din tasklarında süre −%15 |
| O36 | Kupa Finali | Takım tasklarında süre −%15 |
| O37 | Yıldız Oyuncu Ziyareti | İdeoloji tasklarında süre −%15 |
| O38 | Mutluluk Günü | Mutluluk veren tasklarda mutluluk +%25 |
| O39 | Kara Bulutlar | Mutluluk veren tasklarda mutluluk −%25 |
| O40 | Arkadaşlık Günü | Grup tasklarında şans +%10 |
| O41 | Dedikodu Fırtınası | Grup tasklarında şans −%10 |
| O42 | Kimlik Haftası | Din, Takım ve İdeoloji tasklarında kazanç +%10 |
| O43 | Beyin Fırtınası | Zihinsel ve Finansal tasklarda şans +%5 |
| O44 | Fitness Çılgınlığı | Fiziksel ve Takım tasklarında şans +%5 |
| O45 | Ruhani Uyanış | Din ve İdeoloji tasklarında şans +%5 |

## Büyük (10)

| # | Ad | Etki |
|---|---|---|
| B1 | Altın Çağ | Tüm tasklarda kazanç +%25 |
| B2 | Büyük Buhran | Tüm tasklarda kayıp +%25 |
| B3 | Zaman Bükülmesi | Tüm tasklarda süre −%20 |
| B4 | Kıyamet Provası | Tüm tasklarda şans −%10 |
| B5 | Şans Yıldızı | Tüm tasklarda şans +%10 |
| B6 | Büyük Derbi Günü | Takım tasklarında kazanç +%50; baskın takıma mensup olanlara +50 Mutluluk |
| B7 | Kutsal Tutulma | Din tasklarında kazanç +%50; baskın dine mensup olanlara +50 Mutluluk |
| B8 | Dünya Prömiyeri | İdeoloji tasklarında kazanç +%50; baskın ideolojiye mensup olanlara +50 Mutluluk |
| B9 | Cömert Bağışçı | Bugün tamamlanan her başarılı task +5 coin |
| B10 | Festival Ayı Açılışı | Seçimli eventte riskli seçeneklerin şansı +%25 |

## Kontrol için notlar

- Event etkileri task kartındaki hesaplara otomatik eklenir; oyuncu kartta "Bugün: Ekonomik Kriz −" gibi bir etiket görür.
- Büyük eventlerde baskın grup ödülü, o anki sıralamaya göre verilir.
