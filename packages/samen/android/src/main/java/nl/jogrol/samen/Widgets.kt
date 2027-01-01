package nl.jogrol.samen

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit
import org.json.JSONObject

/** Wat expo-widgets per widget bewaart: daar staat ook in wat je hebt aangetikt. */
internal object Widgets {
  private const val VAK = "expo.modules.widgets"
  private fun vak(context: Context) = context.applicationContext.getSharedPreferences(VAK, Context.MODE_PRIVATE)
  private fun sleutel(naam: String) = "__expo_widgets_${naam}_props"

  fun stand(context: Context, naam: String): String? = vak(context).getString(sleutel(naam), null)

  private fun namen(context: Context): List<String> {
    val id = context.resources.getIdentifier("expo_widgets_names", "array", context.packageName)
    return if (id == 0) emptyList() else context.resources.getStringArray(id).toList()
  }

  /** Een app met eigen gegevens doet niet mee. Verder blijven alleen naam, icoon en adres staan; je gegevens gaan van het beginscherm. */
  fun uitgelogd(context: Context) {
    for (naam in namen(context)) {
      val oud = stand(context, naam) ?: continue
      val vast = runCatching { JSONObject(oud).optJSONObject("vast") }.getOrNull() ?: continue
      if (vast.optBoolean("eigen")) continue
      vak(context).edit(commit = true) { putString(sleutel(naam), JSONObject().put("vast", vast).put("uit", true).toString()) }
      Hertekenen.widget(context.applicationContext, naam)
    }
  }

  private fun wacht(tekst: String?) = tekst != null && runCatching { (JSONObject(tekst).optJSONArray("wacht")?.length() ?: 0) > 0 }.getOrDefault(false)

  // Android houdt luisteraars alleen zwak vast
  private var luisteraar: SharedPreferences.OnSharedPreferenceChangeListener? = null

  /** Een tik start het proces van de app zonder scherm. Staat er dan iets klaar, dan gaat de taak aan het werk. */
  fun luister(context: Context) {
    val app = context.applicationContext
    luisteraar = SharedPreferences.OnSharedPreferenceChangeListener { vak, sleutel ->
      if (sleutel != null && sleutel.endsWith("_props") && wacht(vak.getString(sleutel, null))) Werk.nu(app)
    }
    vak(app).registerOnSharedPreferenceChangeListener(luisteraar)
  }
}
