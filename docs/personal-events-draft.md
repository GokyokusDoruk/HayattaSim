# HayattaSim — Seçimli Event Taslağı

Durum: **kataloğa dönüştürüldü (görev 3.3).** 100 eventin tamamı tr + en olarak `packages/content/catalog/personal-events.json` dosyasındadır: çocukluk 30, yetişkinlik 25 + meslek 15 (her meslek 5), yaşlılık 30. Aşağıdaki tablolar ilk 51 taslaktır; asıl kaynak artık o dosyadır. Puanlar ×10 ölçektedir.

## Kurallar

- Günde bir kez, oyuncunun dönemine (ve varsa mesleğine) uygun eventlerden biri rastgele gelir. O gün kullanılmazsa yanar.
- Bir durum + **2 seçenek**. Sonuç anında çıkar.
- 🎲 = riskli seçenek: temel şans **%50**; seçeneğin kategorisindeki her beceri +%5; üst sınır %100. Kayıp = ödülün yarısı, mutluluk dahil (Doruk).
- ✅ = güvenli seçenek: kesin sonuç, daha küçük ödül.
- Dönem ve meslek bonusları burada da geçerli (yetişkinlikte kazanç +%50, yaşlılıkta kayıp −%50 …).
- Çocukluk eventlerinde yalnızca Fiziksel / Zihinsel / Finansal puan ve mutluluk vardır.

Kısaltmalar: Fiz = Fiziksel, Zih = Zihinsel, Fin = Finansal, Mut = Mutluluk.

## Çocukluk (1–10. gün)

| # | Durum | Seçenek 1 | Seçenek 2 |
|---|---|---|---|
| Ç1 | Parkta seninden büyük çocuklar seni yarışa çağırıyor. | Yarışa katıl 🎲 Fiz +120 / −60 | Kenardan izle ✅ Zih +30 |
| Ç2 | Annen markete gönderiyor, para üstü sende kalabilir. | Para üstünü kumbaraya at ✅ Fin +40 | Şeker al ✅ Mut +20 |
| Ç3 | Sınıfta öğretmen zor bir soru soruyor. | Parmak kaldır 🎲 Zih +120 / −60 | Arkadaşından fısıltıyla öğren ✅ Zih +30 |
| Ç4 | Bahçedeki ağacın tepesinde bir kedi mahsur kalmış. | Tırman ve kurtar 🎲 Fiz +120 / −60, +20 Mut | Bir büyüğe haber ver ✅ Mut +20 |
| Ç5 | Komşunun yaşlı amcası bahçesini sulayana harçlık veriyor. | Her gün sula 🎲 Fin +120 / −60 | Bir kere yardım et ✅ Fin +30 |
| Ç6 | Satranç kulübü yeni üye arıyor. | Turnuvaya yazıl 🎲 Zih +120 / −60 | Sadece izle ✅ Zih +30 |
| Ç7 | Okul gezisinde müzede kaybolup bir haritayla karşılaşıyorsun. | Haritayla yolu bul 🎲 Zih +120 / −60 | Görevliye sor ✅ Mut +20 |
| Ç8 | Mahallede eski oyuncak takası var. | En nadir oyuncağı pazarlıkla al 🎲 Fin +120 / −60 | Adil bir takas yap ✅ Fin +30 |
| Ç9 | Beden dersinde ip tırmanışı sırası sende. | Sonuna kadar tırman 🎲 Fiz +120 / −60 | Yarısında in ✅ Fiz +30 |
| Ç10 | Bayramda büyükler harçlık dağıtıyor. | Hepsini biriktir ✅ Fin +40 | Arkadaşlarına dondurma ısmarla ✅ Mut +20 |
| Ç11 | Bilim fuarı için proje seçmen gerekiyor. | Volkan maketi yap 🎲 Zih +120 / −60, +20 Mut | Hazır bir deney kopyala ✅ Zih +30 |
| Ç12 | Bisikletinin zinciri koptu. | Kendin tamir et 🎲 Zih +80 / −40, Fiz +40 / −20 | Babana götür ✅ Mut +10 |
| Ç13 | Limonata standına rakip açıldı. | Fiyatı düşür 🎲 Fin +120 / −60 | Rakiple ortak ol ✅ Fin +30, Mut +10 |
| Ç14 | Yüzme kursunda derin havuza geçme günü. | Atla 🎲 Fiz +120 / −60 | Bir hafta daha sığda kal ✅ Fiz +30 |
| Ç15 | Kütüphanede gizli bir köşe keşfettin. | Bütün gün orada oku 🎲 Zih +120 / −60 | Bir kitap ödünç al ✅ Zih +30 |

