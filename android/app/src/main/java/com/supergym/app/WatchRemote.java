package com.supergym.app;

import android.app.Notification;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.format.DateFormat;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Date;

/**
 * Saat kumandası. Bugünün antrenmanı bir medya oturumu ("çalan şarkı") olarak yayımlanır:
 * Gadgetbridge medya bildirimini görünce başlığı ve sanatçıyı saatin müzik ekranına
 * gönderir, saatin müzik düğmelerini de en üstteki medya oturumuna, yani buraya iletir.
 *
 * Saatte: hareket · set ve "60 kg × 8"; dinlenmede bitiş saati ve sıradaki set.
 * Düğmeler: oynat/duraklat → "main" (seti tamamla ya da dinlenmeyi bitir),
 * sonraki → "plus", önceki → "minus". Komutlar arayüze iletilir (window.onWatch);
 * seti arayüz ekler, sonra yeni bilgiyi gönderir. Ayrıntılar: docs/saat.md.
 *
 * Bütün işler ana iş parçacığında yapılır (köprü çağrıları başka iş parçacığından gelir).
 */
final class WatchRemote {
    static final String ACTION = "com.supergym.app.WATCH";
    static final String EXTRA_CMD = "cmd";
    private static final String KEY_ENABLED = "watch_remote";
    private static final long ACTIONS = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE
            | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT
            | PlaybackState.ACTION_SKIP_TO_PREVIOUS;

    interface Listener {
        void command(String cmd);
    }

    private static final Handler main = new Handler(Looper.getMainLooper());
    private static Listener listener;
    private static MediaSession session;
    private static JSONObject info;
    private static Notification current;
    private static long lastMain;

    private WatchRemote() {
    }

    /** Saatten gelen komutları alacak olan (arayüz açıkken MainActivity). */
    static void setListener(Listener l) {
        main.post(() -> listener = l);
    }

    static boolean enabled(Context ctx) {
        return prefs(ctx).getBoolean(KEY_ENABLED, false);
    }

    static void setEnabled(Context ctx, boolean on) {
        prefs(ctx).edit().putBoolean(KEY_ENABLED, on).apply();
        if (!on) stop(ctx);
    }

    /**
     * Arayüzden gelen bilgi: {exercise, set, value, restEnd, restTotal}. Boşsa (kumanda kapalı
     * ya da bugünün antrenmanı boş) oturum ve bildirim kaldırılır.
     */
    static void update(Context ctx, String json) {
        Context app = ctx.getApplicationContext();
        main.post(() -> {
            if (json == null || json.isEmpty() || !enabled(app)) {
                stopNow(app);
                return;
            }
            try {
                info = new JSONObject(json);
            } catch (JSONException e) {
                return;
            }
            publish(app);
        });
    }

    /** Dinlenme bitince ya da durdurulunca: saat "sıradaki set"e döner. */
    static void refresh(Context ctx) {
        Context app = ctx.getApplicationContext();
        main.post(() -> {
            if (info != null) publish(app);
        });
    }

    static void stop(Context ctx) {
        Context app = ctx.getApplicationContext();
        main.post(() -> stopNow(app));
    }

    /** Bildirimdeki düğmeler (WatchReceiver) ve medya oturumu buraya gelir. */
    static void command(String cmd) {
        main.post(() -> {
            if (cmd == null) return;
            // Aynı basış iki kez gelirse (oynat + duraklat) set iki kez eklenmesin.
            if (cmd.equals("main")) {
                long now = SystemClock.elapsedRealtime();
                if (now - lastMain < 800) return;
                lastMain = now;
            }
            if (listener != null) listener.command(cmd);
        });
    }

    /** Ön plan servisinin göstereceği bildirim; kumanda kapalıysa null. */
    static Notification notification() {
        return current;
    }

    private static void stopNow(Context ctx) {
        info = null;
        current = null;
        if (session != null) {
            session.setActive(false);
            session.release();
            session = null;
        }
        WatchService.stopRunning();
        Notifications.cancel(ctx, Notifications.ID_WATCH);
    }

