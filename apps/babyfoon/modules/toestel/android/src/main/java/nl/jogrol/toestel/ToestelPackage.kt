package nl.jogrol.toestel

import android.app.Application
import android.content.Context
import android.media.AudioAttributes
import android.media.MediaRecorder
import com.oney.WebRTCModule.WebRTCModuleOptions
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package
import org.webrtc.audio.JavaAudioDeviceModule

/**
 * WebRTC is gemaakt om te bellen: het filtert "ruis" weg en speelt af door de oorspeaker. Een babyfoon
 * wil het tegenovergestelde. Dit moet klaarstaan voordat de WebRTC-module start.
 */
class ToestelPackage : Package {
  override fun createApplicationLifecycleListeners(context: Context): List<ApplicationLifecycleListener> =
    listOf(object : ApplicationLifecycleListener {
      override fun onCreate(application: Application) {
        WebRTCModuleOptions.getInstance().audioDeviceModule =
          JavaAudioDeviceModule.builder(application)
            .setAudioSource(MediaRecorder.AudioSource.VOICE_RECOGNITION)
            .setUseHardwareAcousticEchoCanceler(false)
            .setUseHardwareNoiseSuppressor(false)
            .setEnableVolumeLogger(false)
            .setAudioAttributes(
              AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build()
            )
            .createAudioDeviceModule()
      }
    })
}
