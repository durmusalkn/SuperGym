# Mimari

SuperGym, telefonun içinde çalışan küçük bir web uygulamasıdır. Üç katmanı vardır:

```
┌──────────────────────────── Android uygulaması (APK) ────────────────────────────┐
│                                                                                  │
│  MainActivity (Java)                                                             │
│   ├─ WebView ─────────── http://127.0.0.1:<port>/?t=<anahtar> ──┐                │
│   │    └─ Arayüz (web/, Vite + Tailwind, düz JavaScript)         │                │
│   │         └─ window.SuperGymAndroid  ◄── JavaScript köprüsü    │ HTTP           │
│   └─ Bildirim, alarm, widget, yedek (Java sınıfları)             │                │
│                                                                   ▼               │
│  Go kütüphanesi (gomobile ile .aar) ── core.Start ── yerel HTTP sunucusu          │
│                                                     ├─ /api/*  (anahtar zorunlu)  │
│                                                     ├─ /       (gömülü arayüz)    │
│                                                     └─ Store → files/supergym.json│
└──────────────────────────────────────────────────────────────────────────────────┘
```

- **Go çekirdeği (`core/`)**: verinin tek sahibi. Doğrulama, sürüm yükseltme, dosyaya
  yazma ve API burada. Derlenmiş arayüzü (`core/dist`) `go:embed` ile içine gömer.
- **Arayüz (`web/`)**: çerçevesiz düz JavaScript. Ekranları her değişiklikte baştan
  çizer; veriyi yalnızca API üzerinden değiştirir.
- **Android kabuğu (`android/`)**: WebView'i açar ve web'in yapamadıklarını yapar:
  dosya kaydetme/seçme, bildirim, alarm, titreşim, ana ekran widget'ı, otomatik yedek.

Bulut ya da hesap yoktur; veri yalnızca telefonda durur. İnternet izni telefonun kendi
içindeki sunucuya (127.0.0.1) bağlanmak (`res/xml/network_security_config.xml` şifresiz
trafiğe yalnızca 127.0.0.1 için izin verir) ve kullanıcı isterse yapay zekâ antrenörünün
Gemini API'ye soru sorması içindir.

## Yapay zekâ antrenörü (deneme)

Aynı soru (son 4 haftanın özeti, `web/src/coach.js` `coachPrompt`) üç yolla sorulur:

| Yol | Nerede | İnternet | Not |
| --- | --- | --- | --- |
| Gemini API (ücretsiz katman) | `core/ai.go` `Coach`; `POST /api/ai/ask` | Gerekir | Go sunucusu HTTPS ile sorar. Önce `gemini-flash-latest`, yoğunluk/kota/bulunamadı hatasında `gemini-flash-lite-latest`. Anahtar `files/ai-anahtar.txt` (yedeğe girmez, ekrana geri gönderilmez). |
| Gemini Nano | `Nano.java` (ML Kit GenAI Prompt API) | Gerekmez | Telefonun içindeki model; yalnızca destekleyen telefonlarda. |
| Gemini uygulaması | `MainActivity.Bridge.askGeminiApp` | Gemini uygulaması kullanır | Soru paylaşılır; cevap SuperGym'e dönmez. Kullanıcının Gemini aboneliği burada geçerli. |

Go'nun Android'de internete çıkması: DNS için cgo çözümleyicisi (Android'de Go'nun
varsayılanı), sertifikalar için `/system/etc/security/cacerts`.

## Tarayıcıdaki deneme sürümü

