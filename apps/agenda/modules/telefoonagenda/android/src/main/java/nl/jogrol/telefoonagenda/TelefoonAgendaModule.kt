package nl.jogrol.telefoonagenda

import android.Manifest
import android.accounts.Account
import android.content.ContentResolver
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.database.ContentObserver
import android.database.Cursor
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.CalendarContract
import android.provider.CalendarContract.Attendees
import android.provider.CalendarContract.Calendars
import android.provider.CalendarContract.Events
import android.provider.CalendarContract.Instances
import android.provider.CalendarContract.Reminders
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private class AgendaFout(tekst: String) : CodedException(tekst)

/**
 * De agenda-opslag van Android. Google Agenda en Outlook zetten hun afspraken daarin, en wat hier verandert
 * brengt Google zelf naar je account. Tijden zijn milliseconden; een hele dag telt in UTC. De betekenis van
 * elk veld staat in src/agenda/telefoon.ts.
 */
class TelefoonAgendaModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()
  private val opslag: ContentResolver
    get() = context.contentResolver

  private val kijker = object : ContentObserver(Handler(Looper.getMainLooper())) {
    override fun onChange(zelf: Boolean) = sendEvent("onWijziging")
  }
  private var kijkt = false

  override fun definition() = ModuleDefinition {
    Name("TelefoonAgenda")
    Events("onWijziging")
    OnDestroy { volg(false) }

    Function("mag") { mag() }
    Function("volg") { aan: Boolean -> volg(aan) }
    AsyncFunction("haalOp") { haalOp() }

    AsyncFunction("agendas") { agendas() }
    AsyncFunction("lees") { van: Double, tot: Double -> lees(Instances.CONTENT_URI, van, tot, null) }
    AsyncFunction("zoek") { woorden: String, van: Double, tot: Double -> lees(Instances.CONTENT_SEARCH_URI, van, tot, woorden) }
    AsyncFunction("bron") { id: String -> bron(id.toLong()) }

    AsyncFunction("maak") { velden: Map<String, Any?>, meldingen: List<Double> ->
      val uri = opslag.insert(Events.CONTENT_URI, waarden(velden)) ?: throw AgendaFout("De afspraak is niet bewaard")
      ContentUris.parseId(uri).also { herinner(it, meldingen) }.toString()
    }
    AsyncFunction("wijzig") { id: String, velden: Map<String, Any?> ->
      if (velden.isNotEmpty() && opslag.update(afspraak(id.toLong()), waarden(velden), null, null) == 0) throw AgendaFout("De afspraak bestaat niet meer")
    }
    /** Maakt van één keer uit een reeks een eigen afspraak. */
    AsyncFunction("maakLos") { id: String, moment: Double, velden: Map<String, Any?> ->
      val uri = opslag.insert(
        ContentUris.withAppendedId(Events.CONTENT_EXCEPTION_URI, id.toLong()),
        waarden(velden).apply { put(Events.ORIGINAL_INSTANCE_TIME, moment.toLong()) },
      ) ?: throw AgendaFout("De afspraak is niet gewijzigd")
      ContentUris.parseId(uri).toString()
    }
    AsyncFunction("herinner") { id: String, minuten: List<Double> -> herinner(id.toLong(), minuten) }
    AsyncFunction("haalWeg") { id: String -> opslag.delete(afspraak(id.toLong()), null, null) }
    AsyncFunction("antwoord") { id: String, antwoord: Int -> antwoord(id.toLong(), antwoord) }
  }

  private fun mag() = listOf(Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR)
    .all { context.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }

  private fun volg(aan: Boolean) {
    if (aan == kijkt || (aan && !mag())) return
    kijkt = aan
    if (aan) opslag.registerContentObserver(CalendarContract.CONTENT_URI, true, kijker) else opslag.unregisterContentObserver(kijker)
  }

  /** Vraagt Google om nu te kijken of er iets nieuws is. Zonder dit komt het ook, alleen later. */
  private fun haalOp() {
    val accounts = mutableSetOf<Account>()
    opslag.query(Calendars.CONTENT_URI, arrayOf(Calendars.ACCOUNT_NAME, Calendars.ACCOUNT_TYPE), "${Calendars.ACCOUNT_TYPE} = ?", arrayOf(GOOGLE), null)
      ?.use { while (it.moveToNext()) accounts.add(Account(it.getString(0), it.getString(1))) }
    val nu = Bundle().apply {
      putBoolean(ContentResolver.SYNC_EXTRAS_MANUAL, true)
      putBoolean(ContentResolver.SYNC_EXTRAS_EXPEDITED, true)
    }
    accounts.forEach { ContentResolver.requestSync(it, CalendarContract.AUTHORITY, nu) }
  }

  private fun afspraak(id: Long): Uri = ContentUris.withAppendedId(Events.CONTENT_URI, id)

  private fun Cursor.tekst(kolom: String) = getColumnIndexOrThrow(kolom).let { if (isNull(it)) null else getString(it) }
  private fun Cursor.getal(kolom: String) = getColumnIndexOrThrow(kolom).let { if (isNull(it)) null else getLong(it).toDouble() }
  private fun Cursor.waar(kolom: String) = (getal(kolom) ?: 0.0) != 0.0
  /** Zonder antwoord is het een fout, en geen lege agenda. */
  private fun <T> Cursor?.elk(doe: Cursor.() -> T): List<T> = (this ?: throw AgendaFout("De agenda-opslag gaf geen antwoord")).use { buildList { while (it.moveToNext()) add(it.doe()) } }

  private fun agendas() = opslag.query(
    Calendars.CONTENT_URI,
    arrayOf(Calendars._ID, Calendars.CALENDAR_DISPLAY_NAME, Calendars.ACCOUNT_NAME, Calendars.ACCOUNT_TYPE, Calendars.OWNER_ACCOUNT, Calendars.CALENDAR_ACCESS_LEVEL, Calendars.IS_PRIMARY, Calendars.VISIBLE, Calendars.SYNC_EVENTS),
    null, null, null,
  ).elk {
    mapOf(
      "id" to tekst(Calendars._ID),
      "naam" to tekst(Calendars.CALENDAR_DISPLAY_NAME),
      "account" to tekst(Calendars.ACCOUNT_NAME),
      "soort" to tekst(Calendars.ACCOUNT_TYPE),
      "eigenaar" to tekst(Calendars.OWNER_ACCOUNT),
      "toegang" to getal(Calendars.CALENDAR_ACCESS_LEVEL),
      "hoofd" to waar(Calendars.IS_PRIMARY),
      "zichtbaar" to waar(Calendars.VISIBLE),
      "loopt" to waar(Calendars.SYNC_EVENTS),
    )
  }

  private fun lees(vanaf: Uri, van: Double, tot: Double, woorden: String?): List<Map<String, Any?>> {
    val uri = vanaf.buildUpon().apply {
      ContentUris.appendId(this, van.toLong())
      ContentUris.appendId(this, tot.toLong())
      if (woorden != null) appendPath(woorden)
    }.build()
    val kolommen = arrayOf(
      Instances.EVENT_ID, Instances.BEGIN, Instances.END, Instances.ALL_DAY, Instances.TITLE, Instances.EVENT_LOCATION, Instances.DESCRIPTION, Instances.CALENDAR_ID,
      Instances.RRULE, Instances.RDATE, Instances.ORIGINAL_ID, Instances.ORGANIZER, Instances.STATUS, Instances.SELF_ATTENDEE_STATUS, Instances.AVAILABILITY,
      Instances.GUESTS_CAN_MODIFY, Instances.HAS_ATTENDEE_DATA,
    )
    return opslag.query(uri, kolommen, null, null, "${Instances.BEGIN} ASC").elk {
      mapOf(
        "id" to tekst(Instances.EVENT_ID),
        "begin" to getal(Instances.BEGIN),
        "eind" to getal(Instances.END),
        "heel" to waar(Instances.ALL_DAY),
        "titel" to tekst(Instances.TITLE),
        "plek" to tekst(Instances.EVENT_LOCATION),
        "notitie" to tekst(Instances.DESCRIPTION),
        "agenda" to tekst(Instances.CALENDAR_ID),
        "herhaalt" to (tekst(Instances.RRULE) != null || tekst(Instances.RDATE) != null),
        "uitReeks" to (tekst(Instances.ORIGINAL_ID) != null),
        "organisator" to tekst(Instances.ORGANIZER),
        "vervallen" to (getal(Instances.STATUS)?.toInt() == Events.STATUS_CANCELED),
        "mijnAntwoord" to getal(Instances.SELF_ATTENDEE_STATUS),
        "vrij" to (getal(Instances.AVAILABILITY)?.toInt() == Events.AVAILABILITY_FREE),
        "gastenMogen" to waar(Instances.GUESTS_CAN_MODIFY),
      )
    }
  }

  private fun bron(id: Long): Map<String, Any?>? {
    val gasten = opslag.query(
      Attendees.CONTENT_URI, arrayOf(Attendees.ATTENDEE_NAME, Attendees.ATTENDEE_EMAIL, Attendees.ATTENDEE_STATUS),
      "${Attendees.EVENT_ID} = ?", arrayOf(id.toString()), null,
    ).elk { mapOf("naam" to tekst(Attendees.ATTENDEE_NAME), "adres" to tekst(Attendees.ATTENDEE_EMAIL), "antwoord" to getal(Attendees.ATTENDEE_STATUS)) }
    val meldingen = opslag.query(
      Reminders.CONTENT_URI, arrayOf(Reminders.MINUTES), "${Reminders.EVENT_ID} = ?", arrayOf(id.toString()), "${Reminders.MINUTES} ASC",
    ).elk { getal(Reminders.MINUTES) }
    return opslag.query(
      afspraak(id),
      arrayOf(Events.DTSTART, Events.DTEND, Events.DURATION, Events.ALL_DAY, Events.EVENT_TIMEZONE, Events.RRULE, Events.RDATE, Events.TITLE, Events.EVENT_LOCATION, Events.DESCRIPTION, Events.CALENDAR_ID),
      null, null, null,
    ).elk {
      mapOf(
        "begin" to getal(Events.DTSTART),
        "eind" to getal(Events.DTEND),
        "duur" to tekst(Events.DURATION),
        "heel" to waar(Events.ALL_DAY),
        "zone" to tekst(Events.EVENT_TIMEZONE),
        "regel" to tekst(Events.RRULE),
        "losseDagen" to (tekst(Events.RDATE) != null),
        "titel" to tekst(Events.TITLE),
        "plek" to tekst(Events.EVENT_LOCATION),
        "notitie" to tekst(Events.DESCRIPTION),
        "agenda" to tekst(Events.CALENDAR_ID),
        "meldingen" to meldingen,
        "gasten" to gasten,
      )
    }.firstOrNull()
  }

  /** Alleen wat erin staat verandert. Een reeks heeft een duur en geen eind, een losse afspraak andersom. */
  private fun waarden(velden: Map<String, Any?>) = ContentValues().apply {
    for ((naam, waarde) in velden) {
      val kolom = when (naam) {
        "agenda" -> Events.CALENDAR_ID
        "titel" -> Events.TITLE
        "plek" -> Events.EVENT_LOCATION
        "notitie" -> Events.DESCRIPTION
        "begin" -> Events.DTSTART
        "eind" -> Events.DTEND
        "duur" -> Events.DURATION
        "heel" -> Events.ALL_DAY
        "zone" -> Events.EVENT_TIMEZONE
        "regel" -> Events.RRULE
        "stand" -> Events.STATUS
        else -> throw AgendaFout("Onbekend veld $naam")
      }
      when (waarde) {
        null -> putNull(kolom)
        is Boolean -> put(kolom, if (waarde) 1 else 0)
        is Number -> put(kolom, waarde.toLong())
        else -> put(kolom, waarde.toString())
      }
    }
  }

  /** Vervangt alle meldingen door deze. */
  private fun herinner(id: Long, minuten: List<Double>) {
    opslag.delete(Reminders.CONTENT_URI, "${Reminders.EVENT_ID} = ?", arrayOf(id.toString()))
    for (m in minuten) opslag.insert(Reminders.CONTENT_URI, ContentValues().apply {
      put(Reminders.EVENT_ID, id)
      put(Reminders.MINUTES, m.toInt())
      put(Reminders.METHOD, Reminders.METHOD_ALERT)
    })
  }

  private fun antwoord(id: Long, antwoord: Int) {
    val eigenaar = opslag.query(afspraak(id), arrayOf(Events.OWNER_ACCOUNT), null, null, null).elk { tekst(Events.OWNER_ACCOUNT) }.firstOrNull()
      ?: throw AgendaFout("De afspraak bestaat niet meer")
    val gewijzigd = opslag.update(
      Attendees.CONTENT_URI, ContentValues().apply { put(Attendees.ATTENDEE_STATUS, antwoord) },
      "${Attendees.EVENT_ID} = ? AND ${Attendees.ATTENDEE_EMAIL} = ? COLLATE NOCASE", arrayOf(id.toString(), eigenaar),
    )
    if (gewijzigd == 0) throw AgendaFout("Je staat niet op de lijst van deze afspraak")
  }

  private companion object {
    const val GOOGLE = "com.google"
  }
}
