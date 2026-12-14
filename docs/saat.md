# Saat kumandası (Gadgetbridge)

Antrenman sırasında telefona bakmadan saatten devam etmek için. Saatin müzik ekranında
SuperGym "çalan şarkı" gibi görünür:

| Durum | Saatte üst satır | Alt satır |
| --- | --- | --- |
| Set sırası | `Bench Press · Set 2/4` | `60 kg × 8` |
| Dinlenme | `Dinlenme · bitiş 14:32` | `Sıradaki: Bench Press · 60 kg × 8` |

| Saatteki düğme | Ne yapar |
| --- | --- |
| Oynat / duraklat | Seti tamamlar (kutulardaki kilo ve tekrarla); dinlenmedeyse dinlenmeyi bitirir |
| Sonraki şarkı | Kiloyu artırır (hareketin artış miktarı kadar, varsayılan 2,5 kg; kardiyoda süre +1 dk) |
| Önceki şarkı | Kiloyu azaltır |
| Ses + / − | Telefonun sesini değiştirir (Gadgetbridge böyle yapıyor; SuperGym'e gelmez) |

Dinlenme bitince "Dinlenme bitti" bildirimi gelir; Gadgetbridge bunu saate gönderir ve saat titrer.

Hedeflenen saat: Redmi Watch 3 Active (henüz saatin kendisinde denenmedi). Gadgetbridge'in müzik
ekranını desteklediği başka saatlerde de aynı şekilde çalışması beklenir.

## Neden Gadgetbridge?

Redmi Watch 3 Active'e başka uygulama kurulamıyor; Mi Fitness de dışarıdan bilgi almıyor.
[Gadgetbridge](https://gadgetbridge.org) saati Mi Fitness yerine telefona bağlayan açık kaynak
bir uygulama. Saatin müzik ekranına telefonda "çalan" medyanın başlığını gönderir, saatin müzik
düğmelerini de telefona iletir. SuperGym bu yolu kullanır.

Bilmen gerekenler:

- **Aynı anda tek uygulama:** saat ya Mi Fitness'a ya Gadgetbridge'e bağlı olur. Gadgetbridge'e
  geçince saat yüzü indirme, saat güncellemesi gibi Mi Fitness özellikleri olmaz. Adım,
  nabız, uyku verisi Gadgetbridge'de tutulur (Mi Fitness'a gitmez).
- **Deneme düzeyinde destek:** Gadgetbridge Redmi Watch 3 Active'i "deneysel" olarak destekliyor.
- **Müzik çakışması:** saatin müzik ekranı aynı anda tek oturumu gösterir. SuperGym kumandası
  açıkken telefonda Spotify vb. çalıyorsa saatin düğmeleri SuperGym'e gelir; o şarkıyı saatten
  değiştiremezsin. Diğer uygulama şarkı değiştirdiğinde saatte bir süre onun adı görünebilir;
  SuperGym'de bir sonraki değişiklikte (set, kilo, dinlenme) yine SuperGym görünür.

## Kurulum

1. **Gadgetbridge'i kur:** F-Droid'den ya da Gadgetbridge'in sitesindeki bağlantıdan (Play Store'da
   resmi sürümü yok).
2. **Eşleştirme anahtarı (auth key):** bu saat, Gadgetbridge'e ilk bağlanırken gizli bir anahtar
   ister. Anahtar, saat Mi Fitness ile eşleştirilince oluşur. Nasıl alınacağı Gadgetbridge'in
   sitesinde, Xiaomi saatleri sayfasında anlatılıyor
   ([gadgetbridge.org › Xiaomi](https://gadgetbridge.org/basics/topics/xiaomi-protobuf/)); yöntem
   Mi Fitness sürümüne göre değişebildiği için güncel adımlara oradan bak.
3. **Saati Gadgetbridge'e bağla:** anahtarı aldıktan sonra Mi Fitness'ta saatin eşleşmesini kaldır
   (ya da Mi Fitness'ı kapat), Gadgetbridge'de "+" ile saati bul, üzerine uzun basıp anahtarı gir,
   eşleştir.
4. **Gadgetbridge izinleri:** bildirim erişimi (Ayarlar › Bildirim erişimi › Gadgetbridge). Müzik
   bilgisini de bu izinle okur.
5. **SuperGym:** Plan › Saat kumandası › "Antrenmanı saatte göster"i aç. Bildirim izni istenir;
   ver (saat bilgiyi bu bildirimden alır).
6. **Dene:** bugünün antrenmanına bir program ya da hareket ekle; saatte müzik ekranını aç.

## Kullanım notları

- Yalnızca **bugünün** antrenmanı ve içinde en az bir hareket varken çalışır; telefonda başka bir
  günü açmış olsan da saat bugünün seçili hareketine bakar.
- **Tekrar sayısı** saatten değiştirilemez: telefondaki kutuda ne yazıyorsa o (önerili ya da
  son setle dolu gelir). Isınma seti ve RPE de telefondan girilir.
- Telefondaki kutuda kiloyu değiştirirsen saat de güncellenir; saatten değiştirirsen telefondaki
  kutu da değişir.
- Saatte sayaç saniye saniye ilerlemez (saat yalnızca gelen metni gösterir); bu yüzden
  dinlenmenin bitiş saati yazılır.
- Kumanda açıkken telefonda "Saat kumandası" bildirimi durur. Kilit ekranından da aynı üç düğme
  (Kilo −, Seti tamamla / Dinlenmeyi bitir, Kilo +) kullanılabilir.
- Uygulamayı son kullanılanlardan kaydırıp kapatırsan kumanda da kapanır.

## Çalışmazsa

| Belirti | Bak |
| --- | --- |
| Saatte hiçbir şey görünmüyor | Gadgetbridge bağlı mı; Gadgetbridge'in bildirim erişimi var mı; SuperGym'in bildirim izni var mı; Gadgetbridge'in uygulama listesinde SuperGym engelli mi? |
| Saatte başka bir şarkı görünüyor | Telefonda başka bir medya çalıyor; SuperGym'de bir şeyi değiştir (kilo +/−) ya da diğer uygulamayı durdur. |
| Düğmeler SuperGym'e gelmiyor | Pil tasarrufu SuperGym'i durduruyor olabilir: Ayarlar › Uygulamalar › SuperGym › Pil › "Kısıtlama yok". |

Nasıl çalıştığı (geliştirici için): [android.md](android.md#saat-kumandası).
