package nl.jogrol.toestel

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.SystemClock
import android.provider.Settings
import android.util.Log
import android.view.WindowManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ToestelModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private var lampSlot: PowerManager.WakeLock? = null
  @Volatile private var lux = -1f

  private val lichtmeter = object : SensorEventListener {
    override fun onSensorChanged(event: SensorEvent) {
      lux = event.values[0]
    }
    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
  }

  override fun definition() = ModuleDefinition {
    Name("Toestel")
    Events("onTik", "onActie")

    OnCreate {
      WachtService.opTik = { sendEvent("onTik", mapOf("actie" to "")) }
      WachtService.opActie = { sendEvent("onActie", mapOf("actie" to it)) }
    }

    OnDestroy {
      WachtService.opTik = null
      WachtService.opActie = null
      stop()
    }

    Function("start") { rol: String, titel: String, tekst: String, camera: Boolean ->
      context.startForegroundService(
        Intent(context, WachtService::class.java).putExtra("rol", rol).putExtra("titel", titel).putExtra("tekst", tekst).putExtra("camera", camera)
      )
      if (rol == "baby") {
        val sensoren = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
        sensoren.getDefaultSensor(Sensor.TYPE_LIGHT)?.let { sensoren.registerListener(lichtmeter, it, SensorManager.SENSOR_DELAY_NORMAL) }
      }
      Unit
    }

    Function("werkBij") { titel: String, tekst: String -> WachtService.nu?.werkBij(titel, tekst) }
    Function("stop") { stop() }
    Function("levend") { WachtService.laatsteTeken = SystemClock.elapsedRealtime() }

    Function("alarm") { aan: Boolean, titel: String, tekst: String ->
      WachtService.nu?.alarm(aan, titel, tekst)
      Unit
    }

    Function("melding") { titel: String?, tekst: String -> WachtService.nu?.melding(titel, tekst) }

    /** Zet het scherm aan, ook als de telefoon vergrendeld is, en houdt het zachtjes aan zolang er iemand kijkt. */
    Function("lamp") { aan: Boolean ->
      val activity = appContext.currentActivity
      activity?.runOnUiThread { lamp(activity, aan) }
      Unit
    }

    Function("licht") { lux.toDouble() }

    /** Geeft het mediavolume (0 tot 1) terug en zet het zo nodig wat hoger. */
    Function("volume") { minstens: Double ->
      val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      val hoog = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
      val nodig = (hoog * minstens).toInt()
      try {
        if (audio.getStreamVolume(AudioManager.STREAM_MUSIC) < nodig) audio.setStreamVolume(AudioManager.STREAM_MUSIC, nodig, 0)
      } catch (e: SecurityException) {
        Log.w("Babyfoon", "Het volume ligt vast", e)
      }
      audio.getStreamVolume(AudioManager.STREAM_MUSIC).toDouble() / hoog
    }

    /** Vraagt één keer of Android de babyfoon niet wil afknijpen om accu te sparen. */
    Function("accuVrij") { vraagAccuVrij() }
  }

  private fun stop() {
    val react = appContext.reactContext ?: return
    (react.getSystemService(Context.SENSOR_SERVICE) as SensorManager).unregisterListener(lichtmeter)
    lux = -1f
    react.stopService(Intent(react, WachtService::class.java))
  }

  @Suppress("DEPRECATION")
  @SuppressLint("WakelockTimeout")
  private fun lamp(activity: Activity, aan: Boolean) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      activity.setShowWhenLocked(aan)
      activity.setTurnScreenOn(aan)
    }
    val venster = activity.window
    if (aan) {
      venster.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      if (lampSlot == null) {
        lampSlot = (activity.getSystemService(Context.POWER_SERVICE) as PowerManager)
          .newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP, "babyfoon:lamp").apply { acquire() }
      }
    } else {
      venster.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      lampSlot?.takeIf { it.isHeld }?.release()
      lampSlot = null
    }
    venster.attributes = venster.attributes.apply { screenBrightness = if (aan) 0.6f else WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE }
  }

  @SuppressLint("BatteryLife")
  private fun vraagAccuVrij() {
    val activity = appContext.currentActivity ?: return
    val bewaard = activity.getSharedPreferences("toestel", Context.MODE_PRIVATE)
    val stroom = activity.getSystemService(Context.POWER_SERVICE) as PowerManager
    if (stroom.isIgnoringBatteryOptimizations(activity.packageName) || bewaard.getBoolean("accuGevraagd", false)) return
    bewaard.edit().putBoolean("accuGevraagd", true).apply()
    try {
      activity.startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:${activity.packageName}")))
    } catch (e: Exception) {
      Log.w("Babyfoon", "Geen scherm voor accugebruik", e)
    }
  }
}
