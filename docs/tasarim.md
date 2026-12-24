# Tasarım: Liste

Arayüzün tasarım dili **Liste**: sıcak, yumuşak ve düz. Bütün antrenman tek sayfada
durur; her hareket bir kart, her set bir satırdır. Önceki tasarımın (Ritim: koyu zemin,
halkalar) yerine geçti. Kod tarafındaki tek kaynak `web/src/style.css` ve aşağıdaki
bileşenlerdir.

## Renkler

Tanım: `web/src/style.css` (`@theme`). Tailwind sınıfı olarak kullanılır
(`bg-ink`, `text-muted`, `bg-coral` …). Adlar kod boyunca aynı kalsın diye önceki
tasarımdan korunmuştur; `ink` artık açık zemindir.

| Ad | Değer | Kullanım |
| --- | --- | --- |
| `ink` | `#fff6ef` | Zemin; koyu düğmenin üzerindeki yazı |
| `surface` | `#ffffff` | Kartlar, menü, açık karttaki kutular |
| `line` | `#ffe3d1` | Açık (seçili) kart, ikincil düğme, çubukların boş kısmı, çizgiler |
| `text` | `#43261f` | Metin; seçili süzgeç zemini |
| `muted` | `#83594c` | İkincil metin |
| `coral` | `#c9451c` | **Efor**: birincil düğme, tamamlanan set, vurgu. Üzerindeki yazı beyaz ya da `ink`. |
| `mint` | `#1f7a6c` | **Dinlenme** ekranı, ısınma setleri, vücut ağırlığı grafiği |
| `lav` | `#7a4fa3` | Süperset, hareket notu |
| `sun` | `#8f5600` | Uyarı, "PR", Puanla. Dolu yıldız `#e39a1b`. |

Dinlenme ekranının zemini ayrıdır: `#dcefe9`, kart beyaz, ikincil metin `#3f6a61`.
Yıkıcı düğme: `#ffe0dc` üzerinde `#a3202f`.

Eski ekranlardan kalan `zinc-*` sınıfları aynı dosyada bu paletle eşleştirilmiştir; yeni
kodda tema adları kullanılmalı.

### Kas grubu renkleri

`web/src/util.js` `GROUP_COLORS`: hareket satırlarında ve kas grubu dengesinde.

| Göğüs | Sırt | Bacak | Omuz | Kol | Karın | Kardiyo | Diğer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `#c9451c` | `#7a4fa3` | `#a86400` | `#1f7a6c` | `#bd366d` | `#3a68b5` | `#5a7a18` | `#83594c` |

### Android

Durum çubuğu ve pencere zemini `values/styles.xml` ile `values-v27/styles.xml`'de
(`#FFF6EF`, koyu simgeler). Alarm ekranı koyu kalır (`AlarmTheme`), çünkü yazılar
fotoğrafın üzerindedir. Widget açık zeminlidir. `ink` değişirse buralar da değişmeli.

## Yazı

**Nunito** (değişken kalınlık), `@fontsource-variable/nunito` paketiyle uygulamanın içine
gömülü; internet gerekmez, Türkçe karakterler dahil.

| Yer | Boyut / kalınlık |
| --- | --- |
| Rekor (Gelişim) | 44 px, 800 |
| Ekran başlığı | 26 px, 800 |
| Set giriş kutusu | 32 px, 800 (kısa ekranda 24, geçmiş günde 22) |
| Açık kartın başlığı | 20 px, 800 |
| Bölüm başlığı | 17 px, 800 |
| Gövde | 14–16 px |
| İkincil | 12–14 px, `muted` |

## Biçim

- **Yuvarlaklık:** kartlar 22 px, düğmeler ve kutular 14–18 px.
- **Dokunma alanı:** en az 44 px. Antrenman modunda − / + 80×64, "Tamamla" 72 px yüksek; 700 px'ten kısa ekranda 80×48 ve 56.
- **Menü:** altta sabit; beş sekme, simge ve ad.
- **Gölge:** yalnızca yüzen öğelerde (mesaj, dinlenme baloncuğu).

## Bileşenler

| Bileşen | Kod | Açıklama |
| --- | --- | --- |
| Antrenman modu | `session.js` | Tek hareket. Giriş ve "Tamamla" altta sabit; üstlerine dinlenme şeridi gelince yalnızca orta bölüm daralır, düğmeler kıpırdamaz. |
| Hareket kartı | `workout.js` `itemCard` | Ad, özet, "1/3" ya da tik, ⋯. Geçmiş günde açılır: öneri, set satırları, giriş. |
| Set satırı | `sets.js` `setRows` | Numara (ısınma), kilo, tekrar, çöp kutusu (sorar). |
| Giriş kutusu | `sets.js` `stepper` | − değer +; değer elle de yazılabilir. Antrenman modunda büyük hali. |
| İlk kez paneli | `sets.js` `starter` | Orta bölümde sık kullanılan kilolar; dokununca kutu dolar. |
| Tekrar satırı | `sets.js` `repRow` | Ortada beklenen tekrar (yazılabilir), yanlarında dört sayı; dokunmak seti hemen kaydeder. |
| Dinlenme şeridi | `timer.js` `restStrip` | Süre, −15, +15, Atla. Bir kez kurulur; her saniye yalnızca metin değişir (yeniden kurulursa dokunuş kaybolur). |
| Çubuk satırları | `progress.js` `bars` | Aylık hacim, kas grubu dengesi. |
| Simge düğmesi | `ui.js` `roundBtn` | 44 px. |
| Simgeler | `ui.js` `icon(ad)` | Çizgi simgeler. Emoji kullanılmaz. |
| Düğme | `ui.js` `button(metin, fn, tür)` | `primary`, `secondary`, `outline`, `danger`, `ghost`. |
| Kart | `ui.js` `card` | Beyaz zemin, 22 px yuvarlak. |
| Alttan açılan panel | `ui.js` `openSheet` | Tam ekran; geri tuşu kapatır. |
| Mesaj | `ui.js` `show` | Üstte koyu kutu; hata koyu kırmızı. |

## Hareket (animasyon)

`style.css` `nefes`: 10 sn döngü; 0–4 sn büyür (nefes al), 4–10 sn küçülür (nefes ver).
Dinlenme ekranındaki daireler; ekrandaki yazı aynı zamana göre değişir.
`prefers-reduced-motion` açıksa durur.

## Erişilebilirlik

- Gerçek `<button>`, `<a>`, `<input>`; simge düğmelerinde `aria-label`.
- Sekmelerde `aria-current="page"`, açma/kapama düğmelerinde `aria-pressed`, hareket
  kartlarında `aria-expanded`.
- Renk tek başına bilgi taşımaz: set sayısı, kas grubu ve rekor yazıyla da belirtilir.
