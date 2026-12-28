package app.quadmingle.student;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.text.InputType;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.net.URL;
import java.util.Locale;
import javax.net.ssl.HttpsURLConnection;

public final class MainActivity extends Activity {
    private static final String LOCAL = "https://appassets.androidplatform.net";
    private static final int OPEN=10, RECORD=11, SAVE=12;
    private String current=LOCAL;
    private WebView web;
    private PermissionRequest pending;
    private ValueCallback<Uri[]> file;
    private byte[] download;
    private boolean showingError;

    private String origin(Uri uri) {
        if (uri==null || !"https".equals(uri.getScheme()) || uri.getHost()==null ||
            uri.getUserInfo()!=null || (uri.getPort()!=-1 && uri.getPort()!=443)) return "";
        return "https://"+uri.getHost().toLowerCase(Locale.ROOT);
    }
    private void toast(String message) {
        Toast.makeText(this,message,Toast.LENGTH_LONG).show();
    }
    private void open(String url) {
        if (pending!=null) {pending.deny();pending=null;}
        current=url;
        getPreferences(MODE_PRIVATE).edit().putString("server",current).apply();
        web.loadUrl(current+"/");
    }
    private void connect() {
        EditText address=new EditText(this);
        address.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI);
        address.setHint("https://your-college.example");
        address.setSingleLine(true);
        AlertDialog dialog=new AlertDialog.Builder(this)
            .setTitle("Connect your campus")
            .setMessage("Use only the HTTPS address provided by your college. Your on-device demo accounts and posts will stay here.")
            .setView(address).setNegativeButton("Cancel",null).setPositiveButton("Connect",null).create();
        dialog.setOnShowListener(ignore->dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            String raw=address.getText().toString().trim().replaceFirst("/$","");
            String site=origin(Uri.parse(raw));
            if (site.isEmpty()||!raw.equalsIgnoreCase(site)||site.equals(LOCAL)||
                !site.substring(8).matches("[a-z0-9.-]+[.][a-z0-9-]+")) {
                address.setError("Enter a secure site address without a path.");return;
            }
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
            new Thread(()->{
                boolean ok=false;
                try {
                    HttpsURLConnection c=(HttpsURLConnection)new URL(site+"/api/state").openConnection();
                    c.setInstanceFollowRedirects(false);c.setConnectTimeout(12000);c.setReadTimeout(65000);
                    try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                        byte[] buf=new byte[4096];int n;
                        while((n=in.read(buf))!=-1 && out.size()<131072)out.write(buf,0,n);
                        org.json.JSONObject state=new org.json.JSONObject(out.toString("UTF-8"));
                        ok=c.getResponseCode()==200 && state.has("groups") && state.has("colleges") && state.has("demo");
                    }finally{c.disconnect();}
                }catch(Exception ignored){}
                final boolean connected=ok;
                runOnUiThread(()->{
                    if(isFinishing()||isDestroyed()||!dialog.isShowing())return;
                    if(connected){dialog.dismiss();open(site);}
                    else {address.setError("Can't reach QuadMingle at this address. Check your connection and try again.");dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(true);}
                });
            }).start();
        }));
        dialog.show();
    }
    private String type(String path){
        if(path.endsWith(".js"))return "application/javascript";
        if(path.endsWith(".wasm"))return "application/wasm";
        if(path.endsWith(".woff2"))return "font/woff2";
        if(path.endsWith(".svg"))return "image/svg+xml";
        if(path.endsWith(".css"))return "text/css";
        if(path.endsWith(".html"))return "text/html";
        if(path.endsWith(".jpg"))return "image/jpeg";
        if(path.endsWith(".png"))return "image/png";
        return "application/octet-stream";
    }
    private void failure() {
        if (showingError||isFinishing())return;
        showingError=true;
        AlertDialog d=new AlertDialog.Builder(this).setTitle("Can't open campus")
         .setMessage("Check your connection or use the on-device demo.")
         .setPositiveButton("Retry",(a,b)->open(current)).setNegativeButton("Use demo",(a,b)->open(LOCAL)).create();
        d.setOnDismissListener(x->showingError=false);d.show();
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        web=new WebView(this);
        setContentView(web);
        if(Build.VERSION.SDK_INT>=35){
            web.setOnApplyWindowInsetsListener((v,w)->{
                android.graphics.Insets i=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);return w;
            });
        }
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString()+" QuadMingleAndroid/2.2");
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                Uri url=request.getUrl();
                if(!LOCAL.equals(origin(url)))return null;
                String name=url.getPath();
                if(name==null||"/".equals(name))name="/index.html";
                try{
                    if(!name.matches("/[A-Za-z0-9._-]+"))throw new IOException();
                    return new WebResourceResponse(type(name),null,getAssets().open(name.substring(1)));
                }catch(IOException e){
                    return new WebResourceResponse("text/plain","UTF-8",404,"Unavailable",null,new ByteArrayInputStream(new byte[0]));
                }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
                Uri u=req.getUrl();
                if(!req.isForMainFrame())return true;
                if(LOCAL.equals(current)&&"quadmingle://connect".equals(u.toString())){connect();return true;}
                if(current.equals(origin(u)))return false;
                if("https".equals(u.getScheme())&&req.hasGesture()){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(ActivityNotFoundException e){toast("No browser available.");}
                }
                return true;
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                if(r.isForMainFrame())failure();
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse e){
                if(r.isForMainFrame())failure();
            }
            @Override public void onPageFinished(WebView v,String url){
                if(!current.equals(origin(Uri.parse(url))))return;
                if((current+"/").equals(url))v.clearHistory();
                CookieManager.getInstance().flush();
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> result,FileChooserParams p){
                if(file!=null)file.onReceiveValue(null);
                file=result;
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/jpeg","image/png","image/webp","application/pdf"});
                try{startActivityForResult(intent,OPEN);}catch(ActivityNotFoundException e){file.onReceiveValue(null);file=null;}
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest r){
                if(LOCAL.equals(current)||!current.equals(origin(r.getOrigin()))||pending!=null||
                   !java.util.Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)){
                    r.deny();return;
                }
                pending=r;
                if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)grant(true);
                else requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},RECORD);
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest r){if(r==pending)pending=null;}
            @Override public boolean onJsPrompt(WebView v,String url,String msg,String value,JsPromptResult result){
                if(!current.equals(origin(Uri.parse(url)))||!msg.startsWith("QuadMingle.save."))return false;
                String kind=msg.substring("QuadMingle.save.".length());
                if(!kind.matches("pdf|ics|json")||value==null||value.length()>16000000||download!=null){result.cancel();return true;}
                try{
                    download=Base64.decode(value,Base64.DEFAULT);
                    String mime=kind.equals("pdf")?"application/pdf":kind.equals("ics")?"text/calendar":"application/json";
                    Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(mime).putExtra(Intent.EXTRA_TITLE,"QuadMingle."+kind);
                    startActivityForResult(save,SAVE); result.confirm("OK");
                }catch(Exception e){download=null;result.cancel();}
                return true;
            }
        });
        open(getPreferences(MODE_PRIVATE).getString("server",LOCAL));
    }
    private void grant(boolean yes){
        if(pending==null)return;
        if(yes&&current.equals(origin(pending.getOrigin())))pending.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else pending.deny();
        pending=null;
    }
    @Override public void onRequestPermissionsResult(int code,String[] perms,int[] grants){
        super.onRequestPermissionsResult(code,perms,grants);
        if(code==RECORD)grant(grants.length>0&&grants[0]==PackageManager.PERMISSION_GRANTED);
    }
    @Override protected void onActivityResult(int code,int status,Intent data){
        super.onActivityResult(code,status,data);
        Uri uri=status==RESULT_OK&&data!=null?data.getData():null;
        if(code==OPEN&&file!=null){
            file.onReceiveValue(uri!=null&&"content".equals(uri.getScheme())?new Uri[]{uri}:null);file=null;
        }
        if(code==SAVE&&download!=null){
            final byte[] bytes=download;download=null;
            if(uri!=null)new Thread(()->{
                try(OutputStream out=getContentResolver().openOutputStream(uri)){
                    out.write(bytes);
                }catch(Exception e){runOnUiThread(()->toast("Could not save this file."));}
            }).start();
        }
    }
    @Override public void onBackPressed(){
        web.evaluateJavascript("(function(){var d=document.querySelector('dialog[open]');if(d){if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();return true} return false})()",result->{
            if("true".equals(result))return;
            if(web.canGoBack())web.goBack();
            else if(!LOCAL.equals(current))new AlertDialog.Builder(this).setTitle("Leave this campus?")
                .setPositiveButton("Use demo",(d,i)->open(LOCAL)).setNegativeButton("Stay",null).setNeutralButton("Exit",(d,i)->finish()).show();
            else finish();
        });
    }
    @Override protected void onPause(){web.onPause();CookieManager.getInstance().flush();super.onPause();}
    @Override protected void onResume(){super.onResume();web.onResume();}
    @Override protected void onDestroy(){web.destroy();super.onDestroy();}
}
