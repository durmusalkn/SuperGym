package com.supergym.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Saat kumandası bildirimindeki düğmeler (Kilo −, Seti tamamla / Dinlenmeyi bitir, Kilo +). */
public class WatchReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        WatchRemote.command(intent.getStringExtra(WatchRemote.EXTRA_CMD));
    }
}
