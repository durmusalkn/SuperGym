# Android

Android uygulaması (`android/`) ince bir kabuktur: Go sunucusunu başlatır, arayüzü
WebView'de gösterir ve web'in yapamadıklarını yapar.

- Paket: `com.supergym.app` · `minSdk 26` (Android 8; Gemini Nano kütüphanesi bunu ister) · `targetSdk 35` (Android 15)
- Bağımlılık: `com.google.mlkit:genai-prompt` (Gemini Nano). Bu yüzden `android.useAndroidX=true`.
- Go kütüphanesi `gomobile bind` ile `android/app/libs/supergym.aar` olarak üretilir
  (yalnızca `arm64`; CI'da). Depoda tutulmaz.
- Kod: `android/app/src/main/java/com/supergym/app/`

## Sınıflar

| Sınıf | Görevi |
| --- | --- |
| `MainActivity` | Sunucuyu başlatır, WebView'i açar, `SuperGymAndroid` köprüsünü tanımlar; dosya kaydetme/seçme; Android 15 kenardan kenara ekranda sistem çubukları ve klavye kadar boşluk bırakır; ekranda mı bilgisini tutar (`isVisible`). |
| `RestTimer` | Dinlenme sayacının Android tarafı: alarm, geri sayan bildirim, bitiş bildirimi, titreşim. |
| `RestAlarmReceiver` | Dinlenme alarmı çalınca ve bildirimdeki "Bitir"e basılınca çağrılır. |
| `Reminders` | Uzun ara uyarısının alarmını kurar; alarm çalınca bildirim gerekip gerekmediğine karar verir. |
| `ReminderReceiver` | Günlük uzun ara alarmı; telefon açılınca (`BOOT_COMPLETED`) ve uygulama güncellenince (`MY_PACKAGE_REPLACED`) uzun ara alarmını ve antrenman alarmlarını yeniden kurar, widget'ı yeniler. |
| `WorkoutAlarms` | Antrenman alarmları: en yakın hazırlık/gitme olayını kurar, hazırlık bildirimi, çalan alarm, 5 dakikada bir tekrar, ertele, "Antrenmana girdim", deneme alarmı. |
| `WorkoutAlarmReceiver` | Antrenman alarmının olayları (zamanı gelen olay, tekrar, ertele, deneme). |
| `AlarmActivity` | Kilit ekranının (ve izin verildiyse diğer uygulamaların) üstünde açılan tam ekran alarm: ekranı kaplayan fotoğraf, "Ertele" ve "Antrenmana girdim". |
| `AlarmImage` | Alarm fotoğrafını uygulamanın klasöründe saklar (`files/alarm_image.jpg`); yedeğe girmez. |
| `AlarmSound` | Alarm sesi: seçilen ses, ses değişince bildirim kanalını yenileme, müzik dosyasını Alarms/SuperGym'e kopyalama. |
| `WidgetProvider` | Ana ekran widget'ı. |
| `NativeState` | Arayüzün gönderdiği antrenman günleri, alarmlar ve hatırlatma ayarları (SharedPreferences `supergym`); tarih hesapları (hafta, seri, son antrenman). |
| `Backup` | Otomatik yedeği İndirilenler/SuperGym klasörüne yazar, eskilerini siler. |
| `Notifications` | Bildirim kanalları ve ortak bildirim ayarları. |
| `Alarms` | Tam zamanlı alarm kurma (izin yoksa birkaç dakika gecikebilen alarma düşer). |
| `WatchRemote` | Saat kumandası: bugünün antrenmanını medya oturumu ("çalan şarkı") ve medya bildirimi olarak yayımlar; oturumun düğmelerini ve bildirimdeki düğmeleri arayüze iletir (`window.onWatch`). Ayar SharedPreferences `supergym` › `watch_remote`. |
| `WatchService` | Saat kumandası açıkken uygulamayı arka planda ayakta tutan ön plan servisi (`mediaPlayback`); bildirimi `WatchRemote` hazırlar. |
| `WatchReceiver` | Saat kumandası bildirimindeki düğmeler. |
| `Nano` | Gemini Nano (ML Kit GenAI Prompt API, AICore): durum, model indirme, soru. Kotlin suspend fonksiyonları (`checkStatus`, `getBaseModelName`) Java'dan bir `Continuation` ile çağrılır. Yalnızca destekleyen telefonlarda çalışır (örn. Pixel 9+, Galaxy S25/S26). |

## Köprü: `window.SuperGymAndroid`

Arayüzden çağrılan Java metotları (`MainActivity.Bridge`). Arayüz her çağrıyı
`android()?.metot?.()` biçiminde yapar; köprü yoksa (bilgisayarda) özellik atlanır.

| Metot | Ne yapar | Arayüzde kullanıldığı yer |
| --- | --- | --- |
| `exportFile(ad, içerik)` | "Dosyayı kaydet" ekranını açar; bitince `window.onExportDone(ok)` çağrılır | Plan › Yedek › Dışa aktar |
| `autoBackup(ad, içerik) → boolean` | İndirilenler/SuperGym'e yazar. Android 9 ve öncesinde izin yoksa izin ister ve `false` döner | `main.js` `autoBackup` |
| `startRest(bitişMs)` | Dinlenme alarmını kurar, geri sayan bildirimi gösterir (bitiş zamanı epoch ms) | `timer.js` |
| `cancelRest()` | Alarmı ve bildirimi kaldırır | `timer.js` |
| `restEndsAt() → long` | Sayaç sürüyorsa bitiş zamanı, durdurulmuş/bitmişse 0 (bildirimden "Bitir"e basıldı mı?) | `timer.js` `resume` |
| `vibrate(ms)` | Titreşim | — |
| `keepScreenOn(açık)` | Dinlenme sürerken ekran kararmasın | `timer.js` |
| `requestNotifications()` | Android 13+ bildirim iznini ister | İlk dinlenmede, alarm ya da uzun ara ayarı değişince |
| `notificationsAllowed() → boolean` | Bildirim izni var mı | Plan › Antrenman alarmları uyarısı |
| `syncState(json)` | Antrenman günlerini, alarmları ve hatırlatma ayarlarını kaydeder; uzun ara alarmını ve antrenman alarmlarını yeniden kurar; widget'ı yeniler | `main.js` `syncNative` |
| `setAlarmImage(base64) → boolean` | Alarm fotoğrafını kaydeder (arayüz 1440 px'e küçültülmüş JPEG gönderir) | Plan › Alarm ekranı ve sesi |
| `alarmImage() → string` | Fotoğrafın data URL'si (önizleme için); yoksa boş | aynı |
| `clearAlarmImage()` | Fotoğrafı siler | aynı; fabrika ayarlarına dönünce |
| `alarmSoundName() → string` | Seçili alarm sesinin adı | aynı |
| `pickAlarmSound()` | Telefonun ses listesini açar; seçince `window.onAlarmSoundChanged(true)` | aynı |
| `alarmSoundFileSupported() → boolean` | Kendi müzik dosyası seçilebilir mi (Android 10+) | aynı |
| `pickAlarmSoundFile()` | Ses dosyası seçtirir, Alarms/SuperGym'e kopyalar; bitince `window.onAlarmSoundChanged(ok)` | aynı |
| `resetAlarmSound()` | Telefonun varsayılan alarm sesine döner | Fabrika ayarlarına dönünce |
| `overlayAllowed() → boolean` / `openOverlaySettings()` | "Diğer uygulamaların üzerinde göster" izni (telefon elindeyken de fotoğraf tam ekran açılsın) | aynı |
| `fullScreenAllowed() → boolean` / `openFullScreenSettings()` | Android 14+ tam ekran bildirim izni | Plan › Antrenman alarmları uyarısı |
| `exactAlarmsAllowed() → boolean` / `openExactAlarmSettings()` | "Alarmlar ve hatırlatıcılar" izni | aynı |
| `testAlarm()` | 10 saniye sonra bir kez (tekrarlamadan) çalan deneme alarmı | Plan › Alarm ekranı ve sesi |
| `takeAlarmStart() → string` | "Antrenmana girdim" denildiyse `{"templateId": "…"}` (bir kez), yoksa boş | `main.js` `alarmStart` |
| `watchEnabled() → boolean` / `setWatchEnabled(açık)` | Saat kumandası açık mı; kapatınca bildirim ve oturum kalkar | Plan › Saat kumandası |
| `watchUpdate(json)` | Saatte gösterilecek bilgi: `{"exercise","set","value","restEnd","restTotal"}` (ms); boş metin kumandayı kapatır | `watch.js` `syncWatch` |
| `nanoStatus()` | Gemini Nano'nun durumu; `window.onNano({type:"status", status, model?, error?})` (`status`: `available`, `downloadable`, `downloading`, `unavailable`, `error`) | Plan › Yapay zekâ antrenörü › Deneme |
| `nanoDownload()` | Modeli indirir; `onNano({type:"progress", bytes})`, bitince `{type:"downloaded"}` | aynı |
| `nanoAsk(metin)` | Nano'ya sorar; `onNano({type:"answer", text})` ya da `{type:"error", error}` | aynı |
| `askGeminiApp(metin)` | Metni Gemini uygulamasına paylaşır (`ACTION_SEND`, paket `com.google.android.apps.bard`); uygulama yoksa paylaşım menüsü | aynı |

Java'dan arayüze: `window.onExportDone(ok)` (dışa aktarma bitti),
`window.onAppResume()` (uygulama öne geldi; sayaç yeniden kontrol edilir),
`window.onAlarmStart()` (alarmdan "Antrenmana girdim" ile açıldı; arayüz `takeAlarmStart`'ı
okur ve o günün programını bugünün antrenmanına ekler) ve
`window.onAlarmSoundChanged(ok)` (alarm sesi seçildi ya da dosya kopyalandı),
`window.onNano(mesaj)` (Gemini Nano sonucu) ve `window.onWatch(komut)` (saatten ya da saat
kumandası bildiriminden: `main`, `plus`, `minus`).

`syncState` gövdesi (yalnızca değiştiğinde gönderilir):

```json
{
  "attended": ["2026-10-13", "2026-10-14"],
  "reminderTime": "18:00", "inactiveDays": 3,
  "prepMinutes": 60, "snoozeMinutes": 10,
  "alarms": [
    { "day": 2, "time": "18:00", "templateId": "builtin-push", "program": "Push",
      "exercises": ["Bench Press", "Incline Bench Press", "Shoulder Press"] }
  ]
}
```

`attended`: son 400 gündeki antrenman günleri. `alarms`: yalnızca açık alarmlar; program
adı ve hareketleri de gönderilir, çünkü hazırlık bildirimi uygulama kapalıyken gelir.

## İzinler

| İzin | Neden | Not |
| --- | --- | --- |
| `INTERNET` | WebView'in telefondaki yerel sunucuya (127.0.0.1) bağlanması; yapay zekâ antrenörünün Gemini API'ye sorması (Go sunucusu, HTTPS) | Dışarıya yalnızca kullanıcı Gemini API'ye soru sorunca bağlanılır |
| `VIBRATE` | Dinlenme bitince titreşim | |
| `POST_NOTIFICATIONS` | Dinlenme ve hatırlatma bildirimleri | Android 13+; ilk dinlenmede istenir |
| `USE_EXACT_ALARM` | Sayacın ekran kapalıyken de tam zamanında bitmesi | Android 13+; kurulumda verilir |
| `SCHEDULE_EXACT_ALARM` (`maxSdkVersion 32`) | Aynısı, Android 12 için | |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK` | Saat kumandası açıkken uygulama arka planda (ekran kapalıyken) dondurulmasın; yoksa saatin düğmeleri cevapsız kalır | Yalnızca kumanda açık ve bugünün antrenmanında hareket varken |
| `RECEIVE_BOOT_COMPLETED` | Telefon yeniden başlayınca uzun ara ve antrenman alarmlarını kurmak | |
| `USE_FULL_SCREEN_INTENT` | Alarmda fotoğrafın kilit ekranında tam ekran açılması | Android 14+'ta kullanıcı kapatabilir; Plan'da uyarı çıkar |
| `SYSTEM_ALERT_WINDOW` | Telefon kullanılırken de alarm fotoğrafının tam ekran açılması | Kullanıcı Plan › "Telefon elindeyken de tam ekran aç"tan verir; vermezse yalnızca bildirim |
| `WRITE_EXTERNAL_STORAGE` (`maxSdkVersion 28`) | Otomatik yedek, yalnızca Android 9 ve öncesi | Sonrasında izin gerekmez |

## Bildirim kanalları

| Kanal | Önem | İçerik |
| --- | --- | --- |
| `rest_timer` — Dinlenme sayacı | Düşük (sessiz) | Kalan süreyi geri sayan, kaydırılamayan bildirim; "Bitir" düğmesi |
| `rest_done` — Dinlenme bitti | Yüksek | Titreşim ve ses; 60 sn sonra kendiliğinden kalkar |
| `reminders` — Antrenman hatırlatmaları | Varsayılan | Uzun ara uyarısı |
| `workout_prep` — Antrenman hazırlığı | Yüksek | Gitmeden önce o günün programı ve hareketleri |
| `workout_alarm`, `workout_alarm_N` — Antrenman alarmı | Yüksek | Alarm sesi (telefonun alarm ses düzeyiyle), titreşim, tam ekran fotoğraf. Ses değişince eski kanal silinir, sürüm numarası artan yeni kanal açılır (Android 8+'da kanalın sesi sonradan değiştirilemez). |

| `watch_remote` — Saat kumandası | Düşük (sessiz) | Medya bildirimi: hareket · set, kilo × tekrar ya da dinlenme bitişi; Kilo −, Seti tamamla / Dinlenmeyi bitir, Kilo +. Gadgetbridge bunu saatin müzik ekranına gönderir. |

Kullanıcı kanalları telefonun Ayarlar › Uygulamalar › SuperGym › Bildirimler
bölümünden ayrı ayrı kapatabilir.

## Akışlar

### Dinlenme sayacı

1. Arayüz set eklenince `startRest(bitiş)` çağırır (`timer.js`).
2. `RestTimer.start`: bitiş zamanı `rest_end` olarak saklanır, `RestAlarmReceiver`'a
   tam zamanlı alarm kurulur, kronometresi geriye sayan bildirim gösterilir.
3. Süre dolunca alarm `RestTimer.finished`'ı çağırır:
   uygulama ekrandaysa yalnızca titrer; değilse yüksek önemli "Dinlenme bitti" bildirimi.
4. −15 / +15 düğmeleri `startRest`'i yeni bitiş zamanıyla tekrar çağırır; "Atla" ve
   bildirimdeki "Bitir" `cancelRest`'e denk gelir.
5. Uygulama öne gelince arayüz `restEndsAt()`'e bakar: 0 ise ve süre dolmamışsa sayaç
   bildirimden durdurulmuştur, arayüz de kapatır.

Arayüzdeki sayaç süreyi bitiş zamanından hesaplar; uygulama arka plandan dönünce
doğru süreyle devam eder.

### Saat kumandası

Kullanım ve kurulum: [saat.md](saat.md). Saatle konuşan Gadgetbridge'dir; SuperGym yalnızca
bir medya oturumu yayımlar. Gadgetbridge'in (kaynak koduna göre) yaptıkları:

- Medya oturumu taşıyan bir bildirim gelince (`Notification.EXTRA_MEDIA_SESSION`) oturumun
  başlık, sanatçı, süre, konum ve durumunu saate gönderir. Bu, bildirim filtrelerinden
  (sürekli bildirim, düşük önem, ekran açık) **önce** yapılır.
- Saatin oynat/duraklat/sonraki/önceki düğmelerini `MediaSessionManager.getActiveSessions`
  listesinin **ilk** oturumuna `TransportControls` ile gönderir. Ses düğmeleri doğrudan
  telefonun müzik sesini değiştirir.

Akış:

1. Arayüz her çizimde, kutularda değer değişince ve dinlenme değişince `watchUpdate` ile
   bugünün seçili hareketini, set numarasını, kutulardaki değeri ve dinlenme bitişini gönderir
   (`watch.js`; yalnızca değişince). Kumanda kapalıysa ya da bugün boşsa boş metin gider.
2. `WatchRemote` metni hazırlar (dinlenme sürüyorsa bitiş saati ve sıradaki set), oturuma
   yazar, durumu önce `PAUSED` sonra `PLAYING` yapar (Android çalmaya yeni başlayan oturumu
   listenin başına alır; telefonda müzik çalarken de düğmeler SuperGym'e gelsin diye) ve medya
   bildirimini gösterir. Gerekirse `WatchService`'i başlatır.
3. Saatte düğmeye basılınca oturumun `onPlay`/`onPause` → `main`, `onSkipToNext` → `plus`,
   `onSkipToPrevious` → `minus`. Aynı basışın iki kez gelmesine karşı `main` 800 ms içinde bir kez.
4. Arayüz (`window.onWatch`): `main` dinlenme sürüyorsa dinlenmeyi bitirir, sürmüyorsa seti
   kutulardaki değerle tamamlar (`addSet`: sıradaki hareket seçilir, dinlenme başlar);
   `plus`/`minus` kiloyu (kardiyoda süreyi) hareketin artış miktarı kadar değiştirir. Sonra 1. adım.
5. Dinlenme bitince ya da durdurulunca (`RestTimer.cancel`) `WatchRemote.refresh` saati
   "sıradaki set"e döndürür; "Dinlenme bitti" bildirimi saate ayrıca gider ve saat titrer.
6. Uygulama kapanınca (`MainActivity.onDestroy`, `WatchService.onTaskRemoved`) oturum ve
   bildirim kalkar.

Kutulardaki değerler (`workout.js` `draft`) günlük tutulur; hareket ya da set sayısı değişince
yeniden hesaplanır. Telefonda kutu değişince saat, saatten değişince telefondaki kutu güncellenir
(bir kutuya yazılırken ekran yeniden çizilmez).

### Antrenman alarmları

1. Arayüz `syncState` ile açık alarmları (gün, saat, program ve hareketleri),
   `prepMinutes` ve `snoozeMinutes`'ı gönderir.
2. `WorkoutAlarms.schedule`: önümüzdeki 8 gündeki olaylardan (her alarm için gitme saati
   ve `prepMinutes` önceki hazırlık) yalnızca **en yakını** kurulur. Gitme olayı
   `setAlarmClock` ile kurulur (durum çubuğunda alarm simgesi; pil tasarrufunda da tam
   zamanında). Olay gerçekleşince bir sonraki kurulur.
3. **Hazırlık:** bugün antrenman girilmediyse o günün programını ve hareketlerini
   gösteren bildirim.
4. **Gitme saati:** bugün antrenman girildiyse çalmaz. Değilse alarm bildirimi
   (`FLAG_INSISTENT`: kaldırılana kadar ses tekrar eder, 60 sn sonra kendiliğinden kalkar)
   tam ekran `AlarmActivity` ile gösterilir. Telefon kilitliyse ya da ekran kapalıysa
   fotoğraf açılır; telefon kullanılırken Android yalnızca üstte bildirim gösterir.
   "Diğer uygulamaların üzerinde göster" izni varsa `AlarmActivity` ayrıca doğrudan açılır.
5. **Tekrar:** 5 dakika sonra yeniden çalmak üzere kurulur. "Antrenmana girdim"e
   basılana, o gün set girilene ya da ilk çalıştan 2 saat geçene kadar tekrarlar.
6. **Ertele:** sesi susturur, `snoozeMinutes` sonra yeniden çalar.
7. **Antrenmana girdim:** alarm susar ve tekrar kurulmaz; uygulama açılır, arayüz
   `takeAlarmStart` ile o günün programını alır ve bugünün antrenmanına ekler.

### Uzun ara uyarısı

1. Arayüz `syncState` ile antrenman günlerini ve ayarları gönderir.
2. `Reminders.schedule`: uzun ara uyarısı kapalıysa alarm kaldırılır; değilse bir
   sonraki `reminderTime`'a alarm kurulur.
3. Alarm çalınca (`Reminders.check`): bugün antrenman girildiyse bildirim yok. Son
   antrenmandan bu yana `inactiveDays` gün geçtiyse "N gündür antrenman yapmadın".
   Sonra ertesi güne yeniden kurulur.

### Widget

`WidgetProvider` üç bilgi gösterir: bu hafta kaç gün (pazartesiden itibaren), hafta
serisi, son antrenman (Bugün / Dün / N gün önce). Saatte bir
(`res/xml/widget_info.xml` `updatePeriodMillis`), her `syncState`'te ve günlük
hatırlatma alarmında yenilenir. Dokununca uygulama açılır.

### Otomatik yedek

1. Arayüz açılışta ve uygulama her öne geldiğinde kontrol eder (`main.js`):
   `backupDays` > 0, en az bir antrenman var ve son yedekten bu yana `backupDays` gün geçti.
2. `GET /api/export` ile yedek alınır, `autoBackup("supergym-otomatik-YYYY-AA-GG.json", …)`.
3. Android 10+: MediaStore ile **İndirilenler/SuperGym** klasörüne yazılır (izin gerekmez).
   Android 9 ve öncesi: aynı klasöre doğrudan, depolama izniyle.
4. En yeni 8 otomatik yedek tutulur, eskileri silinir (yalnızca uygulamanın kendi
   oluşturduğu `supergym-otomatik-*` dosyaları).
5. Başarılıysa `settings.lastBackup` bugün olur. Başarısızsa bir sonraki açılışta denenir.

Bu klasör uygulama silinse de kalır; geri yüklemek için Plan › Yedek › İçe aktar.

## Ekran

- **Kenardan kenara (Android 15):** `targetSdk 35` uygulamayı ekranın tamamına çizer.
  `MainActivity`, WebView'i bir `FrameLayout`'a koyup durum çubuğu, gezinme çubuğu ve
  klavye kadar iç boşluk verir.
- **Geri tuşu:** WebView'de geri gidilebiliyorsa geri gider (açık panel kapanır, tam
  ekran dinlenme küçülür, önceki sekmeye dönülür); gidilemiyorsa uygulama kapanır.
- `launchMode="singleTask"`: bildirime ya da widget'a dokununca açık uygulama öne gelir,
  yeniden başlamaz.

## İmza

Secret tanımlı değilse her APK, o derlemede üretilen geçici debug anahtarıyla
imzalanır ve eski sürümün üzerine kurulamaz. Kalıcı anahtar için: [../TODO.md](../TODO.md)
ve [gelistirme.md](gelistirme.md#apk-ve-sürüm).
