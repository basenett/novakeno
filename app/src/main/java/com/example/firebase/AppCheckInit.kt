package com.example.firebase

import android.content.Context
import android.content.Intent
import android.util.Log
import com.example.BuildConfig
import com.example.NovaKenoApp
import com.google.firebase.FirebaseApp
import com.google.firebase.appcheck.FirebaseAppCheck
import com.google.firebase.appcheck.debug.DebugAppCheckProviderFactory
import com.google.firebase.appcheck.recaptcha.RecaptchaAppCheckProviderFactory
import java.util.concurrent.atomic.AtomicBoolean

private const val TAG = "AppCheckInit"

private const val DEBUG_TOKEN_EXTRA = "FIREBASE_APPCHECK_DEBUG_TOKEN"
private const val DEBUG_STORE_PREFIX = "com.google.firebase.appcheck.debug.store."
private const val DEBUG_SECRET_KEY = "com.google.firebase.appcheck.debug.DEBUG_SECRET"
private const val RECAPTCHA_SITE_KEY_RES = "recaptcha_site_key"

private val appCheckInstalled = AtomicBoolean(false)

/**
 * Safely configures Firebase App Check exactly once per process.
 * Always uses DebugAppCheckProviderFactory for DEBUG builds (never PlayIntegrity).
 */
fun configureAppCheck(context: Context, intent: Intent?) {
    try {
        if (!NovaKenoApp.ensureFirebaseInitialized(context)) {
            Log.w(TAG, "Skipping Firebase App Check setup because FirebaseApp is not initialized.")
            return
        }

        if (BuildConfig.DEBUG) {
            val debugToken = runCatching { intent?.getStringExtra(DEBUG_TOKEN_EXTRA) }.getOrNull()
            if (!debugToken.isNullOrEmpty()) {
                runCatching {
                    val persistenceKey = FirebaseApp.getInstance().persistenceKey
                    val prefs = context.getSharedPreferences(
                        "$DEBUG_STORE_PREFIX$persistenceKey",
                        Context.MODE_PRIVATE
                    )
                    // Synchronous commit() is required so the secret is persisted before
                    // DebugAppCheckProviderFactory reads it.
                    prefs.edit()
                        .putString(DEBUG_SECRET_KEY, debugToken)
                        .commit()
                    Log.d(TAG, "App Check debug secret configured successfully.")
                }.onFailure { err ->
                    Log.w(TAG, "Failed to persist App Check debug secret: ${err.message}")
                }
            }

            if (appCheckInstalled.compareAndSet(false, true)) {
                FirebaseAppCheck.getInstance().installAppCheckProviderFactory(
                    DebugAppCheckProviderFactory.getInstance()
                )
                Log.d(TAG, "DebugAppCheckProviderFactory installed.")
            } else {
                Log.d(TAG, "App Check provider already installed; skipping duplicate install.")
            }
        } else {
            if (!appCheckInstalled.compareAndSet(false, true)) {
                Log.d(TAG, "App Check provider already installed; skipping duplicate install.")
                return
            }
            val resId = context.resources.getIdentifier(
                RECAPTCHA_SITE_KEY_RES,
                "string",
                context.packageName
            )
            if (resId != 0) {
                val siteKey = runCatching { context.getString(resId) }.getOrNull().orEmpty()
                if (siteKey.isNotBlank()) {
                    FirebaseAppCheck.getInstance().installAppCheckProviderFactory(
                        RecaptchaAppCheckProviderFactory.getInstance(siteKey)
                    )
                    Log.d(TAG, "RecaptchaAppCheckProviderFactory installed.")
                } else {
                    appCheckInstalled.set(false)
                    Log.w(TAG, "recaptcha_site_key resource string is blank.")
                }
            } else {
                appCheckInstalled.set(false)
                Log.w(TAG, "recaptcha_site_key string resource not found in package.")
            }
        }
    } catch (t: Throwable) {
        Log.e(TAG, "Failed to initialize Firebase App Check", t)
    }
}
