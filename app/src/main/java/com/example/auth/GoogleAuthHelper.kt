package com.example.auth

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.util.Log
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialCustomException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.GetCredentialProviderConfigurationException
import androidx.credentials.exceptions.GetCredentialUnsupportedException
import androidx.credentials.exceptions.NoCredentialException
import com.example.NovaKenoApp
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.Companion.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.OAuthProvider
import com.google.firebase.auth.auth
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

tailrec fun Context?.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

fun FirebaseAuth.authStateFlow(): Flow<FirebaseUser?> = callbackFlow {
    val listener = FirebaseAuth.AuthStateListener { auth ->
        trySend(auth.currentUser)
    }
    try {
        addAuthStateListener(listener)
    } catch (t: Throwable) {
        Log.e("Auth", "Failed to register AuthStateListener", t)
        trySend(null)
    }
    awaitClose {
        runCatching { removeAuthStateListener(listener) }
    }
}

private fun resolveDefaultWebClientId(context: Context): String? {
    val resId = context.resources.getIdentifier(
        "default_web_client_id",
        "string",
        context.packageName
    )
    if (resId == 0) return null
    return runCatching { context.getString(resId) }
        .getOrNull()
        ?.trim()
        ?.takeIf { it.isNotEmpty() }
}

private fun formatAuthExceptionDetails(e: Throwable): String {
    val parts = mutableListOf<String>()
    val className = e::class.java.simpleName.ifBlank { "Exception" }
    parts += className
    if (e is GetCredentialException) {
        parts += "type=${e.type}"
    }
    val apiEx = generateSequence(e) { it.cause }
        .filterIsInstance<ApiException>()
        .firstOrNull()
    if (apiEx != null) {
        val codeName = runCatching { CommonStatusCodes.getStatusCodeString(apiEx.statusCode) }
            .getOrNull()
        val codeLabel = if (!codeName.isNullOrBlank()) "${apiEx.statusCode} ($codeName)" else "${apiEx.statusCode}"
        parts += "statusCode=$codeLabel"
    }
    val msg = (e.message ?: e.cause?.message)?.trim()
    if (!msg.isNullOrBlank()) {
        parts += msg
    }
    return parts.joinToString(" | ")
}

private fun isGenuineUserCancellation(e: Throwable): Boolean {
    if (e !is GetCredentialCancellationException) return false
    val msg = (e.message ?: e.cause?.message).orEmpty().lowercase()
    val looksLikeProviderFailure = msg.contains("cannot find a matching credential") ||
        msg.contains("developer_error") ||
        msg.contains("10:") ||
        msg.contains("no credential") ||
        msg.contains("reauth failed") ||
        msg.contains("provider")
    return !looksLikeProviderFailure
}

private fun shouldFallbackToGoogleOAuth(e: Throwable): Boolean {
    if (e is NoCredentialException ||
        e is GetCredentialUnsupportedException ||
        e is GetCredentialProviderConfigurationException ||
        e is GetCredentialCustomException
    ) {
        return true
    }
    if (e is GetCredentialCancellationException) {
        return !isGenuineUserCancellation(e)
    }
    val apiEx = generateSequence(e) { it.cause }
        .filterIsInstance<ApiException>()
        .firstOrNull()
    if (apiEx != null && (apiEx.statusCode == CommonStatusCodes.DEVELOPER_ERROR || apiEx.statusCode == 16)) {
        return true
    }
    val msg = (e.message ?: e.cause?.message).orEmpty().lowercase()
    return msg.contains("cannot find a matching credential") ||
        msg.contains("no credentials available") ||
        msg.contains("developer_error") ||
        msg.contains("reauth failed") ||
        msg.contains("provider")
}

private suspend fun signInWithGoogleCredential(
    auth: FirebaseAuth,
    cm: CredentialManager,
    activity: Activity,
    request: GetCredentialRequest
): Boolean {
    val cred = cm.getCredential(activity, request).credential
    if (cred is CustomCredential && cred.type == TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
        val token = GoogleIdTokenCredential.createFrom(cred.data).idToken
        auth.signInWithCredential(GoogleAuthProvider.getCredential(token, null)).await()
        return true
    }
    return false
}

private suspend fun signInWithGoogleWebOAuthFallback(
    auth: FirebaseAuth,
    activity: Activity
) {
    val provider = OAuthProvider.newBuilder("google.com")
        .addCustomParameter("prompt", "select_account")
        .build()
    auth.startActivityForSignInWithProvider(activity, provider).await()
}

