package com.kylogram.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Prikazuje index.html iz APK-a i dodaje samo ono što WebView sam ne zna. */
public class MainActivity extends Activity {
    // Podaci (localStorage, IndexedDB) vezani su uz ovu adresu; njezina promjena izgubila bi ih.
    private static final String HOST = "appassets.androidplatform.net";
    private static final int PICK = 1, CAMERA = 2, SAVE = 3;

    private WebView web;
    private FrameLayout root;
    private ValueCallback<Uri[]> chooser;
    private String photo, pendingText;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOST.equals(request.getUrl().getHost());
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if ("blob".equals(url.getScheme()) || "data".equals(url.getScheme())) return null;
                if (HOST.equals(url.getHost()) && "/".equals(url.getPath())) {
                    try {
                        return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
                    } catch (IOException ignored) { }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                finishChooser(null);
                chooser = callback;
                try {
                    if (params.isCaptureEnabled()) openCamera();
                    else startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK);
                } catch (ActivityNotFoundException e) {
                    finishChooser(null);
                    message("Na uređaju nema aplikacije za ovu radnju.");
                }
                return true;
            }
        });
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        root.addView(web);
        if (Build.VERSION.SDK_INT >= 35) {
            // Od Androida 15 aplikacija se crta i ispod traka sustava, pa ih stranica preko ovog ruba ne dira.
            getWindow().setNavigationBarContrastEnforced(false);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets edge = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edge.left, edge.top, edge.right, edge.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        // Android 16 više ne zove onBackPressed.
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        web.loadUrl("https://" + HOST + "/");
    }

    private void openCamera() {
        if (photo != null) CacheProvider.file(this, photo).delete();
        photo = "foto-" + System.currentTimeMillis() + ".jpg";
        Uri uri = CacheProvider.uri(photo);
        Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE)
            .putExtra(MediaStore.EXTRA_OUTPUT, uri)
            .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        intent.setClipData(ClipData.newRawUri("", uri));
        startActivityForResult(intent, CAMERA);
    }

    private void finishChooser(Uri uri) {
        if (chooser != null) chooser.onReceiveValue(uri == null ? null : new Uri[] {uri});
        chooser = null;
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        boolean ok = result == RESULT_OK;
        if (request == PICK) finishChooser(ok && data != null ? data.getData() : null);
        if (request == CAMERA) finishChooser(ok && photo != null && CacheProvider.file(this, photo).length() > 0 ? CacheProvider.uri(photo) : null);
        if (request == SAVE) {
            String text = pendingText;
            pendingText = null;
            if (!ok || data == null || text == null) return;
            try (OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) {
                out.write(text.getBytes(StandardCharsets.UTF_8));
                web.evaluateJavascript("backupSaved()", null);
                message("Backup je spremljen.");
            } catch (Exception e) {
                message("Backup NIJE spremljen. Pokušaj ponovno na drugo mjesto.");
            }
        }
    }

    private void message(String text) {
        web.evaluateJavascript("toast(_('" + text + "'))", null); // prijevode ima samo stranica
    }

    @Override public void onBackPressed() { back(); }

    private void back() {
        web.evaluateJavascript("nativeBack()", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    private class Bridge {
        /** Podsjetnik otvara u kalendaru, a backup sprema gdje korisnik odabere. */
        @JavascriptInterface public void save(String name, String text) {
            runOnUiThread(() -> {
                try {
                    if (name.endsWith(".ics")) openCalendar(name, text);
                    else {
                        pendingText = text;
                        startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType("application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE);
                    }
                } catch (ActivityNotFoundException | IOException e) {
                    message("Na uređaju nema aplikacije za ovu radnju.");
                }
            });
        }

        /** Trake sustava prate temu aplikacije. */
        @JavascriptInterface public void bars(String color, boolean light) {
            runOnUiThread(() -> {
                int value = Color.parseColor(color);
                root.setBackgroundColor(value); // od Androida 15 boja ispod traka dolazi odavde
                if (Build.VERSION.SDK_INT >= 35) {
                    int both = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    getWindow().getInsetsController().setSystemBarsAppearance(light ? both : 0, both);
                    return;
                }
                getWindow().setStatusBarColor(value);
                getWindow().setNavigationBarColor(value);
                getWindow().getDecorView().setSystemUiVisibility(light
                    ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
            });
        }
    }

    private void openCalendar(String name, String text) throws IOException {
        File file = CacheProvider.file(this, name);
        try (OutputStream out = new FileOutputStream(file)) { out.write(text.getBytes(StandardCharsets.UTF_8)); }
        Uri uri = CacheProvider.uri(file.getName());
        Intent view = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "text/calendar").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        // ICS prijavljuju i aplikacije koje nisu kalendar, pa se prvo traži ona koja prima nove događaje.
        ComponentName calendar = new Intent(Intent.ACTION_INSERT).setType("vnd.android.cursor.dir/event").resolveActivity(getPackageManager());
        if (calendar != null && !"android".equals(calendar.getPackageName())) {
            try {
                startActivity(new Intent(view).setPackage(calendar.getPackageName()));
                return;
            } catch (ActivityNotFoundException ignored) { }
        }
        try {
            startActivity(view);
        } catch (ActivityNotFoundException e) {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/calendar").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri("", uri));
            startActivity(Intent.createChooser(send, null));
        }
    }
}
