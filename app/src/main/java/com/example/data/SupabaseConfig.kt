package com.example.data

import com.example.BuildConfig

/**
 * Public Supabase client configuration injected at build time from AI Studio Secrets / .env
 * via the Secrets Gradle Plugin (BuildConfig).
 *
 * SECURITY: Only the public SUPABASE_URL and SUPABASE_ANON_KEY belong here.
 * NEVER embed SUPABASE_SERVICE_ROLE_KEY in Android client code.
 */
object SupabaseConfig {
    const val DEFAULT_PROJECT_URL = "https://gmwpcktgbmimtkhkllka.supabase.co"
    const val BOOTSTRAP_ADMIN_EMAIL = "rayanitawfiq@gmail.com"
    const val USERNAME_SYNTHETIC_DOMAIN = "novakeno.app"

    val url: String
        get() = runCatching { BuildConfig.SUPABASE_URL }
            .getOrDefault("")
            .trim()
            .trimEnd('/')
            .ifEmpty { DEFAULT_PROJECT_URL }

    val anonKey: String
        get() = runCatching { BuildConfig.SUPABASE_ANON_KEY }
            .getOrDefault("")
            .trim()

    fun isConfigured(): Boolean =
        url.startsWith("https://") &&
            anonKey.isNotBlank() &&
            !anonKey.contains("YOUR_SUPABASE_ANON_KEY", ignoreCase = true)

    fun authUrl(path: String): String = "$url/auth/v1/${path.trimStart('/')}"
    fun restUrl(path: String): String = "$url/rest/v1/${path.trimStart('/')}"
    fun rpcUrl(fnName: String): String = "$url/rest/v1/rpc/$fnName"
    fun functionsUrl(fnName: String): String = "$url/functions/v1/$fnName"
    fun storageObjectUrl(bucket: String, objectPath: String): String =
        "$url/storage/v1/object/$bucket/${objectPath.trimStart('/')}"
    fun storagePublicUrl(bucket: String, objectPath: String): String =
        "$url/storage/v1/object/public/$bucket/${objectPath.trimStart('/')}"

    fun realtimeHost(): String =
        url.removePrefix("https://").removePrefix("http://").substringBefore('/')
}
