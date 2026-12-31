package com.mtbcycle.game;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Downloads a newer APK and hands it to Android's own installer, which always asks the player first.
 * The menu page (hub/index.html) finds the newest release and calls this as `App`.
 * Android refuses an APK that is not signed with the same key as the installed app.
 */
class Updater extends BroadcastReceiver {
  private static final String FROM = "https://github.com/jalal1985khan/games/releases/download/", DONE = "com.mtbcycle.game.INSTALL";
  private final MainActivity app;
  private final WebView web;
  private volatile String state = ""; // "", "0".."100", "install"
  private String waiting; // address to go on with once the player has allowed installs

  Updater(MainActivity app, WebView web) {
    this.app = app; this.web = web;
    IntentFilter f = new IntentFilter(DONE);
    if (Build.VERSION.SDK_INT >= 33) app.registerReceiver(this, f, Context.RECEIVER_NOT_EXPORTED); else app.registerReceiver(this, f);
  }

  @JavascriptInterface public int version() {
    try { return app.getPackageManager().getPackageInfo(app.getPackageName(), 0).versionCode; } catch (Exception e) { return Integer.MAX_VALUE; }
  }
  @JavascriptInterface public String state() { return state; }

  @JavascriptInterface public void update(String url) {
    app.runOnUiThread(() -> {
      if (!state.isEmpty() || url == null || !url.startsWith(FROM) || url.contains("..")) return;
      if (allowed()) { start(url); return; }
      waiting = url; tell("allow");
      for (Intent i : new Intent[] { new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + app.getPackageName())), new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES), new Intent(Settings.ACTION_SECURITY_SETTINGS), new Intent(Settings.ACTION_SETTINGS) }) {
        try { app.startActivity(i); return; } catch (Exception e) { /* some TVs do not have this screen: try the next one */ }
      }
    });
  }

  private boolean allowed() { return Build.VERSION.SDK_INT < 26 || app.getPackageManager().canRequestPackageInstalls(); }

  void resumed() {
    String url = waiting; if (url == null) return;
    waiting = null; if (allowed()) start(url); else tell("denied");
  }

  private void start(String url) { state = "0"; tell("0"); new Thread(() -> download(url), "update").start(); }

  private void download(String url) {
    PackageInstaller box = app.getPackageManager().getPackageInstaller();
    int id = -1;
    HttpURLConnection net = null;
    try {
      net = (HttpURLConnection) new URL(url).openConnection();
      net.setConnectTimeout(15000); net.setReadTimeout(30000);
      if (net.getResponseCode() != 200) throw new java.io.IOException("HTTP " + net.getResponseCode());
      long size = net.getContentLength(), got = 0;
      PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
      p.setAppPackageName(app.getPackageName());
      id = box.createSession(p);
      try (PackageInstaller.Session s = box.openSession(id)) {
        try (InputStream in = net.getInputStream(); OutputStream out = s.openWrite("app", 0, size)) {
          byte[] b = new byte[65536]; int shown = 0;
          for (int n; (n = in.read(b)) > 0; ) {
            out.write(b, 0, n); got += n;
            int pc = size > 0 ? (int) (got * 100 / size) : 0; if (pc != shown) { shown = pc; state = "" + pc; tell(state); }
          }
          s.fsync(out);
        }
        if (size > 0 && got != size) throw new java.io.IOException("Download stopped early");
        state = "install"; tell(state);
        Intent i = new Intent(DONE).setPackage(app.getPackageName());
        s.commit(PendingIntent.getBroadcast(app, id, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)).getIntentSender());
      }
    } catch (Exception e) {
      android.util.Log.w("Updater", "Update failed", e);
      if (id >= 0) try { box.abandonSession(id); } catch (Exception x) { /* already gone */ }
      state = ""; tell("failed");
    } finally { if (net != null) net.disconnect(); }
  }

  // What Android's installer answers
  @Override public void onReceive(Context c, Intent i) {
    int code = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
    if (code == PackageInstaller.STATUS_PENDING_USER_ACTION) {
      Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
      try { app.startActivity(ask); return; } catch (Exception e) { android.util.Log.w("Updater", "No installer", e); }
    }
    state = "";
    if (code != PackageInstaller.STATUS_SUCCESS) {
      android.util.Log.w("Updater", "Install: " + code + " " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
      tell(code == PackageInstaller.STATUS_FAILURE_ABORTED ? "stopped" : code == PackageInstaller.STATUS_FAILURE_STORAGE ? "space" : "failed");
    }
  }

  private void tell(String s) { app.runOnUiThread(() -> web.evaluateJavascript("window.appUpdate&&appUpdate('" + s + "')", null)); }
  void close() { app.unregisterReceiver(this); }
}
