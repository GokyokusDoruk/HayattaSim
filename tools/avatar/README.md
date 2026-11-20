# Avatar üretimi

Oyundaki 3B karakterler (cinsiyet × 5 yaş dönemi = 10 gövde) ve onlara giydirilen kıyafet parçaları
bu araçla üretilir. Hepsi **CC0 (telifsiz)** MakeHuman varlıklarından, Blender + MPFB ile elde edilir.

## Gerekenler

- Blender 4.5 (komut satırı, `--background`)
- MPFB2 eklentisi 2.0.18 (`bl_ext.user_default.mpfb`) ve MakeHuman CC0 varlık paketleri
  (skins, hair, eyes, eyebrows, eyelashes, clothes, rig) — MPFB'nin `data` klasörüne açılır.

## Çalıştırma

```bash
blender --background --python tools/avatar/build_avatar.py -- <çıktı-klasörü> [dönemler] [cinsiyetler]
# örnek: yalnız yetişkin kadın
blender --background --python tools/avatar/build_avatar.py -- out adulthood female
```

Ortam değişkenleri: `AVATAR_QA=1` kontak sayfaları (`qa/*.png`, kırmızı gövde / mavi kıyafet),
`AVATAR_DEBUG=1` taşan köşelerin kemik dökümü.

Çıktı: `body_<cinsiyet>_<dönem>.glb`, `outfit_<cinsiyet>_<dönem>.glb`, `outfit_*.report.json`.
Üretilen dosyalar `apps/mobile/assets/avatars/` içine kopyalanır.

## Kıyafetler gövdeye nasıl oturtulur

1. Her parça MakeHuman'ın `.mhclo` uydurmasıyla o gövdeye uydurulur (gövde sadeleştirilmeden önce).
2. Kalçanın altındaki köşelerin kemik ağırlıkları en yakın gövde yüzeyinden kopyalanır; kıyafet bacakta
   gövdeyle aynı eğilir. Az köşeli parçalar sıklaştırılır (diz gibi eklemlerde gövde dışarı taşmasın).
3. **Taşma testi:** dinlenme, koşma ve diz çökme pozlarında her gövde köşesinden dışa ışın atılır;
   kıyafetin altında kalmayan köşelerin oranı ölçülür. Taşıyorsa yalnız taşan bölge 3 mm adımlarla
   (en çok 12 mm) dışa itilir. Kol ve el köşeleri sayılmaz (pozlarda ellerin bacağa girmesi kıyafetten
   bağımsızdır); uzun saç kıyafetin üstüne düşebilir.
4. Cüppe ve tunik bacak hareketini kısıtlar (`LONG_LEG_SCALE`); uygulama aynı oranı uygular.
5. Yumuşak şapkalar (fötr, kasket, bere) için saçın şapka altında kalan kısmı kırpılmış sürümü
   (`hair_<parça>`) üretilir; kask, kapüşon ve maske saçı gizler.

Sonuç `*.report.json` dosyasındadır. Bilinen sınır: kadın gövdelerinde pantolon, takım elbise ve cüppede
zorlu pozlarda %4–11 oranında küçük taşma kalabilir; kask, kapüşon ve maske ölçümleri yüz açıklığı yüzünden
gerçeği yansıtmaz (görsel kontrol gerekir).

## Uygulama tarafı

`apps/mobile/src/character/avatar-garments.ts` aksesuar stilini parçaya eşler,
`character-model.tsx` gövde + kıyafet kümesini yükleyip kıyafetleri aynı iskelete bağlar.
Eşlemesi olmayan stiller (taç, hale, vizör, küpe, yüzük) kodla çizilir.
