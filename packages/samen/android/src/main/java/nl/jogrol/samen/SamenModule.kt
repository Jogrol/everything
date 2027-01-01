package nl.jogrol.samen

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Wat onze apps met elkaar en met het beginscherm delen. De uitleg per functie staat in index.ts. */
class SamenModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  private fun Stand.inKaart() = mapOf("waarde" to waarde, "stempel" to stempel.toDouble())

  override fun definition() = ModuleDefinition {
    Name("Samen")

    Function("lees") { Login.lees(context).inKaart() }
    Function("schrijf") { waarde: String?, zelfde: Boolean ->
      Login.schrijf(context, waarde, zelfde)
      if (waarde == null) Widgets.uitgelogd(context)
    }
    Function("vergeet") {
      Login.zet(context, Stand(null, 0))
      Widgets.uitgelogd(context)
    }
    AsyncFunction("haal") { Login.haal(context).also { if (it.waarde == null) Widgets.uitgelogd(context) }.inKaart() }
    AsyncFunction("deel") { Login.deel(context) }

    Function("widgetStand") { naam: String -> Widgets.stand(context, naam) }
    AsyncFunction("teken") { doel: String, breed: Int, hoog: Int, delen: List<Deel> -> Tekening.maak(context, doel, breed, hoog, delen) }
  }
}
