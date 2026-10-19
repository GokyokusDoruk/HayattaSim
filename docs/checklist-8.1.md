# Görev 8.1 kontrol listesi

Hesap silme, hız sınırlama, hata ekranları ve erişilebilirlik turu. Her madde ya otomatik testle ya
da web denemesiyle (Expo web + Playwright, ekran görüntüleri `screenshots/8.1`) denendi.
Varsayılanlar open-decisions T33'te.

## Hesap silme

- [x] Ana sayfada "Hesabım" düğmesi (karakter oluşturma ekranından kaldırıldı, T34e); hesap sayfası ad, e-posta,
      çıkış ve "Hesabı sil" bölümünü gösterir (`account.png`).
- [x] Silmek için şifre yazılır ve ayrıca "Evet, kalıcı olarak sil" onayı istenir
      (`account-confirm.png`). Şifre boşsa "Onay için şifreni yaz.", yanlışsa "Şifre hatalı."
- [x] `POST /me/delete` hesabı ve bağlı her şeyi siler: karakterler, puanlar, tasklar, görevler,
      arkadaşlıklar, engeller, mesajlar, oturumlar, coin defteri (`accounts.db.test.ts`).
- [x] Silinen hesabın 15 dakikalık erişim belirteci hemen geçersiz olur; yenileme ve giriş
      çalışmaz. Aynı e-postayla ve aynı karakter adıyla yeniden kayıt olunabilir.
- [x] Sıralama arşivindeki satır (karakter adı ve puan) kalır.
- [x] Arkadaşlıklar silinir: arkadaşların listesinden de çıkar.
- [x] Kurduğu grup sohbeti dağılır (okunur, yazılamaz); bire bir sohbetler silinir; üye olduğu
      başkasının grubu sürer.
- [x] Bekleyen (lobi) grup taskı herkes için iptal olur; başlamış grup taskı başka bir üyeye geçer,
      diğer üyelerin taskı sürer.
- [x] Silme bitince uygulama giriş ekranına döner (web denemesi).

## Hız sınırlama

- [x] Sabit pencereli sayaç, sınır aşılınca 429 `RATE_LIMITED`, `Retry-After` başlığı ve
      `retryAfterSeconds` (`rate-limit.test.ts`).
- [x] Girişte ve kayıtta adres başına sınır yok (Doruk, T33).
- [x] Aynı e-postayla üst üste 3 hatalı şifre: giriş 15 dakika kapanır (doğru şifre de kabul
      edilmez), ekranda "3 kez hatalı şifre girdin. 15 dakika sonra tekrar giriş yapabilirsin."
      (`login-locked.png`, `login-attempts.test.ts`). Doğru şifre sayacı sıfırlar.
- [x] "Şifremi unuttum": e-postaya şifre sıfırlama bağlantısı gider (`forgot-sent.png`); bağlantı
      30 dakika geçerli ve bir kez kullanılır, aynı hesaba dakikada bir e-posta. Yeni şifre
      kaydedilince oturum açılır, eski şifre ve diğer cihazlardaki oturumlar geçmez
      (`reset-password.png`, `auth.db.test.ts`). Bozuk bağlantıda "Bu bağlantı geçersiz ya da
      süresi dolmuş." ve "Yeni bağlantı iste".
- [x] Arkadaşlık isteği: hesap başına saatte 20. Mesaj şikâyeti: hesap başına saatte 10.
      Hesap silme denemesi: hesap başına 15 dakikada 5.
- [x] Sohbet mesajı sınırı (dakikada 20) olduğu gibi kaldı.
- [x] Testlerde `RATE_LIMIT=off` ile kapalı; varsayılan açık (`config.test.ts`).

## Hata ekranları

- [x] Bir ekran beklenmedik bir hatayla çökerse "Bir şeyler ters gitti" ekranı ve "Tekrar dene"
      düğmesi çıkar (`error-screen.png`; deneme için geçici olarak çöken bir sayfa eklenip
      kaldırıldı).
- [x] Sunucuya ulaşılamazsa karakter yüklenirken "Tekrar dene" ekranı (önceden vardı).
- [x] Her bölüm sunucu hatasını kendi dilinde gösterir; yeni `RATE_LIMITED` kodu arkadaşlık,
      sohbet ve hesap sayfasında, `LOGIN_LOCKED` giriş ekranında çevrilir.

## Erişilebilirlik turu

- [x] Bütün dokunulabilir öğelerin rolü var (düğme, onay kutusu, seçenek, uyarı); taranan 19
      `Pressable`in hepsinde.
- [x] Tek seçimli seçenekler (meslek, avatar, task kategorisi, grup taskı şablonu, dil) seçili
      durumu `checked` olarak bildirir.
- [x] Ekran ve bölüm başlıkları `header` rolünde (15 başlık); web denemesinde giriş ekranının
      erişilebilirlik ağacı: başlık, dil seçenekleri, etiketli metin kutuları, düğme, bağlantı.
- [x] Metin kutularının hepsinde etiket var (form alanları ve sohbet kutusu).
- [x] Hata metinleri `alert` rolünde; anlık bildirim kartları kibarca duyurulur ve "Kapatmak için
      dokun" ipucu verir.
- [x] Avatarlar ekran okuyucuya hayvan adıyla okunur (ör. "Arı").
- [x] Düğmeler en az 46 px yüksek; seçenek çiplerinin dokunma alanı 4 px genişletildi (~44 px).
- [x] Renk karşıtlığı: ana metin #11181c, ikincil metin #60646c (beyazda ~5,9:1), hata #ce2c31
      (~4,9:1); hepsi WCAG AA (4,5:1) üstünde.
- [ ] iPhone'da VoiceOver ile deneme: 8.3'te telefonda yapılacak.
