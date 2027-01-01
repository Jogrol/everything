package nl.jogrol.samen

import android.content.BroadcastReceiver
import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Binder
import android.os.Bundle
import android.os.Process

/** Het loket waar onze andere apps de login ophalen of brengen. */
class LoginProvider : ContentProvider() {
  override fun onCreate() = true

  override fun call(method: String, arg: String?, extras: Bundle?): Bundle? {
    val context = context ?: return null
    // Android controleert `android:permission` niet bij call(), dus dat doen we zelf
    if (Binder.getCallingUid() != Process.myUid()) context.enforceCallingPermission(TOESTEMMING, "Alleen voor apps van dezelfde maker")
    return when (method) {
      "lees" -> Login.lees(context).inBundel()
      "zet" -> {
        val stand = extras?.let(Stand::uit) ?: return null
        if (Login.neem(context, stand)) {
          if (stand.waarde == null) Widgets.uitgelogd(context) else Werk.nu(context)
        }
        null
      }
      else -> null
    }
  }

  override fun query(uri: Uri, projection: Array<out String>?, selection: String?, selectionArgs: Array<out String>?, sortOrder: String?) = null
  override fun getType(uri: Uri) = null
  override fun insert(uri: Uri, values: ContentValues?) = null
  override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?) = 0
  override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?) = 0
}

/** Alleen om gevonden te worden; zie het manifest. */
class Aanwezig : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) = Unit
}
