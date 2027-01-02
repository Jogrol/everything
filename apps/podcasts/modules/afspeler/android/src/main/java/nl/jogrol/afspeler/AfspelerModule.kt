package nl.jogrol.afspeler

import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.annotation.OptIn
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.MoreExecutors
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.InputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.net.URL
import java.util.concurrent.Callable
import java.util.concurrent.Executors

@OptIn(UnstableApi::class)
class AfspelerModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private var lijn: ListenableFuture<MediaController>? = null

  override fun definition() = ModuleDefinition {
    Name("Afspeler")
    Events("stand")

    OnCreate { Speler.luisteraar = { sendEvent("stand", it) } }

    /** Wat er gebeurde terwijl de app dicht was. */
    AsyncFunction("laatste") { Speler.laatste(context) }.runOnQueue(Queues.MAIN)
    AsyncFunction("stand") { Speler.stand() }.runOnQueue(Queues.MAIN)

    AsyncFunction("zet") { items: String, plek: Double, speel: Boolean, belofte: Promise ->
      metDienst(belofte) { Speler.zet(items, plek, speel) }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("rij") { items: String -> Speler.rij(items) }.runOnQueue(Queues.MAIN)
    AsyncFunction("speel") { belofte: Promise -> metDienst(belofte) { Speler.speel() } }.runOnQueue(Queues.MAIN)
    AsyncFunction("pauze") { Speler.van(context).pause() }.runOnQueue(Queues.MAIN)
    AsyncFunction("ga") { plek: Double -> Speler.van(context).seekTo((plek * 1000).toLong()) }.runOnQueue(Queues.MAIN)
    AsyncFunction("leeg") { Speler.van(context); Speler.leeg() }.runOnQueue(Queues.MAIN)
    AsyncFunction("toon") { snelheid: Double, stiltes: Boolean ->
      Speler.van(context).let {
        it.playbackParameters = PlaybackParameters(snelheid.toFloat())
        it.skipSilenceEnabled = stiltes
      }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("slaap") { na: Double -> Speler.van(context); Speler.slaap(na) }.runOnQueue(Queues.MAIN)

    /** De kleuren van een hoes, grof geteld. */
    AsyncFunction("kleuren") { adres: String ->
      if (!adres.startsWith("http")) throw CodedException("Adres", "Geen webadres", null)
      val maat = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      val bytes = haal(adres)
      BitmapFactory.decodeByteArray(bytes, 0, bytes.size, maat)
      // Hoezen zijn vaak 3000 bij 3000: meteen klein inlezen
      val klein = BitmapFactory.Options().apply { inSampleSize = Integer.highestOneBit(maxOf(1, minOf(maat.outWidth, maat.outHeight) / 80)) }
      val beeld = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, klein) ?: throw CodedException("Beeld", "Geen plaatje", null)
      tel(Bitmap.createScaledBitmap(beeld, 40, 40, true))
    }

    /** Welke van deze adressen op het eigen netwerk opendoen. Zo is een Sonos in een paar tellen gevonden. */
    AsyncFunction("open") { adressen: List<String>, poort: Int ->
      val ploeg = Executors.newFixedThreadPool(64)
      try {
        ploeg.invokeAll(adressen.map { adres ->
          Callable { adres.takeIf { runCatching { Socket().use { it.connect(InetSocketAddress(adres, poort), 900) } }.isSuccess } }
        }).mapNotNull { it.get() }
      } finally {
        ploeg.shutdownNow()
      }
    }

    OnDestroy {
      Speler.luisteraar = null
      lijn?.let { MediaController.releaseFuture(it) }
      lijn = null
    }
  }

  /** Zonder de dienst stopt Android het geluid zodra het scherm uit gaat. */
  private fun metDienst(belofte: Promise, doe: () -> Unit) {
    Speler.van(context)
    val nu = lijn?.takeIf { !it.isDone || runCatching { it.get().isConnected }.getOrDefault(false) }
      ?: MediaController.Builder(context, SessionToken(context, ComponentName(context, AfspelerService::class.java))).buildAsync().also { lijn = it }
    nu.addListener({
      try {
        nu.get()
        doe()
        belofte.resolve(null)
      } catch (e: Exception) {
        lijn = null
        belofte.reject(CodedException("Dienst", "Het afspelen kon niet beginnen", e))
      }
    }, MoreExecutors.directExecutor())
  }

  private fun haal(adres: String): ByteArray = URL(adres).openConnection().run {
    connectTimeout = 8000
    readTimeout = 8000
    getInputStream().use { it.lees(15_000_000) }
  }

  private fun InputStream.lees(hoogstens: Int): ByteArray {
    val uit = java.io.ByteArrayOutputStream()
    val stuk = ByteArray(65536)
    while (true) {
      val n = read(stuk)
      if (n < 0) return uit.toByteArray()
      uit.write(stuk, 0, n)
      if (uit.size() > hoogstens) throw CodedException("Beeld", "Plaatje is te groot", null)
    }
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
