package com.example.data

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class WalletSnapshot(
    val userId: String = "",
    val serverBalance: Long = 0L,
    val version: Long = -1L,
    val pendingDelta: Long = 0L
) {
    val displayedBalance: Long
        get() = (serverBalance + pendingDelta).coerceAtLeast(0L)
}

/**
 * Single authoritative in-memory wallet balance store for Android.
 * - Rejects stale out-of-order updates where `version < currentVersion`.
 * - Never persists balance to SharedPreferences, Room, or local disk cache.
 * - Pending optimistic delta is temporary and always cleared on authoritative server commit.
 */
object BalanceStore {
    private val _state = MutableStateFlow(WalletSnapshot())
    val state: StateFlow<WalletSnapshot> = _state.asStateFlow()

    val currentBalance: Long
        get() = _state.value.displayedBalance

    val currentVersion: Long
        get() = _state.value.version

    @Synchronized
    fun resetForUser(userId: String = "") {
        _state.value = WalletSnapshot(userId = userId, serverBalance = 0L, version = -1L, pendingDelta = 0L)
    }

    @Synchronized
    fun applyServer(userId: String, balance: Long, version: Long): Boolean {
        val cur = _state.value
        val safeBal = balance.coerceAtLeast(0L)
        if (cur.userId == userId && cur.version >= 0L && version >= 0L && version < cur.version) {
            return false // Drop stale snapshot to prevent balance flicker
        }
        val nextVer = if (cur.userId == userId) maxOf(cur.version, version) else version
        _state.value = WalletSnapshot(
            userId = userId,
            serverBalance = safeBal,
            version = nextVer,
            pendingDelta = 0L
        )
        return true
    }

    @Synchronized
    fun setPendingDelta(userId: String, delta: Long) {
        val cur = _state.value
        if (cur.userId == userId) {
            _state.value = cur.copy(pendingDelta = delta)
        }
    }

    @Synchronized
    fun clearPendingDelta(userId: String) {
        val cur = _state.value
        if (cur.userId == userId && cur.pendingDelta != 0L) {
            _state.value = cur.copy(pendingDelta = 0L)
        }
    }
}