## Yetişkinlik (11–20. gün)

| # | Durum | Seçenek 1 | Seçenek 2 |
|---|---|---|---|
| Y1 | Bir arkadaşın iş ortaklığı teklif ediyor. | Kabul et 🎲 Fin +160 / −80 | Nazikçe reddet ✅ Mut +20 |
| Y2 | Şehirde bir maraton düzenleniyor. | Tam maratona yazıl 🎲 Fiz +160 / −80, +20 Mut | Eğlence koşusuna katıl ✅ Fiz +40 |
| Y3 | Ev sahibi kirayı artırmak istiyor. | Pazarlık et 🎲 Fin +160 / −80 | Kabul et ✅ Mut −10, Fin +0 |
| Y4 | {din} cemaati büyük bir tören hazırlıyor. | Töreni sen yönet 🎲 Din +160 / −80 | Gönüllü ol ✅ Din +40 |
| Y5 | {takım} derbiye çıkıyor, bilet karaborsada. | Pahalı bilete gir 🎲 Takım +160 / −80, Fin −40 (kesin) | Kafede izle ✅ Takım +40, Mut +10 |
| Y6 | {ideoloji} film kulübü senden bir konuşma istiyor. | Sahneye çık 🎲 İdeoloji +160 / −80 | Yazılı bir yazı gönder ✅ İdeoloji +40 |
| Y7 | İş yerinde terfi için sunum fırsatı. | Gece boyu hazırlan 🎲 Zih +160 / −80 | Standart bir sunum yap ✅ Zih +40 |
| Y8 | Kripto para haberi her yerde. | Birikimini yatır 🎲 Fin +200 / −100 | Hiç bulaşma ✅ Mut +10 |
| Y9 | Dağ kampı için arkadaşların seni çağırıyor. | Zirveye tırman 🎲 Fiz +160 / −80, +20 Mut | Kampta kal ✅ Mut +20 |
| Y10 | Ünlü bir profesör seminer veriyor, kontenjan az. | Soru sorarak dikkat çek 🎲 Zih +160 / −80 | Sadece not al ✅ Zih +40 |
| Y11 | {din} ile {ideoloji} çevresi arasında tartışma çıktı. | Arabulucu ol 🎲 Din +80 / −40, İdeoloji +80 / −40 | Tarafını savun ✅ Din +40 |
| Y12 | {takım} taraftar grubu yeni bir tezahürat arıyor. | Sen besteyi yap 🎲 Takım +160 / −80, +20 Mut | Ezberle ve söyle ✅ Takım +40 |
| Y13 | Spor salonunda kişisel rekor denemesi. | Ağırlığı artır 🎲 Fiz +160 / −80 | Formunu koru ✅ Fiz +40 |
| Y14 | Eski bir dostun borç istiyor. | Ver 🎲 Fin +120 / −120 (geri öderse faiziyle) | Veremem de ✅ Mut −10 |
| Y15 | Bir yarışma programına katılım daveti. | Katıl 🎲 Zih +160 / −80, +20 Mut | Evden izle ✅ Zih +20 |
| **Meslek** | | | |
| BY1 | (Beyaz Yaka) Şirket birleşmesi, departmanın riskte. | Yeni projeye gönüllü ol 🎲 Fin +200 / −100 | Sessiz kal ✅ Fin +40 |
| BY2 | (Beyaz Yaka) Patron hafta sonu mesai istiyor. | Kabul et 🎲 Fin +160 / −80, Mut −10 (kesin) | Aileyle vakit geçir ✅ Mut +30 |
| SN1 | (Sanatçı) Bir galeri sergi açmanı teklif ediyor. | Tüm eserlerini sergile 🎲 Zih +200 / −100, +20 Mut | Tek eserle katıl ✅ Zih +40 |
| SN2 | (Sanatçı) İlham perin kaçtı. | Uzun bir yolculuğa çık 🎲 Zih +160 / −80, Fin −40 (kesin) | Evde dene ✅ Zih +20 |
| İŞ1 | (İşçi) Fabrikada fazla mesai fırsatı. | İki vardiya çalış 🎲 Fiz +160 / −80, Fin +40 (kesin) | Normal vardiya ✅ Fiz +40 |
| İŞ2 | (İşçi) Sendika seçimlerinde aday olman isteniyor. | Aday ol 🎲 İdeoloji +160 / −80 | Oy vermekle yetin ✅ İdeoloji +40 |

