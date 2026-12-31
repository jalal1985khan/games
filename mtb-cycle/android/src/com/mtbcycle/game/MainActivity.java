package com.mtbcycle.game;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;

/** Full-screen window around the web game, which is packed inside the app as assets/index.html. */
public class MainActivity extends Activity {
  private static final String HOST = "appassets.androidplatform.net"; // reserved by Android for local content
  private WebView web;

  private boolean isTv() {
    PackageManager pm = getPackageManager();
    UiModeManager ui = (UiModeManager) getSystemService(UI_MODE_SERVICE);
    return getIntent().getBooleanExtra("tv", false)
        || ui.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION
        || pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK)
        || !pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN);
  }

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) getWindow().getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
    boolean tv = isTv();
    if (tv) setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);
    web = new WebView(this);
    web.setBackgroundColor(Color.BLACK);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        if (!HOST.equals(r.getUrl().getHost())) return null;
        try {
          if ("/index.html".equals(r.getUrl().getPath())) return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
        } catch (IOException e) { /* answered below */ }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; } // the game never leaves its page
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    });
    setContentView(web);
    web.setFocusable(true); web.setFocusableInTouchMode(true); web.requestFocus();
    web.loadUrl("https://" + HOST + "/index.html" + (tv ? "?tv" : ""));
    fullScreen();
  }

  @SuppressWarnings("deprecation") // still the one way that covers every Android version here
  private void fullScreen() {
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }
  @Override public void onWindowFocusChanged(boolean on) { super.onWindowFocusChanged(on); if (on) fullScreen(); }

  @Override public boolean dispatchKeyEvent(KeyEvent e) {
    if (e.getKeyCode() != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(e);
    // Android turns an unhandled B button into Back, but B is the brake
    if (e.getAction() == KeyEvent.ACTION_UP && !e.isCanceled() && (e.getFlags() & KeyEvent.FLAG_FALLBACK) == 0)
      web.evaluateJavascript("!!(window.mtbBack&&window.mtbBack())", (used) -> { if (!"true".equals(used)) finish(); });
    return true;
  }

  @Override protected void onPause() { web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); fullScreen(); }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
