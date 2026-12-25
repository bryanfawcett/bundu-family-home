package family.bundu.callnotice

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val CHANNEL = "on-a-call"
private const val ID = 4711

/** Calls stop after four hours, and so does this if the app is gone by then. */
private const val LONGEST_MS = 4 * 60 * 60 * 1000L

/**
 * Says that a call goes on while another app is open. Nothing shows for
 * someone who hasn't allowed notifications.
 */
class CallNoticeModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("CallNotice")

    Function("show") { who: String, text: String, startedAt: Double ->
      val manager = NotificationManagerCompat.from(context)
      if (!manager.areNotificationsEnabled()) return@Function
      // Quiet, because whoever sees it joined the call.
      manager.createNotificationChannel(
        NotificationChannelCompat.Builder(CHANNEL, NotificationManagerCompat.IMPORTANCE_LOW)
          .setName("While you are on a call")
          .build()
      )
      val open = Intent(Intent.ACTION_VIEW, Uri.parse("family.bundu.home://open/call"))
        .setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      val notice = NotificationCompat.Builder(context, CHANNEL)
        .setSmallIcon(icon())
        .setContentTitle(who)
        .setContentText(text)
        .setContentIntent(
          PendingIntent.getActivity(
            context, ID, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
          )
        )
        .setCategory(NotificationCompat.CATEGORY_CALL)
        .setWhen(startedAt.toLong())
        .setShowWhen(true)
        .setUsesChronometer(true)
        .setTimeoutAfter(LONGEST_MS)
        .setOnlyAlertOnce(true)
        .setOngoing(true)
        .setRequestPromotedOngoing(true)
        .build()
      try {
        manager.notify(ID, notice)
      } catch (_: SecurityException) {
        // Someone turned notifications off this moment.
      }
    }

    Function("hide") {
      NotificationManagerCompat.from(context).cancel(ID)
    }

    // The call ends with the app.
    OnDestroy {
      appContext.reactContext?.let { NotificationManagerCompat.from(it).cancel(ID) }
    }
  }

  /** The white wild dog that all of the app's notifications have. */
  private fun icon() = context.resources
    .getIdentifier("notification_icon", "drawable", context.packageName)
    .takeIf { it != 0 } ?: context.applicationInfo.icon
}