## Yaşlılık (21. gün ve sonrası)

| # | Durum | Seçenek 1 | Seçenek 2 |
|---|---|---|---|
| L1 | Torunun bisiklet öğretmeni seni istiyor. | Bisiklete sen bin 🎲 Fiz +120 / −60, +30 Mut | Kenardan destek ol ✅ Mut +30 |
| L2 | Emeklilik ikramiyen hesabına yattı. | Gayrimenkule yatır 🎲 Fin +200 / −100 | Bankada tut ✅ Fin +40 |
| L3 | Mahalle kahvesinde tavla turnuvası. | Şampiyonluğa oyna 🎲 Zih +160 / −80, +20 Mut | Dostluk maçı yap ✅ Mut +20 |
| L4 | Gençler senden {din} geleneklerini öğrenmek istiyor. | Ders ver 🎲 Din +160 / −80 | Bir hikâye anlat ✅ Din +40 |
| L5 | {takım} eski efsanelerini anıyor, sen de davetlisin. | Konuşma yap 🎲 Takım +160 / −80, +20 Mut | Tribünden alkışla ✅ Takım +40 |
| L6 | Anılarını kitap yapma fikri. | Yaz ve yayımla 🎲 Zih +160 / −80, Fin +40 / −20 | Defterde tut ✅ Mut +20 |
| L7 | Doktor her sabah yürüyüş öneriyor. | 10 km'ye çıkar 🎲 Fiz +160 / −80 | Kısa tur ✅ Fiz +40 |
| L8 | Eski işyerinden danışmanlık teklifi. | Kabul et 🎲 Fin +160 / −80 | Emekliliğin tadını çıkar ✅ Mut +30 |
| L9 | {ideoloji} sinema derneği onur ödülü vermek istiyor. | Kabul konuşması yap 🎲 İdeoloji +160 / −80, +20 Mut | Ödülü postayla iste ✅ İdeoloji +40 |
| L10 | Bahçende dev bir kabak yetişti, fuar var. | Fuara katıl 🎲 Fin +120 / −60, +20 Mut | Komşulara dağıt ✅ Mut +30 |
| L11 | Torunların bilgisayar oyunu öğretmek istiyor. | Onları yenmeye çalış 🎲 Zih +120 / −60, +20 Mut | İzle ✅ Mut +20 |
| L12 | Yıllar sonra eski bir aşk mektubu buldun. | Sahibini ara 🎲 Mut +60 / −30 | Kutusuna geri koy ✅ Mut +10 |
| L13 | {din} hac kafilesine son çağrı. | Katıl 🎲 Din +200 / −100, Fiz −40 (kesin) | Evden dua et ✅ Din +40 |
| L14 | Yerel gazete seninle röportaj istiyor. | Hayat dersleri ver 🎲 Zih +120 / −60, +20 Mut | Kısa tut ✅ Mut +10 |
| L15 | Komşular apartman yönetimini sana teklif ediyor. | Yöneticiliği al 🎲 Fin +120 / −60, İdeoloji +40 / −20 | Teşekkür et ✅ Mut +10 |

## Kontrol için notlar

- Riskli ödüller kabaca bir Orta task (80–160) seviyesinde; güvenli seçenekler küçük.
- "Fin −40 (kesin)" gibi ifadeler: seçeneği seçince sonuçtan bağımsız ödenen bedel.
- Kalan 49 event aynı tarzda yazıldı (görev 3.3); kararlar open-decisions T11'de.
- Daha önce çıkmış seçimli event yine rastgele çıkabilir (Doruk).
