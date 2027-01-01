package nl.jogrol.samen

import android.content.Context
import android.os.Build
import android.util.Log
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import expo.modules.backgroundtask.BackgroundTaskConsumer
import expo.modules.interfaces.taskManager.TaskServiceProviderHelper
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Draait de achtergrondtaak van de app meteen, in plaats van bij de volgende beurt die Android kiest.
 * Zo is wat je in een widget afvinkt binnen enkele tellen bewaard, ook als de app dicht is.
 * Zonder internet wacht het tot dat er weer is.
 */
internal object Werk {
  fun nu(context: Context) {
    val verzoek = OneTimeWorkRequestBuilder<NuWerker>()
      .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
      .apply { if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST) }
      .build()
    // Erachteraan: wat je aantikt terwijl de vorige nog loopt, gaat in de volgende mee
    WorkManager.getInstance(context.applicationContext).enqueueUniqueWork("samen-nu", ExistingWorkPolicy.APPEND_OR_REPLACE, verzoek)
  }
}

class NuWerker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
  override suspend fun doWork(): Result {
    val taken = TaskServiceProviderHelper.getTaskServiceImpl(applicationContext)
      ?.getTaskConsumers(applicationContext.packageName)
      ?.filterIsInstance<BackgroundTaskConsumer>()
      .orEmpty()
    val klaar = taken.map { taak ->
      CompletableDeferred<Unit>().also { af ->
        try {
          taak.executeTask { af.complete(Unit) }
        } catch (e: Exception) {
          Log.w("Samen", "taak mislukt", e)
          af.complete(Unit)
        }
      }
    }
    withTimeoutOrNull(60_000) { klaar.awaitAll() }
    return Result.success()
  }
}