fun completePendingOAuthIfAny(
    context: Context,
    onAuthSuccess: () -> Unit,
    onAuthError: (String) -> Unit,
    scope: CoroutineScope
) {
    val auth = NovaKenoApp.getAuthOrNull(context) ?: return
    val pending = runCatching { auth.pendingAuthResult }.getOrNull() ?: return
    scope.launch {
        try {
            val result = pending.await()
            if (result.user != null) {
                onAuthSuccess()
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            val detail = formatAuthExceptionDetails(e)
            Log.e("Auth", "Pending Google OAuth failed: $detail", e)
            onAuthError(detail)
        }
    }
}

fun attemptAutoSignIn(
    context: Context,
    credentialManager: CredentialManager?,
    onAuthSuccess: () -> Unit,
    onUnauthenticated: () -> Unit,
    scope: CoroutineScope
): Job? {
    val auth = NovaKenoApp.getAuthOrNull(context) ?: run {
        onUnauthenticated()
        return null
    }
    if (runCatching { auth.currentUser }.getOrNull() != null) {
        onAuthSuccess()
        return null
    }
    val activity = context.findActivity() ?: run {
        onUnauthenticated()
        return null
    }
    val cm = credentialManager ?: runCatching { CredentialManager.create(activity) }.getOrNull() ?: run {
        onUnauthenticated()
        return null
    }
    val clientId = resolveDefaultWebClientId(context) ?: run {
        onUnauthenticated()
        return null
    }
    val googleIdOption = GetGoogleIdOption.Builder()
        .setFilterByAuthorizedAccounts(true)
        .setServerClientId(clientId)
        .setAutoSelectEnabled(true)
        .build()
    val request = GetCredentialRequest.Builder()
        .addCredentialOption(googleIdOption)
        .build()
    return scope.launch {
        try {
            if (signInWithGoogleCredential(auth, cm, activity, request)) {
                onAuthSuccess()
            } else {
                onUnauthenticated()
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            onUnauthenticated()
        }
    }
}

fun onGoogleSignInClicked(
    context: Context,
    credentialManager: CredentialManager?,
    onAuthSuccess: () -> Unit,
    onAuthError: (String) -> Unit,
    scope: CoroutineScope,
    onAuthCancelled: (String?) -> Unit = {}
) {
    val activity = context.findActivity() ?: run {
        onAuthError("Unable to launch Google Sign-In without an Activity context")
        return
    }
    val cm = runCatching { CredentialManager.create(activity) }.getOrNull() ?: credentialManager ?: run {
        onAuthError("Google Credential Manager is unavailable on this device.")
        return
    }
    val auth = NovaKenoApp.getAuthOrNull(context) ?: run {
        onAuthError("Firebase is not initialized in this build (missing google-services.json)")
        return
    }
    val clientId = resolveDefaultWebClientId(context) ?: run {
        onAuthError("Google Sign-In configuration missing: default_web_client_id not found")
        return
    }
    Log.d("Auth", "Starting Google Sign-In pkg=${context.packageName} serverClientId=$clientId")
    val primaryRequest = GetCredentialRequest.Builder()
        .addCredentialOption(GetSignInWithGoogleOption.Builder(serverClientId = clientId).build())
        .build()
    val secondaryRequest = GetCredentialRequest.Builder()
        .addCredentialOption(
            GetGoogleIdOption.Builder()
                .setFilterByAuthorizedAccounts(false)
                .setServerClientId(clientId)
                .setAutoSelectEnabled(false)
                .build()
        )
        .build()

    scope.launch {
        try {
            if (signInWithGoogleCredential(auth, cm, activity, primaryRequest)) {
                onAuthSuccess()
                return@launch
            }
            onAuthError("Unexpected credential type")
        } catch (e: CancellationException) {
            throw e
        } catch (primaryError: Throwable) {
            if (isGenuineUserCancellation(primaryError)) {
                val detail = formatAuthExceptionDetails(primaryError)
                Log.w("Auth", "Google Sign-In cancelled: $detail", primaryError)
                onAuthCancelled(detail)
                return@launch
            }
            val primaryDetail = formatAuthExceptionDetails(primaryError)
            Log.w("Auth", "Primary GetSignInWithGoogleOption failed, trying fallback: $primaryDetail", primaryError)

            if (shouldFallbackToGoogleOAuth(primaryError)) {
                try {
                    if (signInWithGoogleCredential(auth, cm, activity, secondaryRequest)) {
                        onAuthSuccess()
                        return@launch
                    }
                } catch (e: CancellationException) {
                    throw e
                } catch (secondaryError: Throwable) {
                    if (isGenuineUserCancellation(secondaryError)) {
                        val detail = formatAuthExceptionDetails(secondaryError)
                        Log.w("Auth", "Google Sign-In fallback cancelled: $detail", secondaryError)
                        onAuthCancelled(detail)
                        return@launch
                    }
                    Log.w(
                        "Auth",
                        "Secondary GetGoogleIdOption failed, launching Firebase Google OAuth: ${formatAuthExceptionDetails(secondaryError)}",
                        secondaryError
                    )
                }

                try {
                    signInWithGoogleWebOAuthFallback(auth, activity)
                    onAuthSuccess()
                    return@launch
                } catch (e: CancellationException) {
                    throw e
                } catch (oauthError: Throwable) {
                    val oauthDetail = formatAuthExceptionDetails(oauthError)
                    Log.e("Auth", "Firebase Google OAuth fallback failed: $oauthDetail", oauthError)
                    onAuthError("$primaryDetail\n$oauthDetail")
                    return@launch
                }
            }

            Log.e("Auth", "Google Sign-In failed: $primaryDetail", primaryError)
            onAuthError(primaryDetail)
        }
    }
}

fun signOutUser(
    credentialManager: CredentialManager?,
    scope: CoroutineScope,
    onSignOutComplete: () -> Unit = {}
) {
    scope.launch {
        withContext(NonCancellable) {
            try {
                credentialManager?.clearCredentialState(ClearCredentialStateRequest())
            } catch (e: Exception) {
                Log.w("Auth", "Failed to clear credential state: ${e.message}")
            } finally {
                runCatching { Firebase.auth.signOut() }
                    .onFailure { Log.w("Auth", "Sign-out skipped: ${it.message}") }
                onSignOutComplete()
            }
        }
    }
}
