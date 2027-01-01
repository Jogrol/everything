package nl.jogrol.samen

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.util.Log
import androidx.core.content.edit

const val TOESTEMMING = "nl.jogrol.samen.LOGIN"

/** Stempel 0: nog nooit iets gehoord. Zonder waarde maar met stempel: uitgelogd. */
data class Stand(val waarde: String?, val stempel: Long) {
  fun inBundel() = Bundle().apply {
    putString("waarde", waarde)
    putLong("stempel", stempel)
  }

  companion object {
    fun uit(b: Bundle) = Stand(b.getString("waarde"), b.getLong("stempel"))
  }
}

/** Elke app bewaart zelf een exemplaar van de login. Bij verschil wint het hoogste stempel. */
internal object Login {
  private fun vak(context: Context) = context.applicationContext.getSharedPreferences("nl.jogrol.samen.login", Context.MODE_PRIVATE)

  fun lees(context: Context) = vak(context).let { Stand(it.getString("waarde", null), it.getLong("stempel", 0)) }

  @Synchronized
  fun zet(context: Context, stand: Stand) = vak(context).edit(commit = true) {
    putString("waarde", stand.waarde)
    putLong("stempel", stand.stempel)
  }

  /** Een nieuwe stand van deze app zelf; `zelfde` als het dezelfde login is in een ander jasje. */
  @Synchronized
  fun schrijf(context: Context, waarde: String?, zelfde: Boolean) {
    val oud = lees(context).stempel
    zet(context, Stand(waarde, if (zelfde && oud > 0) oud else maxOf(System.currentTimeMillis(), oud + 1)))
  }

  /** Een stand van een andere app. Geeft terug of die nieuwer was. */
  @Synchronized
  fun neem(context: Context, stand: Stand): Boolean {
    if (stand.stempel <= lees(context).stempel) return false
    zet(context, stand)
    return true
  }

  /** De andere apps op dit toestel die meedoen, en echt van ons zijn. */
  private fun anderen(context: Context): List<Uri> {
    val pm = context.packageManager
    return pm.queryBroadcastReceivers(Intent(TOESTEMMING), 0)
      .map { it.activityInfo.packageName }
      .filter { it != context.packageName && pm.checkSignatures(context.packageName, it) == PackageManager.SIGNATURE_MATCH }
      .map { Uri.parse("content://$it.samen") }
  }

  private fun vraag(context: Context, aan: Uri, wat: String, mee: Bundle? = null): Bundle? =
    try {
      context.contentResolver.call(aan, wat, null, mee)
    } catch (e: Exception) {
      Log.w("Samen", "$aan antwoordt niet", e)
      null
    }

  /** Kijkt of een andere app iets nieuwers heeft en neemt dat over. */
  fun haal(context: Context): Stand {
    anderen(context).mapNotNull { vraag(context, it, "lees") }.map(Stand::uit).maxByOrNull { it.stempel }?.let { neem(context, it) }
    return lees(context)
  }

  /** Vertelt de andere apps wat hier geldt: bij inloggen en uitloggen. */
  fun deel(context: Context) {
    val stand = lees(context)
    if (stand.stempel > 0) anderen(context).forEach { vraag(context, it, "zet", stand.inBundel()) }
  }
}
