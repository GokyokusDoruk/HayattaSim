# Yetenek listesi

Açma ve geliştirme (++) maliyetleri ilgili kategorinin kendi puanından ödenir; harcanan puan geri gelmez. Maliyetler `packages/shared/src/game-config.ts` içindeki `SKILL_LEVEL_COST` ve `SKILL_UPGRADE_COST` dizilerindedir (sıra: 1., 2., 3., 4. yetenek).

| Kategori | Dal | Yetenek | Etkisi | Açma | Geliştirilmiş (++) | Geliştirme |
|---|---|---|---|---|---|---|
| Fiziksel | Güç | Kaslı | Fiziksel İş Başarı Oranı +%5 | 250 | Kaslı++ (Fiziksel İş Başarı Oranı +%10) | 400 |
| Fiziksel | Güç | Kondisyon Yüklenmesi | Fiziksel İş Başarı Oranı +%5; Fiziksel İş Kazancı +%25 | 1000 | Kondisyon Yüklenmesi++ (Fiziksel İş Başarı Oranı +%10; Fiziksel İş Kazancı +%40) | 1250 |
| Fiziksel | Güç | Taş Gibi | Fiziksel İş Başarı Oranı +%5; Tüm İşlerde Kazanç +%10 | 2000 | Taş Gibi++ (Fiziksel İş Başarı Oranı +%10; Tüm İşlerde Kazanç +%15) | 3000 |
| Fiziksel | Sağlık | Dengeli Beslenme | Fiziksel İş Başarı Oranı +%5 | 250 | Dengeli Beslenme++ (Fiziksel İş Başarı Oranı +%10) | 400 |
| Fiziksel | Sağlık | Hızlı Rehabilitasyon | Fiziksel İş Başarı Oranı +%5; Fiziksel İş Süresi −%10 | 1000 | Hızlı Rehabilitasyon++ (Fiziksel İş Başarı Oranı +%10; Fiziksel İş Süresi −%15) | 1250 |
| Fiziksel | Sağlık | Hasta Olmaz | Fiziksel İş Başarı Oranı +%5; Tüm İşlerde Süre −%10 | 2000 | Hasta Olmaz++ (Fiziksel İş Başarı Oranı +%10; Tüm İşlerde Süre −%15) | 3000 |
| Fiziksel | Karizma | Yakışıklı & Güzel | Fiziksel İş Başarı Oranı +%5 | 250 | Yakışıklı & Güzel++ (Fiziksel İş Başarı Oranı +%10) | 400 |
| Fiziksel | Karizma | Etkileyici | Fiziksel İş Başarı Oranı +%5; Fiziksel İş Kaybı −%25 | 1000 | Etkileyici++ (Fiziksel İş Başarı Oranı +%10; Fiziksel İş Kaybı −%40) | 1250 |
| Fiziksel | Karizma | Baştan Çıkartıcı | Fiziksel İş Başarı Oranı +%5; Tüm İşlerde Kayıp −%10 | 2000 | Baştan Çıkartıcı++ (Fiziksel İş Başarı Oranı +%10; Tüm İşlerde Kayıp −%15) | 3000 |
| Zihinsel | Eğitmen | Kitap Kurdu | Zihinsel İş Başarı Oranı +%5 | 250 | Kitap Kurdu++ (Zihinsel İş Başarı Oranı +%10) | 400 |
| Zihinsel | Eğitmen | Kütüphaneci | Zihinsel İş Başarı Oranı +%5; Zihinsel İş Kazancı +%25 | 1000 | Kütüphaneci++ (Zihinsel İş Başarı Oranı +%10; Zihinsel İş Kazancı +%40) | 1250 |
| Zihinsel | Eğitmen | Öğretmen | Zihinsel İş Başarı Oranı +%5; Tüm İşlerde Kazanç +%10 | 2000 | Öğretmen++ (Zihinsel İş Başarı Oranı +%10; Tüm İşlerde Kazanç +%15) | 3000 |
| Zihinsel | Zeka | Yaratıcılık | Zihinsel İş Başarı Oranı +%5 | 250 | Yaratıcılık++ (Zihinsel İş Başarı Oranı +%10) | 400 |
| Zihinsel | Zeka | Odaklanma | Zihinsel İş Başarı Oranı +%5; Zihinsel İş Süresi −%10 | 1000 | Odaklanma++ (Zihinsel İş Başarı Oranı +%10; Zihinsel İş Süresi −%15) | 1250 |
| Zihinsel | Zeka | Hızlı Öğrenme | Zihinsel İş Başarı Oranı +%5; Tüm İşlerde Süre −%10 | 2000 | Hızlı Öğrenme++ (Zihinsel İş Başarı Oranı +%10; Tüm İşlerde Süre −%15) | 3000 |
| Zihinsel | Akademik | İnek Öğrenci | Zihinsel İş Başarı Oranı +%5 | 250 | İnek Öğrenci++ (Zihinsel İş Başarı Oranı +%10) | 400 |
| Zihinsel | Akademik | Problem Çözme | Zihinsel İş Başarı Oranı +%5; Zihinsel İş Kaybı −%25 | 1000 | Problem Çözme++ (Zihinsel İş Başarı Oranı +%10; Zihinsel İş Kaybı −%40) | 1250 |
| Zihinsel | Akademik | Profesör | Zihinsel İş Başarı Oranı +%5; Tüm İşlerde Kayıp −%10 | 2000 | Profesör++ (Zihinsel İş Başarı Oranı +%10; Tüm İşlerde Kayıp −%15) | 3000 |
| Finansal | Ekonomi | Bütçe Oluşturma | Finansal İş Başarı Oranı +%5 | 250 | Bütçe Oluşturma++ (Finansal İş Başarı Oranı +%10) | 400 |
| Finansal | Ekonomi | Finansal Okuryazarlık | Finansal İş Başarı Oranı +%5; Finansal İş Kazancı +%25 | 1000 | Finansal Okuryazarlık++ (Finansal İş Başarı Oranı +%10; Finansal İş Kazancı +%40) | 1250 |
| Finansal | Ekonomi | Kriz Yönetimi | Finansal İş Başarı Oranı +%5; Tüm İşlerde Kazanç +%10 | 2000 | Kriz Yönetimi++ (Finansal İş Başarı Oranı +%10; Tüm İşlerde Kazanç +%15) | 3000 |
| Finansal | Yatırım | Piyasayı Okumak | Finansal İş Başarı Oranı +%5 | 250 | Piyasayı Okumak++ (Finansal İş Başarı Oranı +%10) | 400 |
| Finansal | Yatırım | Girişim | Finansal İş Başarı Oranı +%5; Finansal İş Süresi −%10 | 1000 | Girişim++ (Finansal İş Başarı Oranı +%10; Finansal İş Süresi −%15) | 1250 |
| Finansal | Yatırım | StartUp | Finansal İş Başarı Oranı +%5; Tüm İşlerde Süre −%10 | 2000 | StartUp++ (Finansal İş Başarı Oranı +%10; Tüm İşlerde Süre −%15) | 3000 |
| Finansal | Ticaret | Tasarruf | Finansal İş Başarı Oranı +%5 | 250 | Tasarruf++ (Finansal İş Başarı Oranı +%10) | 400 |
| Finansal | Ticaret | Pazarlık | Finansal İş Başarı Oranı +%5; Finansal İş Kaybı −%25 | 1000 | Pazarlık++ (Finansal İş Başarı Oranı +%10; Finansal İş Kaybı −%40) | 1250 |
| Finansal | Ticaret | Risk Sever | Finansal İş Başarı Oranı +%5; Tüm İşlerde Kayıp −%10 | 2000 | Risk Sever++ (Finansal İş Başarı Oranı +%10; Tüm İşlerde Kayıp −%15) | 3000 |
| Din | Din | İnanç | Din İş Başarı Oranı +%5 | 250 | İnanç++ (Din İş Başarı Oranı +%10) | 400 |
| Din | Din | İbadet | Din İş Başarı Oranı +%5; Din İş Süresi −%10 | 1000 | İbadet++ (Din İş Başarı Oranı +%10; Din İş Süresi −%15) | 1250 |
| Din | Din | Mistik | Din İş Başarı Oranı +%5; Din İş Kaybı −%25 | 2000 | Mistik++ (Din İş Başarı Oranı +%10; Din İş Kaybı −%40) | 3000 |
| Din | Din | Avatar | Din İş Başarı Oranı +%5; Tüm İşlerde Kazanç +%10 | 3500 | Avatar++ (Din İş Başarı Oranı +%10; Tüm İşlerde Kazanç +%15) | 4500 |
| Takım | Fanatizm | Acemi | Takım İş Başarı Oranı +%5 | 250 | Acemi++ (Takım İş Başarı Oranı +%10) | 400 |
| Takım | Fanatizm | Amigo | Takım İş Başarı Oranı +%5; Takım İş Kaybı −%25 | 1000 | Amigo++ (Takım İş Başarı Oranı +%10; Takım İş Kaybı −%40) | 1250 |
| Takım | Fanatizm | Takım Kaptanı | Takım İş Başarı Oranı +%5; Takım İş Kazancı +%25 | 2000 | Takım Kaptanı++ (Takım İş Başarı Oranı +%10; Takım İş Kazancı +%40) | 3000 |
| Takım | Fanatizm | Klüp İkonu | Takım İş Başarı Oranı +%5; Tüm İşlerde Süre −%10 | 3500 | Klüp İkonu++ (Takım İş Başarı Oranı +%10; Tüm İşlerde Süre −%15) | 4500 |
| İdeoloji | Fikir | Manifesto | İdeoloji İş Başarı Oranı +%5 | 250 | Manifesto++ (İdeoloji İş Başarı Oranı +%10) | 400 |
| İdeoloji | Fikir | Radikal | İdeoloji İş Başarı Oranı +%5; İdeoloji İş Kazancı +%25 | 1000 | Radikal++ (İdeoloji İş Başarı Oranı +%10; İdeoloji İş Kazancı +%40) | 1250 |
| İdeoloji | Fikir | Doktrin Ustası | İdeoloji İş Başarı Oranı +%5; İdeoloji İş Süresi −%10 | 2000 | Doktrin Ustası++ (İdeoloji İş Başarı Oranı +%10; İdeoloji İş Süresi −%15) | 3000 |
| İdeoloji | Fikir | Supreme Leader | İdeoloji İş Başarı Oranı +%5; Tüm İşlerde Kayıp −%10 | 3500 | Supreme Leader++ (İdeoloji İş Başarı Oranı +%10; Tüm İşlerde Kayıp −%15) | 4500 |

Bir dalı baştan sona açmak: ilk üç yetenek 3250 puan; Din, Takım ve İdeoloji dallarında dördüncü yetenekle 6750 puan. Hepsini geliştirmek ayrıca 4650 (dört yetenekte 9150) puan tutar.
