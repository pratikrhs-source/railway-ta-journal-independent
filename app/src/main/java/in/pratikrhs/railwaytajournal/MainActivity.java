package in.pratikrhs.railwaytajournal;

import android.app.Activity;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.util.Base64;
import android.widget.Toast;
import android.graphics.Color;

import androidx.webkit.WebViewAssetLoader;

import java.io.OutputStream;

public class MainActivity extends Activity {
    private WebView webView;
    private WebViewAssetLoader assetLoader;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(16, 42, 67));
        getWindow().setNavigationBarColor(Color.rgb(16, 42, 67));

        assetLoader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();

        webView = new WebView(this);
        setContentView(webView);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        // The bridge is exposed only to the bundled, trusted app. External navigation is blocked.
        webView.addJavascriptInterface(new PdfBridge(), "AndroidPdf");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri requestUri = request.getUrl();
                String requestPath = requestUri.getPath();
                // Vite builds root-relative URLs such as /assets/app-xxxxx.js.
                // The app is bundled under Android assets/www/, so map every
                // root-relative request into that bundled web root.
                if (requestPath != null && !requestPath.startsWith("/assets/www/")) {
                    String bundledPath = "/assets/www" +
                        (requestPath.startsWith("/") ? requestPath : "/" + requestPath);
                    requestUri = requestUri.buildUpon().encodedPath(bundledPath).build();
                }
                return assetLoader.shouldInterceptRequest(requestUri);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !"appassets.androidplatform.net".equals(request.getUrl().getHost());
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (url != null && url.startsWith("https://appassets.androidplatform.net/")) {
                    installBlobDownloadHandler();
                }
            }
        });
        webView.setWebChromeClient(new WebChromeClient());
        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
    }

    private void installBlobDownloadHandler() {
        String js = "(function(){"
          + "if(window.__railwayPdfBridgeInstalled)return;window.__railwayPdfBridgeInstalled=true;"
          + "const original=URL.createObjectURL.bind(URL);const map=new Map();"
          + "URL.createObjectURL=function(blob){const u=original(blob);map.set(u,blob);return u;};"
          + "document.addEventListener('click',function(ev){let a=ev.target;"
          + "while(a&&a.tagName!=='A')a=a.parentElement;if(!a)return;"
          + "let u=a.href||'';if(!u.startsWith('blob:')||!a.hasAttribute('download'))return;"
          + "let b=map.get(u);if(!b)return;ev.preventDefault();ev.stopImmediatePropagation();"
          + "let name=a.getAttribute('download')||'Railway-TA-Journal.pdf';"
          + "b.arrayBuffer().then(buf=>{let bytes=new Uint8Array(buf),bin='';"
          + "for(let i=0;i<bytes.length;i+=32768)bin+=String.fromCharCode.apply(null,bytes.subarray(i,Math.min(i+32768,bytes.length)));"
          + "AndroidPdf.saveBase64File(btoa(bin),b.type||'application/pdf',name);})"
          + ".catch(err=>console.error('PDF bridge error',err));"
          + "},true);})();";
        webView.evaluateJavascript(js, null);
    }

    private class PdfBridge {
        @JavascriptInterface
        public void saveBase64File(String base64, String mimeType, String fileName) {
            runOnUiThread(() -> {
                try {
                    byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                    String safeName = (fileName == null || fileName.trim().isEmpty())
                        ? "Railway-TA-Journal.pdf" : fileName;
                    safeName = safeName.replace("/", "_").replace("\\", "_")
                        .replace(":", "_").replace("*", "_").replace("?", "_")
                        .replace("\"", "_").replace("<", "_").replace(">", "_").replace("|", "_");
                    if (!safeName.toLowerCase().endsWith(".pdf")) safeName += ".pdf";

                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Downloads.MIME_TYPE,
                        (mimeType == null || mimeType.isEmpty()) ? "application/pdf" : mimeType);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    values.put(MediaStore.Downloads.IS_PENDING, 1);

                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) throw new Exception("ফাইল তৈরি করা যায়নি");
                    try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                        if (out == null) throw new Exception("ফাইল লেখা যায়নি");
                        out.write(bytes);
                        out.flush();
                    }
                    ContentValues done = new ContentValues();
                    done.put(MediaStore.Downloads.IS_PENDING, 0);
                    getContentResolver().update(uri, done, null, null);
                    Toast.makeText(MainActivity.this, "PDF Downloads ফোল্ডারে সেভ হয়েছে", Toast.LENGTH_LONG).show();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "PDF সেভ হয়নি: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
