package com.mtbcycle.game;

import android.Manifest;
import android.app.Activity;
import android.app.UiModeManager;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.InputDevice;
import android.view.InputEvent;
import android.view.KeyEvent;
import android.hardware.input.InputManager;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;

/** Full-screen window around the web games: assets/index.html is the menu, each game has its own folder. */
public class MainActivity extends Activity implements InputManager.InputDeviceListener {
  private static final String HOST = "appassets.androidplatform.net"; // reserved by Android for local content
  private WebView web;
  private Updater updater;
  private InputManager inputs;
  private int activeDevice = -1;
  private static final int MIC = 7;
  private PermissionRequest asking; // the page waits here while Android asks for the microphone
  @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
    if (code != MIC || asking == null) return;
    PermissionRequest r = asking; asking = null;
    if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) r.grant(r.getResources()); else r.deny();
  }
  @Override public void onInputDeviceAdded(int id) {}
  @Override public void onInputDeviceChanged(int id) {}
  @Override public void onInputDeviceRemoved(int id) {
    sent = "";
    web.evaluateJavascript("window.mtbGone && window.mtbGone(" + id + ")", null); // games for two people follow every controller
    if (id != activeDevice) return;
    activeDevice = -1;
    web.evaluateJavascript("window.mtbDisconnect && window.mtbDisconnect()", null);
  }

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
    inputs = (InputManager) getSystemService(INPUT_SERVICE);
    inputs.registerInputDeviceListener(this, null);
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
          String p = r.getUrl().getPath();
          if (p != null && p.length() > 1 && !p.contains("..")) return new WebResourceResponse(p.endsWith(".html") ? "text/html" : p.endsWith(".json") ? "application/json" : p.endsWith(".jpg") ? "image/jpeg" : "application/octet-stream", p.endsWith(".jpg") ? null : "utf-8", getAssets().open(p.substring(1)));
        } catch (IOException e) { /* answered below */ }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); } // only between the menu and the games inside the app
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() { // the microphone, for the duck that jumps when you quack; nothing else is ever allowed
      @Override public void onPermissionRequest(PermissionRequest r) {
        if (!HOST.equals(r.getOrigin().getHost()) || r.getResources().length != 1 || !PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r.getResources()[0])) { r.deny(); return; }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) { r.grant(r.getResources()); return; }
        if (asking != null) asking.deny();
        asking = r; requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, MIC);
      }
      @Override public void onPermissionRequestCanceled(PermissionRequest r) { if (asking == r) asking = null; }
    });
    updater = new Updater(this, web); web.addJavascriptInterface(updater, "App"); // only the pages packed in this app are ever opened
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

  // Controllers go straight to the game: Android already knows most of them, the web view does not
  private static final int[] AXES = { MotionEvent.AXIS_X, MotionEvent.AXIS_Y, MotionEvent.AXIS_Z, MotionEvent.AXIS_RZ, MotionEvent.AXIS_HAT_X, MotionEvent.AXIS_HAT_Y };
  private String sent = "";

  private static boolean fromPad(InputEvent e) {
    InputDevice d = e.getDevice();
    int s = e.getSource() | (d == null ? 0 : d.getSources());
    return (s & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD || (s & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
  }
  private static float max(MotionEvent e, int a, int b, int h) { return h < 0 ? Math.max(e.getAxisValue(a), e.getAxisValue(b)) : Math.max(e.getHistoricalAxisValue(a, h), e.getHistoricalAxisValue(b, h)); }

  @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
    if ((e.getSource() & InputDevice.SOURCE_JOYSTICK) != InputDevice.SOURCE_JOYSTICK || e.getAction() != MotionEvent.ACTION_MOVE) return super.dispatchGenericMotionEvent(e);
    activeDevice = e.getDeviceId();
    StringBuilder js = new StringBuilder();
    for (int i = 0; i <= e.getHistorySize(); i++) { // every step in between too, so quick taps are not lost
      int h = i < e.getHistorySize() ? i : -1;
      StringBuilder b = new StringBuilder("mtbAxes(");
      for (int a : AXES) b.append(Math.round((h < 0 ? e.getAxisValue(a) : e.getHistoricalAxisValue(a, h)) * 20) / 20f).append(',');
      b.append(Math.round(max(e, MotionEvent.AXIS_LTRIGGER, MotionEvent.AXIS_BRAKE, h) * 10) / 10f).append(',').append(Math.round(max(e, MotionEvent.AXIS_RTRIGGER, MotionEvent.AXIS_GAS, h) * 10) / 10f).append(',').append(e.getDeviceId()).append(");"); // the device tells two players apart
      String s = b.toString(); if (!s.equals(sent)) { sent = s; js.append(s); }
    }
    if (js.length() > 0) web.evaluateJavascript("if(window.mtbAxes){" + js + "}", null);
    return true;
  }

  private boolean padKey(KeyEvent e) {
    int c = e.getKeyCode();
    boolean pad = fromPad(e), dpad = c >= KeyEvent.KEYCODE_DPAD_UP && c <= KeyEvent.KEYCODE_DPAD_CENTER;
    if (!KeyEvent.isGamepadButton(c) && !(dpad && (pad || isTv())) && !(pad && c == KeyEvent.KEYCODE_UNKNOWN)) return false;
    if (pad || KeyEvent.isGamepadButton(c)) activeDevice = e.getDeviceId();
    if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() > 0) return true;
    int id = c == KeyEvent.KEYCODE_UNKNOWN ? 1000 + e.getScanCode() : c;
    web.evaluateJavascript("!!(window.mtbKey&&mtbKey(" + id + "," + (e.getAction() == KeyEvent.ACTION_DOWN) + "," + e.getDeviceId() + "))", null);
    return true;
  }

  @Override public boolean dispatchKeyEvent(KeyEvent e) {
    if (padKey(e)) return true;
    if (e.getKeyCode() != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(e);
    if (e.getAction() == KeyEvent.ACTION_UP && !e.isCanceled())
      web.evaluateJavascript("!!(window.mtbBack&&window.mtbBack())", (used) -> { if (!"true".equals(used)) finish(); });
    return true;
  }

  @Override protected void onPause() { sent = ""; web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); fullScreen(); updater.resumed(); }
  @Override protected void onDestroy() { inputs.unregisterInputDeviceListener(this); updater.close(); web.destroy(); super.onDestroy(); }
}
