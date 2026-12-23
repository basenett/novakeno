package com.example.data

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONObject

data class SupabaseAuthUser(
    val uid: String,
    val email: String,
    val displayName: String,
    val photoUrl: String? = null,
    val isEmailVerified: Boolean = true
)

/**
 * Manages Supabase Auth JWT sessions on Android (Google ID Token + Email/Password).
 * Persists ONLY auth session metadata/tokens in SharedPreferences — NEVER caches wallet balances.
 */
object SupabaseAuthManager {
    private const val TAG = "SupabaseAuth"
    private const val PREFS_NAME = "novakeno_supabase_auth_session"
    private const val KEY_ACCESS_TOKEN = "access_token"
    private const val KEY_REFRESH_TOKEN = "refresh_token"
    private const val KEY_EXPIRES_AT_SEC = "expires_at_sec"
    private const val KEY_UID = "uid"
    private const val KEY_EMAIL = "email"
    private const val KEY_DISPLAY_NAME = "display_name"
    private const val KEY_PHOTO_URL = "photo_url"
    private const val KEY_EMAIL_VERIFIED = "email_verified"

    private val refreshMutex = Mutex()
    private var prefs: SharedPreferences? = null

    @Volatile
    private var accessToken: String? = null

    @Volatile
    private var refreshToken: String? = null

    @Volatile
    private var expiresAtSec: Long = 0L

    private val _currentUser = MutableStateFlow<SupabaseAuthUser?>(null)
    val currentUser: StateFlow<SupabaseAuthUser?> = _currentUser.asStateFlow()

    val currentUserOrNull: SupabaseAuthUser?
        get() = _currentUser.value

    @Synchronized
    fun init(context: Context) {
        if (prefs != null) return
        val p = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs = p
        val storedAccess = p.getString(KEY_ACCESS_TOKEN, null)
        val storedRefresh = p.getString(KEY_REFRESH_TOKEN, null)
        val storedUid = p.getString(KEY_UID, null)
        if (!storedUid.isNullOrBlank() && !storedAccess.isNullOrBlank()) {
            accessToken = storedAccess
            refreshToken = storedRefresh
            expiresAtSec = p.getLong(KEY_EXPIRES_AT_SEC, 0L)
            _currentUser.value = SupabaseAuthUser(
                uid = storedUid,
                email = p.getString(KEY_EMAIL, "").orEmpty(),
                displayName = p.getString(KEY_DISPLAY_NAME, "Nova Player").orEmpty().ifBlank { "Nova Player" },
                photoUrl = p.getString(KEY_PHOTO_URL, null),
                isEmailVerified = p.getBoolean(KEY_EMAIL_VERIFIED, true)
            )
        }
    }

    suspend fun getValidAccessToken(): String? {
        val tok = accessToken ?: return null
        val nowSec = System.currentTimeMillis() / 1000L
        if (expiresAtSec > 0L && nowSec >= expiresAtSec - 60L) {
            return forceRefreshToken() ?: tok
        }
        return tok
    }

    suspend fun forceRefreshToken(): String? = refreshMutex.withLock {
        val rt = refreshToken ?: return@withLock null
        val payload = JSONObject().put("refresh_token", rt)
        val resp = SupabaseHttpClient.request(
            method = "POST",
            fullUrl = SupabaseConfig.authUrl("token?grant_type=refresh_token"),
            bodyJson = payload.toString(),
            accessToken = SupabaseConfig.anonKey,
            retryOnAuth401 = false
        )
        if (resp.isSuccessful) {
            applyAuthResponse(resp.asJsonObject())
            accessToken
        } else {
            if (resp.statusCode == 400 || resp.statusCode == 401) {
                Log.w(TAG, "Refresh token rejected (${resp.statusCode}); signing out session.")
                clearLocalSession()
            }
            null
        }
    }

