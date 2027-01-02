package nl.jogrol.afspeler

import android.content.Context
import android.content.SharedPreferences
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import org.json.JSONArray
import org.json.JSONObject

/**
 * De ene speler van de app. Alles loopt over de hoofdthread. Wat gehoord is en waar je was, staat ook hier op de telefoon:
 * Android kan de rest van de app stilzetten terwijl het geluid doorloopt.
 */
@OptIn(UnstableApi::class)
object Speler {
  private const val TEL = 1000L
  private const val WEGSTERVEN = 8000L

  private val klok = Handler(Looper.getMainLooper())
  private lateinit var opslag: SharedPreferences
  private var speler: ExoPlayer? = null
  private var sinds = 0
  private var fout: String? = null
  /** Wat er aan stond voordat hij naar een volgende ging. */
  private var laatsteId: String? = null
  private var bijEinde = false
  /** Zo laat is het stil; 0 is niet gezet. */
  private var stilOm = 0L

  var luisteraar: ((Map<String, Any?>) -> Unit)? = null

  fun van(context: Context): ExoPlayer = speler ?: maak(context.applicationContext).also { speler = it }

  private fun maak(context: Context): ExoPlayer {
    opslag = context.getSharedPreferences("afspeler", Context.MODE_PRIVATE)
    val net = DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true).setConnectTimeoutMs(15000).setReadTimeoutMs(20000)
    return ExoPlayer.Builder(context)
      .setMediaSourceFactory(DefaultMediaSourceFactory(DefaultDataSource.Factory(context, net)))
      .setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_SPEECH).build(), true)
      .setHandleAudioBecomingNoisy(true)
      .setWakeMode(C.WAKE_MODE_NETWORK)
      .setSeekBackIncrementMs(15000)
      .setSeekForwardIncrementMs(30000)
      .build()
      .apply { addListener(oor) }
  }

  private val oor = object : Player.Listener {
    override fun onMediaItemTransition(item: MediaItem?, reden: Int) {
      val vorige = laatsteId
      laatsteId = item?.mediaId
      if (reden == Player.MEDIA_ITEM_TRANSITION_REASON_AUTO) vorige?.let(::gehoord)
      // Vanzelf, of met de volgende-knop van een koptelefoon of auto
      if (reden == Player.MEDIA_ITEM_TRANSITION_REASON_AUTO || reden == Player.MEDIA_ITEM_TRANSITION_REASON_SEEK) {
        // Was je hier al eens begonnen, dan verder waar je was
        val begin = item?.mediaMetadata?.extras?.getLong("begin") ?: 0
        if (begin > 0) speler?.seekTo(begin)
        // Wat geweest is gaat eruit, net als in de rij van de app
        klok.post { speler?.let { s -> if (s.currentMediaItemIndex > 0) s.removeMediaItems(0, s.currentMediaItemIndex) } }
      }
      onthoud()
      meld()
    }

    override fun onPlaybackStateChanged(stand: Int) {
      if (stand == Player.STATE_ENDED) {
        speler?.currentMediaItem?.mediaId?.let(::gehoord)
        slaapUit()
      }
      meld()
    }

    override fun onPlayWhenReadyChanged(aan: Boolean, reden: Int) {
      if (reden != Player.PLAY_WHEN_READY_CHANGE_REASON_END_OF_MEDIA_ITEM) return
      // "Stop aan het einde": deze is gehoord, de volgende ligt klaar
      speler?.let { s ->
        s.currentMediaItem?.mediaId?.let(::gehoord)
        slaapUit()
        if (s.hasNextMediaItem()) {
          val begin = s.getMediaItemAt(s.nextMediaItemIndex).mediaMetadata.extras?.getLong("begin") ?: 0
          s.seekTo(s.nextMediaItemIndex, begin)
        } else {
          // Niets hierna: laat hem echt aflopen, dan is hij ook voor de app klaar
          s.play()
        }
      }
      meld()
    }

    override fun onIsPlayingChanged(speelt: Boolean) {
      if (speelt) fout = null
      klok.removeCallbacks(tel)
      if (speelt) klok.postDelayed(tel, TEL)
      onthoud()
      meld()
    }

    override fun onPositionDiscontinuity(oud: Player.PositionInfo, nieuw: Player.PositionInfo, reden: Int) {
      if (reden != Player.DISCONTINUITY_REASON_SEEK) return
      onthoud()
      meld()
    }

    override fun onPlayerError(e: PlaybackException) {
      fout = e.errorCodeName
      onthoud()
      meld()
    }
  }

  private val tel = object : Runnable {
    override fun run() {
      if (speler?.isPlaying != true) return
      if (++sinds % 5 == 0) onthoud()
      meld()
      klok.postDelayed(this, TEL)
    }
  }

  private fun gehoord(id: String) {
    val lijst = JSONArray(opslag.getString("gehoord", "[]"))
    if ((0 until lijst.length()).none { lijst.getString(it) == id }) lijst.put(id)
    opslag.edit().putString("gehoord", lijst.toString()).apply()
  }

  fun onthoud() {
    val s = speler ?: return
    val id = s.currentMediaItem?.mediaId ?: return
    if (s.playbackState == Player.STATE_ENDED) return
    opslag.edit().putString("id", id).putLong("plek", s.currentPosition).putLong("om", System.currentTimeMillis()).apply()
  }

  /** Wat er gebeurde terwijl de app niet meekeek. `gehoord` wordt daarna vergeten. */
  fun laatste(context: Context): Map<String, Any?> {
    van(context)
    val lijst = JSONArray(opslag.getString("gehoord", "[]"))
    opslag.edit().remove("gehoord").apply()
    return mapOf(
      "id" to opslag.getString("id", null),
      "plek" to opslag.getLong("plek", 0) / 1000.0,
      "om" to opslag.getLong("om", 0).toDouble(),
      "gehoord" to List(lijst.length()) { lijst.getString(it) },
    )
  }

  fun stand(): Map<String, Any?> {
    val s = speler
    val lang = s?.duration ?: C.TIME_UNSET
    return mapOf(
      "id" to s?.currentMediaItem?.mediaId,
      "plek" to (s?.currentPosition ?: 0) / 1000.0,
      "duur" to if (lang == C.TIME_UNSET) 0.0 else lang / 1000.0,
      "speelt" to (s?.playWhenReady == true && s.playbackState != Player.STATE_ENDED && s.playbackState != Player.STATE_IDLE),
      "laadt" to (s?.playbackState == Player.STATE_BUFFERING),
      "klaar" to (s?.playbackState == Player.STATE_ENDED),
      "fout" to fout,
      "slaap" to if (bijEinde) -1.0 else if (stilOm > 0) maxOf(1.0, (stilOm - System.currentTimeMillis()) / 1000.0) else 0.0,
    )
  }

  private fun meld() = luisteraar?.invoke(stand()) ?: Unit

  private fun item(o: JSONObject): MediaItem {
    val hoes = o.optString("hoes")
    return MediaItem.Builder()
      .setMediaId(o.getString("id"))
      .setUri(o.getString("url"))
      .setMediaMetadata(
        MediaMetadata.Builder()
          .setTitle(o.getString("titel"))
          .setArtist(o.getString("podcast"))
          .setMediaType(MediaMetadata.MEDIA_TYPE_PODCAST_EPISODE)
          .setArtworkUri(if (hoes.startsWith("http") || hoes.startsWith("file")) Uri.parse(hoes) else null)
          .setExtras(Bundle().apply { putLong("begin", (o.optDouble("begin", 0.0) * 1000).toLong()) })
          .build(),
      )
      .build()
  }

  private fun items(json: String) = JSONArray(json).let { l -> List(l.length()) { item(l.getJSONObject(it)) } }

  fun zet(json: String, plek: Double, speel: Boolean) {
    val s = speler ?: return
    fout = null
    val nieuw = items(json)
    laatsteId = nieuw.firstOrNull()?.mediaId
    s.setMediaItems(nieuw, 0, (plek * 1000).toLong())
    s.prepare()
    s.playWhenReady = speel
  }

  /** Vervangt wat er hierna komt, zonder het geluid te raken. */
  fun rij(json: String) {
    val s = speler ?: return
    if (s.mediaItemCount == 0) return
    s.replaceMediaItems(s.currentMediaItemIndex + 1, s.mediaItemCount, items(json))
  }

  fun speel() {
    val s = speler ?: return
    // Na een storing of een half uur stilte moet hij opnieuw laden
    if (s.playbackState == Player.STATE_IDLE) s.prepare()
    s.play()
  }

  fun leeg() {
    slaapUit()
    speler?.clearMediaItems()
    speler?.stop()
    laatsteId = null
    opslag.edit().remove("id").remove("plek").apply()
  }

  private val sterf = object : Runnable {
    override fun run() {
      val s = speler ?: return
      val over = stilOm - System.currentTimeMillis()
      if (over <= 0) {
        s.pause()
        slaapUit()
        meld()
      } else {
        s.volume = (over / WEGSTERVEN.toFloat()).coerceIn(0f, 1f)
        klok.postDelayed(this, 200)
      }
    }
  }

  /** Seconden tot het stil wordt; min één is aan het einde van de aflevering, nul is uit. */
  fun slaap(na: Double) {
    slaapUit()
    if (na < 0) {
      bijEinde = true
      speler?.pauseAtEndOfMediaItems = true
    } else if (na > 0) {
      stilOm = System.currentTimeMillis() + (na * 1000).toLong()
      klok.postDelayed(sterf, maxOf(0, (na * 1000).toLong() - WEGSTERVEN))
    }
    meld()
  }

  private fun slaapUit() {
    klok.removeCallbacks(sterf)
    stilOm = 0
    bijEinde = false
    speler?.pauseAtEndOfMediaItems = false
    speler?.volume = 1f
  }
}
