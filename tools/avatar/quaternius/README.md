# Quaternius karakterleri + oyun kıyafetleri

Oyundaki 3B karakter: **Quaternius Universal Base Characters** (CC0) gövdesi ve saçları, üstüne oyunun
MakeHuman (CC0) kıyafetleri, animasyonlar **Quaternius Universal Animation Library** (CC0).
`fit.py` kıyafetleri gövdeye oturtur ve uygulamanın kullandığı üç dosyayı üretir:

| Dosya                                  | İçerik                                                                        |
| -------------------------------------- | ----------------------------------------------------------------------------- |
| `avatar_male.glb`, `avatar_female.glb` | gövde, gözler, kaşlar, saçlar (`hair_*`), 20 kıyafet (`cloth_*`), tek iskelet |
| `animations.glb`                       | yalnız iskelet + kullanılan klipler (Idle, Jog, Idle_Talking, Walk, ...)      |
| `reports/avatar_*.report.json`         | kıyafet başına taşma ölçümü                                                   |

## Çalıştırma

Blender gerekmez; Python 3 + `numpy scipy pygltflib pillow` yeter.

```bash
UAL2="<UAL2_Standard.glb>" python fit.py "<Universal Base Characters[Standard] klasörü>" "<UAL1_Standard.glb>" <çıktı> [male|female]
cp <çıktı>/avatar_*.glb <çıktı>/animations.glb ../../../apps/mobile/assets/avatars/
```

Kaynak kıyafetler `apps/mobile/assets/avatars/outfit_<cinsiyet>_adulthood.glb` dosyasından okunur.

## Kıyafetler nasıl oturtuluyor

1. **Kaynak eklemler:** MakeHuman dosyalarında iskelet ağın ~0.8 m altına kaydedilmiş (kadın kıyafeti
   erkek iskeletiyle). Eski kurulumda kıyafetlerin kaymasının sebebi bu. Gerçek eklemler, kemik
   ağırlıklarının %50/%50 geçtiği halkaların merkezinden bulunur.
2. **İskelet üzerinden aktarım:** her kemik için eklem → çocuk eklem ekseniyle bir çerçeve kurulur; köşe
   kaynak çerçeveden Quaternius çerçevesine (kemik boyu ve omuz/kalça genişliği oranında) taşınır.
   A-duruşu T-duruşuna böyle döner.
3. **Yüzeye oturtma:** gövdeye işaretli mesafe ölçülür; içeri giren kumaş en az `clear` kadar dışarı
   itilir, gövdeye yakın ama boşlukta kalan kumaş gövdeye çekilir. Ardından iki yönlü kesin kontrol:
   kumaş köşesi derinin altındaysa ve deri (kaslı omuz gibi) kumaş köşelerinin arasından çıkıyorsa
   kumaş itilir. Yer değiştirme örgüde yumuşatılır.
4. **Kemik ağırlıkları:** gövdeye yakın kumaş ağırlığı en yakın gövde üçgeninden alır, böylece
   animasyonda deriyle birlikte hareket eder ve kaymaz. Uzak kısımlar (cüppe eteği, şapka kenarı)
   kaynağın ağırlıklarını kemik adıyla eşleyerek kullanır.
5. **Katmanlar:** ayakkabı < pantolon < üst giysi; dıştaki parça içtekinin en az 4 mm dışına itilir.
6. **Örtü maskesi:** her gövde köşesinde (ve pantolon/ayakkabı köşelerinde) onu tamamen örten
   kıyafetlerin bitleri `_COVER` özniteliğinde saklanır. Uygulama giyilen kıyafetin örttüğü üçgenleri
   çizmez, bu yüzden hareket sırasında deri ya da alttaki giysi kumaşın içinden çıkamaz.
7. **Taşma testi:** animasyon kütüphanesinden zorlu karelerde (koşu, yürüme, diz çökme, konuşma...)
   kıyafet köşesi kendi deri noktasının arkasına düşüyorsa o bölgede boşluk artırılıp yeniden oturtulur.

## Uygulama tarafı

- `apps/mobile/src/character/character-model.tsx`: modeli yükler, ten rengini boyar (gri iç çamaşırı
  korunur), örtü maskesini uygular, saçı seçer (yumuşak şapka altında kısa saç; kask/maske saçı gizler).
- `apps/mobile/src/character/avatar-actions.ts`: iş animasyonu → klip. Kütüphanede karşılığı olmayan
  hareketlerde (düşünme, para sayma, futbol, bayrak, ibadet) ilgili uzuvlar prosedürel pozdan gelir.
- Yaş dönemi: tek yetişkin gövde; çocukta kafa büyütülür, yaşlıda saç kırlaşır ve hafif kambur durur.

Bilinen sınır: paketlerde çocuk gövdesi yok; çocuk ve genç, küçültülmüş yetişkin gövdesidir.