    suspend fun signInWithGoogleIdToken(idToken: String): Result<SupabaseAuthUser> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject()
                .put("provider", "google")
                .put("id_token", idToken)
            val resp = SupabaseHttpClient.request(
                method = "POST",
                fullUrl = SupabaseConfig.authUrl("token?grant_type=id_token"),
                bodyJson = payload.toString(),
                accessToken = SupabaseConfig.anonKey,
                retryOnAuth401 = false
            )
            if (!resp.isSuccessful) {
                return@withContext Result.failure(IllegalStateException(resp.errorMessage("Google sign-in failed")))
            }
            val user = applyAuthResponse(resp.asJsonObject())
                ?: return@withContext Result.failure(IllegalStateException("Invalid auth response from server"))
            Result.success(user)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun signInWithEmailPassword(email: String, password: String): Result<SupabaseAuthUser> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject()
                .put("email", email.trim().lowercase())
                .put("password", password)
            val resp = SupabaseHttpClient.request(
                method = "POST",
                fullUrl = SupabaseConfig.authUrl("token?grant_type=password"),
                bodyJson = payload.toString(),
                accessToken = SupabaseConfig.anonKey,
                retryOnAuth401 = false
            )
            if (!resp.isSuccessful) {
                return@withContext Result.failure(IllegalStateException(resp.errorMessage("Invalid credentials")))
            }
            val user = applyAuthResponse(resp.asJsonObject())
                ?: return@withContext Result.failure(IllegalStateException("Invalid auth response from server"))
            Result.success(user)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun signOut() {
        val tok = accessToken
        clearLocalSession()
        if (!tok.isNullOrBlank() && SupabaseConfig.isConfigured()) {
            runCatching {
                SupabaseHttpClient.request(
                    method = "POST",
                    fullUrl = SupabaseConfig.authUrl("logout"),
                    bodyJson = "{}",
                    accessToken = tok,
                    retryOnAuth401 = false
                )
            }
        }
    }

    private fun clearLocalSession() {
        accessToken = null
        refreshToken = null
        expiresAtSec = 0L
        BalanceStore.resetForUser("")
        _currentUser.value = null
        prefs?.edit()?.clear()?.apply()
    }

    private fun applyAuthResponse(json: JSONObject): SupabaseAuthUser? {
        val tok = json.optString("access_token").takeIf { it.isNotBlank() } ?: return null
        val rt = json.optString("refresh_token").takeIf { it.isNotBlank() }
        val expiresIn = json.optLong("expires_in", 3600L)
        val expAt = json.optLong("expires_at", (System.currentTimeMillis() / 1000L) + expiresIn)
        val userObj = json.optJSONObject("user") ?: return null
        val uid = userObj.optString("id").takeIf { it.isNotBlank() } ?: return null
        val email = userObj.optString("email", "")
        val meta = userObj.optJSONObject("user_metadata") ?: JSONObject()
        val displayName = meta.optString("full_name").ifBlank {
            meta.optString("name").ifBlank {
                meta.optString("display_name").ifBlank {
                    email.substringBefore('@').ifBlank { "Nova Player" }
                }
            }
        }
        val photo = meta.optString("avatar_url").ifBlank { meta.optString("picture") }.takeIf { it.isNotBlank() }
        val verified = userObj.optString("email_confirmed_at").isNotBlank() ||
            userObj.optString("confirmed_at").isNotBlank() ||
            email.endsWith("@${SupabaseConfig.USERNAME_SYNTHETIC_DOMAIN}", ignoreCase = true)

        val authUser = SupabaseAuthUser(
            uid = uid,
            email = email,
            displayName = displayName,
            photoUrl = photo,
            isEmailVerified = verified
        )
        accessToken = tok
        refreshToken = rt ?: refreshToken
        expiresAtSec = expAt
        BalanceStore.resetForUser(uid)
        _currentUser.value = authUser

        prefs?.edit()?.apply {
            putString(KEY_ACCESS_TOKEN, tok)
            putString(KEY_REFRESH_TOKEN, refreshToken)
            putLong(KEY_EXPIRES_AT_SEC, expAt)
            putString(KEY_UID, uid)
            putString(KEY_EMAIL, email)
            putString(KEY_DISPLAY_NAME, displayName)
            putString(KEY_PHOTO_URL, photo)
            putBoolean(KEY_EMAIL_VERIFIED, verified)
            apply()
        }
        return authUser
    }
}
