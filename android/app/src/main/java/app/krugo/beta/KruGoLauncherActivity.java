package app.krugo.beta;

import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import com.google.androidbrowserhelper.trusted.LauncherActivity;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;

public final class KruGoLauncherActivity extends LauncherActivity {
    private static final String HOME = "https://krugo-beta-tzyr.onrender.com/?app=1";
    private final Handler main = new Handler(Looper.getMainLooper());
    private TextView status;
    private Button retry;
    private ProgressBar spinner;
    private boolean checking;
    private boolean stopped;
    private final boolean russian = "ru".equals(Locale.getDefault().getLanguage());
    private String tr(String en,String ru){return russian?ru:en;}
    @Override protected boolean shouldLaunchImmediately(){return false;}
    @Override protected Uri getUrlForIntent(Intent intent){return null;}
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        if(isFinishing())return;
        LinearLayout page=new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);page.setGravity(Gravity.CENTER);page.setPadding(32,32,32,32);
        page.setBackgroundColor(Color.rgb(21,23,28));
        ImageView icon=new ImageView(this);icon.setImageResource(R.drawable.krugo_icon);
        page.addView(icon,new LinearLayout.LayoutParams(dp(64),dp(64)));
        status=new TextView(this);status.setTextColor(Color.WHITE);status.setTextSize(15);status.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams textParams=new LinearLayout.LayoutParams(-1,-2);textParams.topMargin=dp(18);page.addView(status,textParams);
        spinner=new ProgressBar(this);spinner.setIndeterminateTintList(ColorStateList.valueOf(Color.rgb(255,172,112)));page.addView(spinner,new LinearLayout.LayoutParams(dp(26),dp(26)));
        retry=new Button(this);retry.setText(tr("Try again","Повторить"));retry.setOnClickListener(v->connect());page.addView(retry);
        setContentView(page);connect();
    }
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private void connect(){
        if(checking||isFinishing()||stopped)return;checking=true;
        status.setText(tr("Connecting to KruGo…","Подключение к KruGo…"));retry.setVisibility(android.view.View.GONE);spinner.setVisibility(android.view.View.VISIBLE);
        new Thread(()->{
            boolean ok=false;
            HttpURLConnection conn=null;
            try{
                conn=(HttpURLConnection)new URL(HOME).openConnection();
                conn.setConnectTimeout(20000);conn.setReadTimeout(65000);conn.setInstanceFollowRedirects(false);
                conn.setUseCaches(false);conn.setRequestProperty("Accept","text/html");
                ok=conn.getResponseCode()==200&&conn.getContentType()!=null&&conn.getContentType().contains("text/html");
            }catch(Exception e){Log.w("KruGoLaunch","Connection check failed",e);}
            finally{if(conn!=null)conn.disconnect();}
            final boolean ready=ok;
            main.post(()->{if(stopped||isFinishing()||isDestroyed())return;checking=false;
                if(!ready){failure(tr("KruGo is temporarily unavailable. Check your internet connection and try again.","KruGo временно недоступен. Проверьте интернет и повторите попытку."));return;}
                try{launchTwa();}catch(RuntimeException e){Log.e("KruGoLaunch","Browser launch failed",e);failure(tr("Could not open KruGo. Update your browser and try again.","Не удалось открыть KruGo. Обновите браузер и повторите попытку."));}
            });
        },"krugo-connect").start();
    }
    private void failure(String message){status.setText(message);spinner.setVisibility(android.view.View.GONE);retry.setVisibility(android.view.View.VISIBLE);}
    @Override protected void onDestroy(){stopped=true;main.removeCallbacksAndMessages(null);super.onDestroy();}
}
