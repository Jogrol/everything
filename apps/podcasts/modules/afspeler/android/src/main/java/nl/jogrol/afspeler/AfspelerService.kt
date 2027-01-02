package nl.jogrol.afspeler

import android.app.PendingIntent
import androidx.annotation.OptIn
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.CommandButton
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService

/** Houdt het geluid aan met het scherm uit, en zet de bediening op het vergrendelscherm, de koptelefoon en in de auto. */
@OptIn(UnstableApi::class)
class AfspelerService : MediaSessionService() {
  private var sessie: MediaSession? = null

  override fun onCreate() {
    super.onCreate()
    val maker = MediaSession.Builder(this, Speler.van(this))
      .setMediaButtonPreferences(
        listOf(
          CommandButton.Builder(CommandButton.ICON_SKIP_BACK_15).setPlayerCommand(Player.COMMAND_SEEK_BACK).setDisplayName("15 seconden terug").build(),
          CommandButton.Builder(CommandButton.ICON_SKIP_FORWARD_30).setPlayerCommand(Player.COMMAND_SEEK_FORWARD).setDisplayName("30 seconden vooruit").build(),
        ),
      )
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      maker.setSessionActivity(PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
    }
    sessie = maker.build()
  }

  override fun onGetSession(wie: MediaSession.ControllerInfo) = sessie

  override fun onDestroy() {
    Speler.onthoud()
    sessie?.release()
    sessie = null
    super.onDestroy()
  }
}
