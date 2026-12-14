package com.supergym.app;

import android.app.Notification;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

/**
 * Saat kumandası açıkken uygulamayı arka planda ayakta tutan ön plan servisi. Kendi bir işi
 * yoktur; bildirimi WatchRemote hazırlar.
 */
public class WatchService extends Service {
    private static WatchService instance;

    static boolean running() {
        return instance != null;
    }

    static void stopRunning() {
        if (instance == null) return;
        instance.stopForeground(STOP_FOREGROUND_REMOVE);
        instance.stopSelf();
        instance = null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // startForegroundService'ten sonra startForeground her durumda çağrılmalı; kumanda bu
        // arada kapandıysa geçici bir bildirimle başlayıp hemen durulur.
        Notification n = WatchRemote.notification();
        boolean off = n == null;
        if (off) n = Notifications.builder(this, Notifications.CH_WATCH).setContentTitle("Saat kumandası").build();
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(Notifications.ID_WATCH, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(Notifications.ID_WATCH, n);
        }
        if (off) stopRunning();
        return START_NOT_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // Uygulama son kullanılanlardan kaydırılınca arayüz kapanır; kumanda da kapanır.
        WatchRemote.stop(this);
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        if (instance == this) instance = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
