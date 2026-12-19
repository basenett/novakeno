package com.example

import android.app.Application
import android.content.Context
import android.util.Log
import com.example.firebase.configureAppCheck
import com.example.notifications.NovaNotificationHelper
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth

class NovaKenoApp : Application() {

    override fun onCreate() {
        super.onCreate()
        try {
            val ready = ensureFirebaseInitialized(this)
            if (ready) {
                configureAppCheck(this, null)
            } else {
                Log.w(
                    TAG,
                    "FirebaseApp could not be initialized at startup (missing google-services.json resources?). Running in safe recovery mode."
                )
            }
        } catch (t: Throwable) {
            Log.e(TAG, "Unexpected error during Firebase startup initialization", t)
        }

        try {
            NovaNotificationHelper.ensureChannel(this)
        } catch (t: Throwable) {
            Log.e(TAG, "Failed to ensure notification channel on startup", t)
        }
    }

    companion object {
        private const val TAG = "NovaKenoApp"

        @Volatile
        private var lastInitAttemptFailed: Boolean = false

        fun ensureFirebaseInitialized(context: Context): Boolean {
            return synchronized(this) {
                try {
                    val appContext = context.applicationContext ?: context
                    if (FirebaseApp.getApps(appContext).isNotEmpty()) {
                        lastInitAttemptFailed = false
                        return@synchronized true
                    }
                    val initialized = FirebaseApp.initializeApp(appContext)
                    val ok = initialized != null || FirebaseApp.getApps(appContext).isNotEmpty()
                    lastInitAttemptFailed = !ok
                    if (!ok) {
                        Log.w(
                            TAG,
                            "FirebaseApp.initializeApp returned null; verify google-services.json is configured for this build."
                        )
                    }
                    ok
                } catch (t: Throwable) {
                    lastInitAttemptFailed = true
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
                Log.e(TAG, "Failed to obtain FirebaseAuth instance", t)
                null
            }
        }

        fun isFirebaseUnavailable(): Boolean = lastInitAttemptFailed
    }
}
