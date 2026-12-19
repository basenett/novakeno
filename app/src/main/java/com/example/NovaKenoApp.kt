package com.example

import android.app.ActivityManager
import android.app.Application
import android.content.Context
import android.os.Build
import android.os.Process
import android.util.Log
import com.example.firebase.configureAppCheck
import com.example.notifications.NovaNotificationHelper
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import java.io.PrintWriter
import java.io.StringWriter
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.system.exitProcess

class NovaKenoApp : Application() {

    override fun onCreate() {
        super.onCreate()

        // Skip crash handler & Firebase init inside the isolated :crash reporter process.
        if (isCrashReporterProcess()) {
            return
        }

        installGlobalCrashHandler(this)

        try {
            val ready = ensureFirebaseInitialized(this)
            if (ready) {
                configureAppCheck(this, null)
            } else {
                Log.w(
                    TAG,
                    "FirebaseApp could not be initialized at startup: ${lastInitErrorMessage.orEmpty()}"
                )
            }
        } catch (t: Throwable) {
            lastInitAttemptFailed = true
            lastInitErrorMessage = t.localizedMessage ?: t.javaClass.simpleName
            Log.e(TAG, "Unexpected error during Firebase startup initialization", t)
        }

        try {
            NovaNotificationHelper.ensureChannel(this)
        } catch (t: Throwable) {
            Log.e(TAG, "Failed to ensure notification channel on startup", t)
        }
    }

    private fun isCrashReporterProcess(): Boolean {
        return try {
            val procName = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                getProcessName()
            } else {
                val am = getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
                val myPid = Process.myPid()
                am?.runningAppProcesses?.firstOrNull { it.pid == myPid }?.processName
            }
            procName?.endsWith(":crash") == true
        } catch (_: Throwable) {
            false
        }
    }

    private fun installGlobalCrashHandler(app: Application) {
        val defaultHandler = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            try {
                val sw = StringWriter()
                throwable.printStackTrace(PrintWriter(sw))
                val timestamp = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date())
                val report = buildString {
                    appendLine("Time: $timestamp")
                    appendLine("Thread: ${thread.name}")
                    appendLine("Package: ${app.packageName}")
                    appendLine("Version: ${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})")
                    appendLine("Debug Build: ${BuildConfig.DEBUG}")
                    appendLine("Device: ${Build.MANUFACTURER} ${Build.MODEL}")
                    appendLine("Android: ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT})")
                    appendLine("Error: ${throwable.javaClass.name}: ${throwable.message}")
                    appendLine()
                    appendLine(sw.toString())
                }.take(14_000)

                Log.e("NovaKenoCrash", report, throwable)
                CrashReportActivity.launch(app, report)
                Process.killProcess(Process.myPid())
                exitProcess(10)
            } catch (handlerError: Throwable) {
                Log.e(TAG, "Crash handler itself failed", handlerError)
                defaultHandler?.uncaughtException(thread, throwable)
            }
        }
    }

    companion object {
        private const val TAG = "NovaKenoApp"

        @Volatile
        private var lastInitAttemptFailed: Boolean = false

        @Volatile
        private var lastInitErrorMessage: String? = null

        fun hasGoogleServicesResources(context: Context): Boolean {
            return try {
                val resId = context.resources.getIdentifier("google_app_id", "string", context.packageName)
                if (resId == 0) return false
                val appId = runCatching { context.getString(resId) }.getOrNull().orEmpty()
                appId.isNotBlank()
            } catch (_: Throwable) {
                false
            }
        }

        fun ensureFirebaseInitialized(context: Context): Boolean {
            return synchronized(this) {
                try {
                    val appContext = context.applicationContext ?: context
                    if (FirebaseApp.getApps(appContext).isNotEmpty()) {
                        lastInitAttemptFailed = false
                        lastInitErrorMessage = null
                        return@synchronized true
                    }
                    if (!hasGoogleServicesResources(appContext)) {
                        lastInitAttemptFailed = true
                        lastInitErrorMessage = "Firebase configuration (google-services.json) is missing in this APK build."
                        Log.w(
                            TAG,
                            "Missing google_app_id resource; google-services.json was not included when this APK was built."
                        )
                        return@synchronized false
                    }
                    val initialized = FirebaseApp.initializeApp(appContext)
                    val ok = initialized != null || FirebaseApp.getApps(appContext).isNotEmpty()
                    lastInitAttemptFailed = !ok
                    lastInitErrorMessage = if (ok) null else "FirebaseApp.initializeApp returned null despite google_app_id being present."
                    if (!ok) {
                        Log.w(TAG, lastInitErrorMessage.orEmpty())
                    }
                    ok
                } catch (t: Throwable) {
                    lastInitAttemptFailed = true
                    lastInitErrorMessage = t.localizedMessage ?: t.javaClass.simpleName
                    Log.e(TAG, "FirebaseApp initialization threw an exception", t)
                    false
                }
            }
        }

        fun getAuthOrNull(context: Context): FirebaseAuth? {
            if (!ensureFirebaseInitialized(context)) return null
            return try {
                Firebase.auth
            } catch (t: Throwable) {
                lastInitErrorMessage = t.localizedMessage ?: t.javaClass.simpleName
                Log.e(TAG, "Failed to obtain FirebaseAuth instance", t)
                null
            }
        }

        fun isFirebaseUnavailable(): Boolean = lastInitAttemptFailed

        fun getLastInitError(): String? = lastInitErrorMessage
    }
}
