package nl.jogrol.samen

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import androidx.core.graphics.PathParser
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File

/** Eén onderdeel van een plaatje: een lijn of vlak (`pad`), een regel tekst of een afbeelding. Maten in dp. */
class Deel : Record {
  @Field val pad: String? = null
  @Field val tekst: String? = null
  @Field val beeld: String? = null
  @Field val kleur: String = "#17191B"
  /** Dikte van de lijn; zonder is het een vlak. */
  @Field val lijn: Float? = null
  @Field val x: Float = 0f
  @Field val y: Float = 0f
  @Field val maat: Float = 16f
  /** Zo breed mag de tekst zijn; wordt zo nodig kleiner gezet. */
  @Field val breed: Float? = null
  @Field val rechts: Boolean = false
  @Field val letter: String = "Geist500"
}

/** Widgets kennen alleen het lettertype van de telefoon en geen vormen. Wat meer vraagt, wordt hier een plaatje. */
internal object Tekening {
  private const val FIJN = 3f

  fun maak(context: Context, doel: String, breed: Int, hoog: Int, delen: List<Deel>): String {
    val beeld = Bitmap.createBitmap((breed * FIJN).toInt(), (hoog * FIJN).toInt(), Bitmap.Config.ARGB_8888)
    val canvas = Canvas(beeld).apply { scale(FIJN, FIJN) }
    for (d in delen) {
      val verf = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { color = Color.parseColor(d.kleur) }
      d.pad?.let {
        d.lijn?.let { dikte ->
          verf.style = Paint.Style.STROKE
          verf.strokeWidth = dikte
          verf.strokeCap = Paint.Cap.ROUND
          verf.strokeJoin = Paint.Join.ROUND
        }
        canvas.drawPath(PathParser.createPathFromPathData(it), verf)
      }
      d.tekst?.let {
        verf.typeface = Typeface.createFromAsset(context.assets, "${d.letter}.ttf")
        verf.textSize = d.maat
        verf.letterSpacing = -0.05f
        d.breed?.let { ruimte -> verf.measureText(it).let { nu -> if (nu > ruimte) verf.textSize = d.maat * ruimte / nu } }
        if (d.rechts) verf.textAlign = Paint.Align.RIGHT
        canvas.drawText(it, d.x, d.y, verf)
      }
      d.beeld?.let { bron ->
        open(context, bron)?.let { plaat -> canvas.drawBitmap(plaat, null, RectF(d.x, d.y, d.x + d.maat, d.y + d.maat), verf) }
      }
    }
    val bestand = File(requireNotNull(Uri.parse(doel).path))
    bestand.parentFile?.mkdirs()
    // Eerst ernaast, zodat een widget nooit een half plaatje leest
    val half = File(bestand.path + ".nieuw")
    half.outputStream().use { beeld.compress(Bitmap.CompressFormat.PNG, 100, it) }
    half.renameTo(bestand)
    beeld.recycle()
    return Uri.fromFile(bestand).toString()
  }

  /** Een bestand, of een plaatje dat in de app zit en dan alleen een naam heeft. */
  private fun open(context: Context, bron: String): Bitmap? {
    val uri = Uri.parse(bron)
    if (uri.scheme == "file") return BitmapFactory.decodeFile(uri.path)
    val id = context.resources.getIdentifier(bron, "drawable", context.packageName)
    return if (id == 0) null else BitmapFactory.decodeResource(context.resources, id)
  }
}