    private static void publish(Context ctx) {
        long now = System.currentTimeMillis();
        long end = info.optLong("restEnd");
        long total = info.optLong("restTotal");
        boolean resting = end > now && RestTimer.endsAt(ctx) > 0;
        String exercise = info.optString("exercise");
        String set = info.optString("set");
        String value = info.optString("value");

        // Saatte sayaç ilerlemez (yalnızca gelen metni gösterir); bu yüzden bitiş saati yazılır.
        String title = resting ? "Dinlenme · bitiş " + DateFormat.getTimeFormat(ctx).format(new Date(end)) : exercise + " · " + set;
        String text = resting ? "Sıradaki: " + exercise + " · " + value : value;

        if (session == null) {
            session = new MediaSession(ctx, "SuperGym");
            session.setCallback(new MediaSession.Callback() {
                @Override
                public void onPlay() {
                    command("main");
                }

                @Override
                public void onPause() {
                    command("main");
                }

                @Override
                public void onSkipToNext() {
                    command("plus");
                }

                @Override
                public void onSkipToPrevious() {
                    command("minus");
                }
            }, main);
        }
        session.setMetadata(new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, text)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, "SuperGym")
                .putLong(MediaMetadata.METADATA_KEY_DURATION, resting ? total : 0)
                .build());
        long position = resting ? Math.max(0, total - (end - now)) : 0;
        // Önce "duraklatıldı", sonra "çalıyor": Android, çalmaya yeni başlayan oturumu listenin
        // başına alır. Gadgetbridge saatin düğmelerini listenin başındaki oturuma gönderir;
        // telefonda müzik çalıyorsa da düğmeler SuperGym'e gelsin diye.
        session.setPlaybackState(new PlaybackState.Builder()
                .setActions(ACTIONS)
                .setState(PlaybackState.STATE_PAUSED, position, 0f)
                .build());
        session.setPlaybackState(new PlaybackState.Builder()
                .setActions(ACTIONS)
                .setState(PlaybackState.STATE_PLAYING, position, resting ? 1f : 0f)
                .build());
        session.setActive(true);

        current = Notifications.builder(ctx, Notifications.CH_WATCH)
                .setContentTitle(title)
                .setContentText(text)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .setCategory(Notification.CATEGORY_TRANSPORT)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .addAction(action(ctx, R.drawable.ic_watch_minus, "Kilo −", "minus"))
                .addAction(resting
                        ? action(ctx, R.drawable.ic_watch_skip, "Dinlenmeyi bitir", "main")
                        : action(ctx, R.drawable.ic_watch_check, "Seti tamamla", "main"))
                .addAction(action(ctx, R.drawable.ic_watch_plus, "Kilo +", "plus"))
                .setStyle(new Notification.MediaStyle()
                        .setMediaSession(session.getSessionToken())
                        .setShowActionsInCompactView(0, 1, 2))
                .build();

        // Ön plan servisi uygulamayı arka planda (ekran kapalıyken) ayakta tutar; yoksa Android
        // uygulamayı dondurur ve saatin düğmeleri cevapsız kalır. Servis uygulama ekrandayken
        // başlatılabilir; başlatılamazsa yalnızca bildirim gösterilir.
        if (!WatchService.running()) {
            try {
                ctx.startForegroundService(new Intent(ctx, WatchService.class));
            } catch (Exception ignored) {
            }
        }
        Notifications.post(ctx, Notifications.ID_WATCH, current);
    }

    private static Notification.Action action(Context ctx, int iconRes, String title, String cmd) {
        Intent i = new Intent(ctx, WatchReceiver.class).setAction(ACTION + "." + cmd).putExtra(EXTRA_CMD, cmd);
        PendingIntent pi = PendingIntent.getBroadcast(ctx, cmd.hashCode(), i,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Action.Builder(Icon.createWithResource(ctx, iconRes), title, pi).build();
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences("supergym", Context.MODE_PRIVATE);
    }
}
