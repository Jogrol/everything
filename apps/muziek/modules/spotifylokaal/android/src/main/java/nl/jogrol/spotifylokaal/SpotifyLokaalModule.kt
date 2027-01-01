package nl.jogrol.spotifylokaal

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import com.spotify.android.appremote.api.ConnectionParams
import com.spotify.android.appremote.api.Connector
import com.spotify.android.appremote.api.SpotifyAppRemote
import com.spotify.android.appremote.api.error.AuthenticationFailedException
import com.spotify.android.appremote.api.error.CouldNotFindSpotifyApp
import com.spotify.android.appremote.api.error.NotLoggedInException
import com.spotify.android.appremote.api.error.UserNotAuthorizedException
import com.spotify.protocol.client.CallResult
import com.spotify.protocol.types.Empty
import com.spotify.protocol.types.Repeat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.net.URL

/** Praat met de Spotify-app op dezelfde telefoon: wakker maken en, als het moet, rechtstreeks iets opzetten. */
class SpotifyLokaalModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private var spotify: SpotifyAppRemote? = null

  override fun definition() = ModuleDefinition {
    Name("SpotifyLokaal")

    Function("geinstalleerd") { SpotifyAppRemote.isSpotifyInstalled(context) }
    Function("verbonden") { spotify?.isConnected == true }

    AsyncFunction("verbind") { clientId: String, terug: String, vraagToegang: Boolean, belofte: Promise ->
      val wens = ConnectionParams.Builder(clientId).setRedirectUri(terug).showAuthView(vraagToegang).build()
      // Het toestemmingsscherm heeft een zichtbaar scherm nodig om boven te openen
      val vanaf: Context = appContext.currentActivity ?: context
      var beantwoord = false
      SpotifyAppRemote.connect(vanaf, wens, object : Connector.ConnectionListener {
        override fun onConnected(remote: SpotifyAppRemote) {
          spotify = remote
          if (!beantwoord) belofte.resolve(null)
          beantwoord = true
        }

        // Komt ook langs als de verbinding later wegvalt; dan is de belofte al ingelost
        override fun onFailure(fout: Throwable) {
          spotify = null
          if (!beantwoord) belofte.reject(CodedException(codeVan(fout), fout.message ?: "Geen verbinding met de Spotify-app", fout))
          beantwoord = true
        }
      })
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("speel") { uri: String, plek: Int, belofte: Promise ->
      geef(belofte) { if (plek > 0) it.playerApi.skipToIndex(uri, plek) else it.playerApi.play(uri) }
    }.runOnQueue(Queues.MAIN)

    /** Bedient wat er speelt via de Spotify-app; die mag ook speakers aansturen die niet naar het web luisteren. */
    AsyncFunction("doe") { wat: String, waarde: Double, uri: String, belofte: Promise ->
      geef(belofte) {
        when (wat) {
          "hervat" -> it.playerApi.resume()
          "pauze" -> it.playerApi.pause()
          "volgende" -> it.playerApi.skipNext()
          "vorige" -> it.playerApi.skipPrevious()
          "spoel" -> it.playerApi.seekTo(waarde.toLong())
          "hussel" -> it.playerApi.setShuffle(waarde > 0)
          "herhaal" -> it.playerApi.setRepeat(if (waarde > 0) Repeat.ONE else Repeat.OFF)
          "volume" -> it.connectApi.connectSetVolume((waarde / 100).toFloat())
          "erbij" -> it.playerApi.queue(uri)
          "hier" -> it.connectApi.connectSwitchToLocalDevice()
          else -> throw CodedException("Opdracht", "Onbekende opdracht: $wat", null)
        }
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("los") { losmaken() }.runOnQueue(Queues.MAIN)

    /** De kleuren van een hoes, grof geteld, voor het label en de achtergrond. De hoes zelf blijft zoals hij is. */
    AsyncFunction("kleuren") { adres: String ->
      if (!adres.startsWith("https://")) throw CodedException("Adres", "Alleen https", null)
      val bytes = URL(adres).openConnection().run {
        connectTimeout = 8000
        readTimeout = 8000
        getInputStream().use { it.readBytes() }
      }
      val beeld = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: throw CodedException("Beeld", "Geen plaatje", null)
      tel(Bitmap.createScaledBitmap(beeld, 40, 40, true))
    }

    OnDestroy { losmaken() }
  }

  private fun geef(belofte: Promise, opdracht: (SpotifyAppRemote) -> CallResult<Empty>) {
    val remote = spotify?.takeIf { it.isConnected }
      ?: return belofte.reject(CodedException("GeenVerbinding", "De Spotify-app is niet verbonden", null))
    opdracht(remote)
      .setResultCallback { belofte.resolve(null) }
      .setErrorCallback { belofte.reject(CodedException("Opdracht", it.message ?: "Dat lukte niet in de Spotify-app", it)) }
  }

  private fun losmaken() {
    spotify?.let { SpotifyAppRemote.disconnect(it) }
    spotify = null
  }

  private fun codeVan(fout: Throwable) = when (fout) {
    is UserNotAuthorizedException, is AuthenticationFailedException -> "GeenToegang"
    is CouldNotFindSpotifyApp -> "GeenSpotify"
    is NotLoggedInException -> "NietIngelogd"
    else -> "GeenVerbinding"
  }

  private fun tel(beeld: Bitmap): List<Map<String, Any>> {
    val punten = IntArray(beeld.width * beeld.height)
    beeld.getPixels(punten, 0, beeld.width, 0, 0, beeld.width, beeld.height)
    return punten
      .groupBy { ((it shr 21) and 7) * 64 + ((it shr 13) and 7) * 8 + ((it shr 5) and 7) }
      .values
      .sortedByDescending { it.size }
      .take(12)
      .map { groep ->
        val r = groep.sumOf { (it shr 16) and 255 } / groep.size
        val g = groep.sumOf { (it shr 8) and 255 } / groep.size
        val b = groep.sumOf { it and 255 } / groep.size
        mapOf("kleur" to String.format("#%02X%02X%02X", r, g, b), "deel" to groep.size.toDouble() / punten.size)
      }
  }
}
