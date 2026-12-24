/**
 * Bell call screen (test build): an Android full-screen "incoming call" for the courier bell.
 * Adds: a call Activity that shows over the lock screen and rings, a notifier that posts a
 * notification with a fullScreenIntent, and a short foreground service that fires the test call
 * after 10 seconds so the phone can be locked first.
 *
 * Nothing here talks to the server: the accept/reject buttons only close the screen.
 */
const { withAndroidManifest, withDangerousMod, AndroidConfig } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const KOTLIN = String.raw`
package __PKG__.bellcall

import android.app.Activity
import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.app.NotificationCompat

private const val CHANNEL_CALL = "bell_call_v1"
private const val CHANNEL_CALL_FALLBACK = "bell_call_fb_v1"
private const val CHANNEL_TIMER = "bell_test_timer_v1"
private const val CALL_NOTIF_ID = 7421
private const val TIMER_NOTIF_ID = 7422
private const val ACTION_ACCEPT = "com.otlobabis.app.bellcall.ACCEPT"
private const val ACTION_REJECT = "com.otlobabis.app.bellcall.REJECT"

/** Posts the call notification. The full-screen intent is what takes over a locked phone. */
object BellNotifier {
    fun canUseFullScreen(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < 34) return true
        return try {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.canUseFullScreenIntent()
        } catch (e: Throwable) {
            true
        }
    }

    private fun channel(context: Context, id: String, name: String, withSound: Boolean) {
        if (Build.VERSION.SDK_INT < 26) return
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (nm.getNotificationChannel(id) != null) return
        val ch = NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH)
        ch.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        ch.setShowBadge(true)
        if (withSound) {
            val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
            ch.setSound(
                uri,
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            ch.enableVibration(true)
            ch.vibrationPattern = longArrayOf(0, 700, 500, 700, 500)
        } else {
            ch.setSound(null, null)
            ch.enableVibration(false)
        }
        nm.createNotificationChannel(ch)
    }

    fun show(context: Context, title: String, shop: String, total: String, order: String) {
        val fsi = canUseFullScreen(context)
        val chan = if (fsi) CHANNEL_CALL else CHANNEL_CALL_FALLBACK
        channel(context, chan, if (fsi) "جرس المندوب" else "جرس المندوب احتياطي", !fsi)

        val full = Intent(context, BellCallActivity::class.java).apply {
            putExtra("title", title)
            putExtra("shop", shop)
            putExtra("total", total)
            putExtra("order", order)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        val fullPi = PendingIntent.getActivity(
            context,
            CALL_NOTIF_ID,
            full,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        fun action(actionName: String, label: String, code: Int): NotificationCompat.Action {
            val i = Intent(context, BellActionReceiver::class.java).apply {
                setAction(actionName)
                putExtra("order", order)
            }
            val pi = PendingIntent.getBroadcast(
                context,
                code,
                i,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            return NotificationCompat.Action.Builder(0, label, pi).build()
        }

        val n = NotificationCompat.Builder(context, chan)
            .setSmallIcon(context.applicationInfo.icon)
            .setContentTitle(title)
            .setContentText(shop + " - " + total)
            .setStyle(NotificationCompat.BigTextStyle().bigText(shop + " - " + total + " - " + order))
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setShowWhen(true)
            .setFullScreenIntent(fullPi, true)
            .setContentIntent(fullPi)
            .addAction(action(ACTION_REJECT, "رفض", 1))
            .addAction(action(ACTION_ACCEPT, "قبول", 2))
            .setTimeoutAfter(30L * 60L * 1000L)
            .build()

        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(CALL_NOTIF_ID, n)
    }

    fun cancel(context: Context) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.cancel(CALL_NOTIF_ID)
    }
}

/** The full-screen ringing screen. Shows over the lock screen and rings until an answer. */
class BellCallActivity : Activity() {
    private var player: MediaPlayer? = null
    private var vibrator: Vibrator? = null

    override fun onCreate(savedInstanceState: android.os.Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        }
        window.addFlags(
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD
        )
        window.setBackgroundDrawable(ColorDrawable(Color.parseColor("#00211A")))

        val mode = intent?.getStringExtra("mode") ?: "call"
        if (mode == "test") {
            BellTestService.start(this)
            finish()
            return
        }
        if (mode == "settings") {
            openFullScreenSettings()
            finish()
            return
        }
        try {
            val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
            if (Build.VERSION.SDK_INT >= 26) km.requestDismissKeyguard(this, null)
        } catch (e: Throwable) {
        }
        buildUi()
        startRinging(mode != "silent")
    }

    private fun openFullScreenSettings() {
        try {
            val i = if (Build.VERSION.SDK_INT >= 34) {
                Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + packageName))
            } else {
                Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(i)
        } catch (e: Throwable) {
            Toast.makeText(this, "افتح إعدادات التطبيق واسمح بالشاشة الكاملة", Toast.LENGTH_LONG).show()
        }
    }

    private fun dp(v: Int): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    private fun label(text: String, size: Float, color: String, bold: Boolean, top: Int): TextView {
        val t = TextView(this)
        t.text = text
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
        t.setTextColor(Color.parseColor(color))
        t.gravity = Gravity.CENTER
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD)
        val lp = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        )
        lp.topMargin = dp(top)
        t.layoutParams = lp
        return t
    }

    private fun buildUi() {
        val root = LinearLayout(this)
        root.orientation = LinearLayout.VERTICAL
        root.setBackgroundColor(Color.parseColor("#00211A"))
        root.gravity = Gravity.CENTER_HORIZONTAL
        root.setPadding(dp(24), dp(60), dp(24), dp(36))
        root.layoutDirection = View.LAYOUT_DIRECTION_RTL

        val title = intent?.getStringExtra("title") ?: "مكالمة من الإدارة"
        val shop = intent?.getStringExtra("shop") ?: "مطعم البركة"
        val total = intent?.getStringExtra("total") ?: "410 ج.م"
        val order = intent?.getStringExtra("order") ?: "#1234"

        root.addView(label("جرس", 40f, "#F2B51D", true, 0))
        root.addView(label(title, 20f, "#F2B51D", true, 18))
        root.addView(label(order, 40f, "#FFFFFF", true, 10))
        root.addView(label(shop, 22f, "#FFFFFF", false, 14))
        root.addView(label(total, 24f, "#F2B51D", true, 8))
        root.addView(label("نسخة تجربة - مفيش سيرفر", 13f, "#9BB3AC", false, 18))

        val spacer = View(this)
        spacer.layoutParams = LinearLayout.LayoutParams(1, 0, 1f)
        root.addView(spacer)

        val row = LinearLayout(this)
        row.orientation = LinearLayout.HORIZONTAL
        row.layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(68))

        val accept = Button(this)
        accept.text = "قبول"
        accept.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
        accept.setTextColor(Color.WHITE)
        accept.setBackgroundColor(Color.parseColor("#1F8A5B"))
        accept.layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f)
        accept.setOnClickListener { answer("قبول") }

        val reject = Button(this)
        reject.text = "رفض"
        reject.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
        reject.setTextColor(Color.WHITE)
        reject.setBackgroundColor(Color.parseColor("#D64545"))
        val rlp = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f)
        rlp.marginStart = dp(12)
        rlp.marginEnd = dp(12)
        reject.layoutParams = rlp
        reject.setOnClickListener { answer("رفض") }

        row.addView(reject)
        row.addView(accept)
        root.addView(row)

        setContentView(root)
    }

    private fun answer(what: String) {
        stopRinging()
        BellNotifier.cancel(this)
        Toast.makeText(this, what + " - تجربة، مفيش حاجة اتبعتت للسيرفر", Toast.LENGTH_LONG).show()
        finish()
    }

    private fun startRinging(withSound: Boolean) {
        if (withSound) {
            try {
                val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
                player = MediaPlayer().apply {
                    setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build()
                    )
                    setDataSource(this@BellCallActivity, uri)
                    isLooping = true
                    prepare()
                    start()
                }
            } catch (e: Throwable) {
            }
        }
        try {
            vibrator = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
            val pattern = longArrayOf(0, 700, 500, 700, 500)
            if (Build.VERSION.SDK_INT >= 26) {
                vibrator?.vibrate(VibrationEffect.createWaveform(pattern, 0))
            } else {
                @Suppress("DEPRECATION")
                vibrator?.vibrate(pattern, 0)
            }
        } catch (e: Throwable) {
        }
    }

    private fun stopRinging() {
        try {
            player?.stop()
            player?.release()
        } catch (e: Throwable) {
        }
        player = null
        try {
            vibrator?.cancel()
        } catch (e: Throwable) {
        }
        vibrator = null
    }

    override fun onDestroy() {
        stopRinging()
        super.onDestroy()
    }
}

/** The notification buttons work without opening the app. Test build: they only say what was pressed. */
class BellActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val what = when (intent.action) {
            ACTION_ACCEPT -> "قبول"
            ACTION_REJECT -> "رفض"
            else -> "؟"
        }
        BellNotifier.cancel(context)
        Toast.makeText(context, what + " - تجربة، مفيش حاجة اتبعتت للسيرفر", Toast.LENGTH_LONG).show()
    }
}

/** Test only: waits 10 seconds, then posts the call so the phone can be locked first. */
class BellTestService : Service() {
    private val handler = Handler(Looper.getMainLooper())

    private val fire = Runnable {
        try {
            BellNotifier.show(this, "مكالمة من الإدارة", "مطعم البركة", "410 ج.م", "#1234")
        } catch (e: Throwable) {
        }
        try {
            stopForeground(true)
        } catch (e: Throwable) {
        }
        stopSelf()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (Build.VERSION.SDK_INT >= 26) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (nm.getNotificationChannel(CHANNEL_TIMER) == null) {
                nm.createNotificationChannel(
                    NotificationChannel(CHANNEL_TIMER, "تجربة الجرس", NotificationManager.IMPORTANCE_LOW)
                )
            }
        }
        val n = NotificationCompat.Builder(this, CHANNEL_TIMER)
            .setSmallIcon(applicationInfo.icon)
            .setContentTitle("جرّب المكالمة")
            .setContentText("هيرن بعد ١٠ ثواني - اقفل الشاشة")
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(true)
            .build()
        startForeground(TIMER_NOTIF_ID, n)
        handler.removeCallbacks(fire)
        handler.postDelayed(fire, 10000L)
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(fire)
        super.onDestroy()
    }

    companion object {
        fun start(context: Context) {
            val i = Intent(context, BellTestService::class.java)
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(i) else context.startService(i)
        }
    }
}
`;

function withBellManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;

    const perms = [
      'android.permission.USE_FULL_SCREEN_INTENT',
      'android.permission.WAKE_LOCK',
      'android.permission.DISABLE_KEYGUARD',
      'android.permission.FOREGROUND_SERVICE',
    ];
    manifest.manifest['uses-permission'] = manifest.manifest['uses-permission'] || [];
    for (const p of perms) {
      const has = manifest.manifest['uses-permission'].some((u) => u.$['android:name'] === p);
      if (!has) manifest.manifest['uses-permission'].push({ $: { 'android:name': p } });
    }

    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    app.activity = app.activity || [];
    const actName = '.bellcall.BellCallActivity';
    if (!app.activity.some((a) => a.$['android:name'] === actName)) {
      app.activity.push({
        $: {
          'android:name': actName,
          'android:exported': 'true',
          'android:excludeFromRecents': 'true',
          'android:launchMode': 'singleInstance',
          'android:taskAffinity': '',
          'android:showWhenLocked': 'true',
          'android:turnScreenOn': 'true',
          'android:theme': '@android:style/Theme.Material.NoActionBar.Fullscreen',
        },
        'intent-filter': [
          {
            action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
            category: [
              { $: { 'android:name': 'android.intent.category.DEFAULT' } },
              { $: { 'android:name': 'android.intent.category.BROWSABLE' } },
            ],
            data: [{ $: { 'android:scheme': 'otlobabiscall', 'android:host': 'bellcall' } }],
          },
        ],
      });
    }

    app.service = app.service || [];
    const svcName = '.bellcall.BellTestService';
    if (!app.service.some((s) => s.$['android:name'] === svcName)) {
      app.service.push({
        $: {
          'android:name': svcName,
          'android:exported': 'false',
          'android:foregroundServiceType': 'shortService',
        },
      });
    }

    app.receiver = app.receiver || [];
    const rcvName = '.bellcall.BellActionReceiver';
    if (!app.receiver.some((r) => r.$['android:name'] === rcvName)) {
      app.receiver.push({ $: { 'android:name': rcvName, 'android:exported': 'false' } });
    }

    return cfg;
  });
}

function withBellSources(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const pkg = (cfg.android && cfg.android.package) || 'com.otlobabis.app';
      const dir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        ...pkg.split('.'),
        'bellcall'
      );
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'BellCall.kt'), KOTLIN.replace(/__PKG__/g, pkg), 'utf8');
      return cfg;
    },
  ]);
}

module.exports = function withBellCall(config) {
  config = withBellManifest(config);
  config = withBellSources(config);
  return config;
};