Aynı `core.Handler` ve aynı arayüz, sunucu olmadan tek bir web sayfasında da çalışır
(`cmd/deneme`, WebAssembly; veri `localStorage`'da). Ayrıntı:
[gelistirme.md](gelistirme.md#tarayıcıdaki-deneme-sürümü).

## Açılış

1. `MainActivity.onCreate` → `Mobile.start(getFilesDir())` (gomobile ile üretilen sınıf).
2. `mobile.Start` sunucuyu `sync.Once` ile **bir kez** başlatır; ekran yeniden
   oluşturulursa aynı adresi döner.
3. `core.Start(dataDir, "127.0.0.1:0")`:
   - `OpenStore` ile `supergym.json` okunur (yoksa hazır hareket listesiyle oluşturulur,
     eskiyse yükseltilir, bozuksa kenara alınır; bkz. [veri-modeli.md](veri-modeli.md)).
   - Rastgele boş bir porta bağlanılır, 16 baytlık rastgele bir anahtar üretilir.
   - `http://127.0.0.1:<port>/?t=<anahtar>` döner.
4. WebView bu adresi açar. Arayüz anahtarı adresten okur ve her API isteğinde
   `X-SuperGym-Token` başlığıyla gönderir.
5. Arayüz `GET /api/status` (bozuk dosya uyarısı var mı) ve `GET /api/data` (tüm veri)
   ile açılır, ardından otomatik yedeği kontrol eder.

## Güvenlik

Telefondaki başka uygulamalar da 127.0.0.1'e bağlanabilir; tarayıcıda açık bir site
de oraya istek atmayı deneyebilir. Bu yüzden:

| Önlem | Nerede | Ne işe yarar |
| --- | --- | --- |
| Her açılışta yeni anahtar, `X-SuperGym-Token` başlığı zorunlu | `core/server.go` `requireToken` | Anahtarı bilmeyen hiçbir şey API'ye erişemez. Karşılaştırma sabit zamanlıdır. |
| Özel başlık zorunluluğu | aynı | Başka bir siteden gelen istekte tarayıcı bu başlığı ön kontrol olmadan gönderemez. |
| `Host` başlığı denetimi | `allowHosts` | DNS rebinding ile dışarıdan erişimi engeller (yanlış Host → 421). |
| Arayüz dosyaları anahtarsız | `/` | Sayfa açılabilir ama veri okunamaz. |
| İstek boyutu sınırı | `withBody` (1 MB), içe aktarma (50 MB) | Aşırı büyük istekler reddedilir. |

`android:allowBackup="false"`: veri dosyası Google yedeğine gitmez. Yedek kullanıcının
kendi kontrolündedir (dışa aktarma ve otomatik yedek).

## Veri akışı

### Sunucu tarafı (`core/store.go`)

Her değişiklik aynı yoldan geçer:

```
update(fn):  kopya = clone(veri) → fn(kopya) → normalize(kopya) → validateData(kopya)
             → dosyaya yaz (geçici dosya + fsync + rename + klasör fsync) → bellekteki veri = kopya
```

- `fn` ya da doğrulama hata verirse **hiçbir şey değişmez** (ne bellek ne dosya).
- Dosyaya yazma başarısız olursa bellek de değişmez; ikisi asla ayrışmaz.
- Değişiklik yapan her API çağrısı verinin **tamamını** döner.

### Arayüz tarafı (`web/src/state.js`)

- `state.data` sunucudaki verinin kopyasıdır.
- `mutate(method, path, body)` istekleri **sırayla** gönderir (art arda iki set
  düzenlemesi karışmasın diye). Her cevap güncel veridir, ama yalnızca sıradaki
  **son** cevap `state.data`'yı değiştirir; böylece henüz gönderilmemiş yerel
  değişiklikler ezilmez.
- Antrenman değişiklikleri önce yerelde yapılır (`saveWorkout`), ekran hemen çizilir,
  istek arkadan gider. Hata olursa mesaj gösterilir ve veri sunucudan yeniden yüklenir.
- Set kutularında (`editSet`) değer değişince ekran yeniden çizilmez; aksi halde
  klavye kapanır ve yazılan kaybolur.

## Arayüzün yapısı (`web/src/`)

| Dosya | İçerik |
| --- | --- |
| `main.js` | Sekmeler, yüzen menü, sayfa geçişleri, otomatik yedek, Android'e durum bildirimi (`syncNative`) |
| `state.js` | API, değişiklik kuyruğu, veriden türetilen her şey: geçmiş, rekor, hacim, 1RM, artırma önerisi |
| `ui.js` | Ortak parçalar: mesaj, alttan açılan panel, düğme, giriş kutusu, simgeler, sayfa yönlendirme, ekranı açık tutma (`keepAwake`) |
| `util.js` | `h()`/`svg()` DOM yardımcıları, tarih ve sayı biçimleri, kas grubu renkleri |
| `log.js` | Antrenman kaydının kuralları: planlanan set, sıradaki hareket, kutulara gelen değer, set ekleme/düzeltme/silme |
| `sets.js` | Ortak parçalar: set girişi, girilen setler, ilk kilo önerileri, ipuçları, ⋯ menüsü, hareket değiştirme |
| `search.js` | Hareket arama: Türkçe karakter gözetmez; ad, kas, grup ve yaygın adlar |
| `howto.js` | Hazır hareketlerin kısa anlatımı ve vücut ağırlığı işareti (adlar `core/catalog.go` ile aynı) |
| `timer.js` | Dinlenme: Antrenman modundaki şerit, nefes ekranı, baloncuk, Android alarmıyla eşgüdüm |
| `sheets.js` | Paneller: hareket seçme, hareket düzenleme, program düzenleme ve kopyalama, hızlı puanlama |
| `views/workout.js` | Bugün ekranı: hareket listesi; geçmiş günlerde set girme |
| `views/session.js` | Antrenman modu ve bitiş özeti |
| `views/calendar.js` | Takvim ekranı (ve hafta serisi hesabı) |
| `views/progress.js` | Gelişim ekranı (rekor ve grafik, aylık hacim, kas grubu dengesi, vücut ağırlığı) |
| `views/exercises.js` | Hareketler ekranı (liste, puanlar, arşiv) |
| `views/plan.js` | Plan ekranı (programlar, antrenman alarmları, alarm ekranı ve sesi, ayarlar, uzun ara uyarısı, yedek, sıfırlama) |
| `style.css` | Tailwind, tema renkleri, Outfit yazı tipi, animasyonlar |

**Neden çerçeve yok?** Uygulama küçük, telefonda çalışıyor ve çevrimdışı. `h(etiket,
özellikler, ...çocuklar)` yardımcısı ve her değişiklikte ekranı baştan çizmek yeterli;
derlenmiş arayüz yazı tipiyle birlikte yaklaşık 140 KB (JavaScript ~60 KB).

### Sayfa adresleri (hash)

| Adres | Ekran |
| --- | --- |
| `#/antrenman` · `#/antrenman/2026-10-14` | Antrenman (tarih yoksa bugün) |
| `#/calis` | Antrenman modu (yalnızca bugün; menü gizli) |
| `#/takvim` · `#/takvim/2026-10` | Takvim (ay yoksa bu ay) |
| `#/ilerleme` · `#/ilerleme/<hareket-id>` | İlerleme (hareket yoksa en son yapılan) |
| `#/hareketler` | Hareketler |
| `#/plan` | Programlar, alarmlar, ayarlar, yedek |

Sekme değişince geçmişe adım eklenir; telefonun geri tuşu önceki sekmeye döner. Gün ve
ay değiştirme oklarında adım eklenmez (`go(adres, true)`). Alttan açılan paneller ve tam
ekran dinlenme de geçmişe adım ekler; geri tuşu onları kapatır/küçültür.

## Hesaplamalar

Hepsi arayüzde, kayıtlı veriden her seferinde yeniden hesaplanır (ayrıca saklanmaz).

| Hesap | Kural | Kod |
| --- | --- | --- |
| Asıl setler | Isınma setleri (`warmup`) çıkarılır. Rekor, hacim, grafik, "geçen sefer" ve öneri yalnızca asıl setleri kullanır. | `workSets` |
| Geçmiş | Hareketin asıl seti olan günleri, eskiden yeniye | `history` |
| Geçen sefer | Verilen tarihten önceki son yapılış | `lastBefore` |
| Tahmini 1RM | Epley: `kilo × (1 + tekrar/30)`; tek tekrarda kilonun kendisi | `oneRM` |
| Hacim | `Σ tekrar × kilo` (asıl setler) | `volume` |
| Rekor | En ağır set (kardiyoda en uzun mesafe); istenirse belirli bir gün hariç | `records` |
| Artırma önerisi | Aşağıda | `suggestion` |
| Planlanan set sayısı | Antrenmanda (`target`) ya da programda (`sets`) yazılan; yoksa son üç yapılıştaki asıl set sayısının ortancası; tek yapılışta en az 3, geçmiş yoksa 3 (kardiyoda en az 1). Karttaki "1/3" ve üstteki çubuk buna göredir. | `planned`, `finished` (log.js) |
| Sıradaki program | Kendi programı olan (hiç denememiş ya da son 5 antrenmanda kullanmış) için yalnızca kendi programlarından. Son programdan sonra geçmişte hangisi yapıldıysa o; ilk turda ya da aynı program tekrarlandıysa hazır sıra (Push › Pull › Legs, Upper › Lower); yoksa en uzun süredir yapılmayan. Eski antrenmanın programı, hareketlerin en az yarısı ortaksa tahmin edilir. | `programPlan`, `templateOf` (state.js) |
| Alışılmadık set | 50'den çok tekrar; en iyi kilonun 1,6 katından ve 20 kg fazlasından büyük kilo; geçmiş yoksa 180 kg (tek eklemli ve vücut ağırlığında 100) üstü. Kaydetmeden önce sorulur. | `oddSet` (log.js) |
| Vücut ağırlığı hareketi | `howto.js`'te işaretli ya da hiç kilo girilmemiş | `isBodyweight` |
| Çalışılan gün | Bugün; dünkü antrenman bitmediyse ve son setinden 4 saat geçmediyse dün. Açık Antrenman modu gününü ayrıca tutar (`pinned`). | `currentDay` (state.js), `sessionDay` (session.js) |
| Yardımlı makine | Hazır listede işaretli ya da adında yardımlı/destekli/assisted geçen. Öneri kiloyu azaltır, rekor en düşük kilodur, hacme girmez. | `isAssisted`, `itemVolume` |
| Gün içi antrenmanlar | `splits` ile bölünen setler geçmişte ayrı antrenman sayılır. | `itemParts`, `history` |
| Süreli hareket | Kardiyo türünde ama Kardiyo grubunda olmayan (Plank). Dakika olarak saklanır, saniyeyle girilir. | `isTimed` |
| Gidilen gün | En az bir set girilmiş gün (ısınma dahil) | `attendedDates` |
| Hafta serisi | Bu haftadan geriye, en az bir gün gidilen art arda haftalar. Bu hafta henüz boşsa seriyi bozmaz, geçen haftadan sayılır. Haftalar pazartesi başlar. | `stats` (calendar.js), `NativeState.streakWeeks` (Java) |
| Antrenman süresi | İlk setin saati (`start`) ile son setin saati (`end`) arası; bir saatten uzun boşluklar (`pause`) çıkarılır. Yalnızca bugünün antrenmanına set eklenirken tutulur. | `workoutMinutes` |

### Artırma önerisi (çift aşamalı ilerleme)

Her ağırlık hareketinin bir hedef tekrar aralığı (`repMin`–`repMax`, varsayılan 8–12)
ve artış miktarı (`increment`, varsayılan 2,5 kg) vardır. Geçen seferki **en ağır
kilodaki** setlere bakılır:

- Hepsi `repMax`'a ulaştıysa → **kiloyu artır**: `en ağır + increment`, hedef `repMin` tekrar.
- Ulaşmadıysa → **aynı kilo**, hedef en iyi tekrarın bir fazlası (en çok `repMax`).
- **Hafifletme** (`lighter`): son yapılıştan 21 gün geçtiyse %90, 42 günden çoksa %80; ya da
  aynı kiloda son üç antrenmanda ortalama tekrar sürekli düştüyse (en az 2) %90.
- Aynı kiloda devam ederken geçen seferin bir fazlası düğmelerde "hedef" diye işaretlenir
  (`goalReps`); kutuya yazılmaz.
- Vücut ağırlığıyla yapılan hareketlerde (kilo 0) tüm setler `repMax`'a ulaştıysa
  "ağırlık eklemeyi dene" denir.

Aralık ayarı varsayılansa (8–12) ama son 4 yapılışın çoğunda ortanca tekrar 8'in altındaysa
5–8, 5'in altındaysa 3–5 kullanılır (`repRange`). Artış varsayılansa tek eklemli hareketlerde
15 kg'ın altında 1 kg'dır (`weightStep`).

Öneri, o harekette bugün henüz asıl set girilmemişse gösterilir.

### Kutulara gelen değerler (`prefill`, log.js)

- Kiloyu artırma önerisi varsa öneri (ilk sette).
- Yoksa geçen seferin aynı sıradaki seti. Hedef tekrar yazılmaz; yapılmamış tekrar
  yanlışlıkla kaydolmasın diye.
  Bugün bir önceki sette geçen seferden fazla ya da az yapıldıysa fark sonraki sete de eklenir.
- Bugün geçen seferden farklı bir kiloyla çalışılıyorsa bugünkü son set.

### Set tamamlanınca ne olur? (`addSet`, log.js; `complete`, session.js)

0. Aynı dokunuşun tekrarı atılır (Antrenman modunda 700 ms, listede 350 ms). Tekrar
   düğmesinde parmak değdiği andaki sayı kaydolur.
1. Set eklenir; bugünse antrenmanın başlangıç/bitiş saati güncellenir.
2. Önceki günlerin rekoru geçildiyse (ısınma değilse, hareket ilk kez yapılmıyorsa)
   "Yeni rekor" mesajı çıkar.
3. **Sıradaki hareket seçilir** (`nextIndex`):
   - Süperset grubunda daha ileride bitmemiş hareket varsa o; **dinlenme başlamaz**.
   - Yoksa gruptaki (ya da tek hareketteki) bitmemiş ilk hareket.
   - Plandan fazla set yapılıyorsa aynı harekette kalınır.
   - Yoksa listedeki sonraki bitmemiş hareket; sona gelince baştan atlananlar.
   - Hiçbiri kalmadıysa özet açılır.
   - Isınma setinden sonra seçili hareket değişmez.
4. Süpersetin ortası ve antrenmanın sonu değilse **dinlenme başlar** (`restFor`: hareketin
   `restSeconds`'ı, yoksa genel ayar; ısınmada en çok 45 sn).

## Android ile arayüz arasındaki bağ

Arayüz, Android'e özgü her şeyi `window.SuperGymAndroid` köprüsü üzerinden ister ve
köprü yoksa (bilgisayarda tarayıcıda) o özelliği sessizce atlar
(`android()?.metot?.()`). Ayrıntılar: [android.md](android.md).
