package nl.jogrol.toestel

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.PowerManager
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.Log

/**
 * Houdt de babyfoon draaiend met het scherm uit en tikt de klok voor de app. Bij de ouder waakt hij ook over
 * de app zelf: komt er te lang geen levensteken, dan gaat het alarm af zonder dat JavaScript daarvoor nodig is.
 */
class WachtService : Service() {
  private val draad = HandlerThread("babyfoon").apply { start() }
  private val klok = Handler(draad.looper)
  private var wakker: PowerManager.WakeLock? = null
  private var wifi: WifiManager.WifiLock? = null
  private var speler: MediaPlayer? = null
  private var alarmAan = false
  private var ouder = false
  private var titel = ""
  private var tekst = ""

  private val slag = object : Runnable {
    override fun run() {
      opTik?.invoke()
      val teken = laatsteTeken
      if (ouder && teken > 0 && !alarmAan && SystemClock.elapsedRealtime() - teken > GEEN_TEKEN) {
        alarm(true, "Geen contact", "Je hoort de baby nu niet")
      }
      klok.postDelayed(this, TIK)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTIE_DEMP || intent?.action == ACTIE_STIL) {
      if (nu == null) {
        stopSelf()
        return START_NOT_STICKY
      }
      if (intent.action == ACTIE_STIL) alarm(false, "", "") else meldingen().cancel(MELDING_GELUID)
      opActie?.invoke(if (intent.action == ACTIE_DEMP) "demp" else "stil")
      return START_NOT_STICKY
    }
    if (intent == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    ouder = intent.getStringExtra("rol") == "ouder"
    titel = intent.getStringExtra("titel") ?: ""
    tekst = intent.getStringExtra("tekst") ?: ""
    kanalen()
    val soort = when {
      Build.VERSION.SDK_INT < Build.VERSION_CODES.R -> if (ouder) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK else 0
      ouder -> ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
      intent.getBooleanExtra("camera", false) -> ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE or ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
      else -> ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
    }
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && soort != 0) startForeground(MELDING_VAST, vast(), soort) else startForeground(MELDING_VAST, vast())
    } catch (e: Exception) {
      Log.e("Babyfoon", "De dienst mocht niet starten", e)
      stopSelf()
      return START_NOT_STICKY
    }
    nu = this
    laatsteTeken = 0
    if (wakker == null) {
      wakker = (getSystemService(Context.POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "babyfoon:wacht").apply { acquire() }
      @Suppress("DEPRECATION")
      val stand = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) WifiManager.WIFI_MODE_FULL_LOW_LATENCY else WifiManager.WIFI_MODE_FULL_HIGH_PERF
      wifi = (applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager).createWifiLock(stand, "babyfoon:wifi").apply { acquire() }
      klok.post(slag)
    }
    return START_NOT_STICKY
  }

  /** App weggeveegd uit de lijst met open apps: dan stopt het hier, en gaat bij de ouder het alarm als dit de babytelefoon was. */
  override fun onTaskRemoved(rootIntent: Intent?) = stopSelf()

  override fun onDestroy() {
    if (nu === this) nu = null
    klok.removeCallbacksAndMessages(null)
    stopGeluid()
    draad.quitSafely()
    wakker?.takeIf { it.isHeld }?.release()
    wifi?.takeIf { it.isHeld }?.release()
    meldingen().cancel(MELDING_GELUID)
    meldingen().cancel(MELDING_ALARM)
    super.onDestroy()
  }

  fun werkBij(nieuweTitel: String, nieuweTekst: String) {
    titel = nieuweTitel
    tekst = nieuweTekst
    toon(MELDING_VAST, vast())
  }

  fun melding(kop: String?, regel: String) {
    if (kop == null) return meldingen().cancel(MELDING_GELUID)
    toon(MELDING_GELUID, bouw(KANAAL_GELUID, kop, regel).setAutoCancel(true).addAction(knop(ACTIE_DEMP, "Demp")).build())
  }

  fun alarm(aan: Boolean, kop: String, regel: String) = klok.post {
    // Pas weer waken na een nieuw teken, anders begint een stilgezet alarm meteen opnieuw
    laatsteTeken = 0
    if (!aan) {
      stopGeluid()
      meldingen().cancel(MELDING_ALARM)
      return@post
    }
    toon(MELDING_ALARM, bouw(KANAAL_ALARM, kop, regel).setCategory(Notification.CATEGORY_ALARM).setOngoing(true).addAction(knop(ACTIE_STIL, "Zet stil")).build())
    if (alarmAan) return@post
    alarmAan = true
    val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
    val hoog = audio.getStreamMaxVolume(AudioManager.STREAM_ALARM)
    val nodig = (hoog * 0.7).toInt().coerceAtLeast(1)
    try {
      if (audio.getStreamVolume(AudioManager.STREAM_ALARM) < nodig) audio.setStreamVolume(AudioManager.STREAM_ALARM, nodig, 0)
    } catch (_: SecurityException) {
      // Niet storen staat zo streng dat het volume vastligt; trillen en de melding blijven over
    }
    try {
      speler = MediaPlayer().apply {
        setAudioAttributes(ALARM_GELUID)
        setDataSource(this@WachtService, Uri.parse("android.resource://$packageName/${R.raw.toestel_alarm}"))
        isLooping = true
        prepare()
        start()
      }
    } catch (e: Exception) {
      Log.e("Babyfoon", "Het alarmgeluid speelt niet", e)
    }
    @Suppress("DEPRECATION")
    (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator).vibrate(VibrationEffect.createWaveform(longArrayOf(0, 400, 200, 400, 1000), 0), ALARM_GELUID)
  }

  private fun stopGeluid() {
    if (!alarmAan) return
    alarmAan = false
    speler?.release()
    speler = null
    @Suppress("DEPRECATION")
    (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator).cancel()
  }

  private fun meldingen() = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  private fun toon(id: Int, melding: Notification) {
    try {
      meldingen().notify(id, melding)
    } catch (e: SecurityException) {
      Log.w("Babyfoon", "Meldingen staan uit", e)
    }
  }

  private fun kanalen() {
    meldingen().createNotificationChannel(NotificationChannel(KANAAL_VAST, "Babyfoon staat aan", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
    meldingen().createNotificationChannel(NotificationChannel(KANAAL_GELUID, "Geluid bij de baby", NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(null, null)
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 250, 150, 250)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    })
    // Geluid en trillen doet de dienst zelf, zodat ze doorgaan tot iemand kijkt
    meldingen().createNotificationChannel(NotificationChannel(KANAAL_ALARM, "Geen contact", NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(null, null)
      enableVibration(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    })
  }

  private fun bouw(kanaal: String, kop: String, regel: String) = Notification.Builder(this, kanaal)
    .setSmallIcon(R.drawable.toestel_melding)
    .setColor(0xFF6B4263.toInt())
    .setContentTitle(kop)
    .setContentText(regel)
    .setVisibility(Notification.VISIBILITY_PUBLIC)
    .setContentIntent(
      PendingIntent.getActivity(this, 0, packageManager.getLaunchIntentForPackage(packageName), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    )

  private fun knop(actie: String, label: String) = Notification.Action.Builder(
    null, label, PendingIntent.getService(this, 0, Intent(this, WachtService::class.java).setAction(actie), PendingIntent.FLAG_IMMUTABLE)
  ).build()

  private fun vast() = bouw(KANAAL_VAST, titel, tekst).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).build()

  companion object {
    private const val TIK = 500L
    /** Iets langer dan de app zelf wacht (15 s), zodat die normaal als eerste is. */
    private const val GEEN_TEKEN = 22_000L
    private const val KANAAL_VAST = "aan"
    private const val KANAAL_GELUID = "geluid"
    private const val KANAAL_ALARM = "alarm"
    private const val MELDING_VAST = 41
    private const val MELDING_GELUID = 42
    private const val MELDING_ALARM = 43
    private const val ACTIE_DEMP = "nl.jogrol.toestel.DEMP"
    private const val ACTIE_STIL = "nl.jogrol.toestel.STIL"
    private val ALARM_GELUID = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()

    @Volatile var nu: WachtService? = null
    /** Tijd van het laatste teken van de baby; 0 zolang er niets te bewaken is. */
    @Volatile var laatsteTeken = 0L
    var opTik: (() -> Unit)? = null
    var opActie: ((String) -> Unit)? = null
  }
}
