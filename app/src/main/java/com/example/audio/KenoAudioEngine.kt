package com.example.audio

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

/**
 * 100% original synthesized copyright-free cozy casino/Keno lounge loop + ball/win SFX.
 * Loops only while Live Keno screen is active, resumed, and unmuted.
 */
class KenoAudioEngine {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var musicTrack: AudioTrack? = null
    private var initJob: Job? = null

    @Volatile
    private var isMuted: Boolean = false

    @Volatile
    private var isActive: Boolean = false

    @Volatile
    private var isReleased: Boolean = false

    fun setMuted(muted: Boolean) {
        isMuted = muted
        syncPlayback()
    }

    fun setActive(active: Boolean) {
        isActive = active
        syncPlayback()
    }

    private fun syncPlayback() {
        if (isReleased) return
        val shouldPlay = isActive && !isMuted
        if (!shouldPlay) {
            runCatching {
                musicTrack?.let { track ->
                    if (track.playState == AudioTrack.PLAYSTATE_PLAYING) {
                        track.pause()
                    }
                }
            }
            return
        }

        val existing = musicTrack
        if (existing != null) {
            runCatching {
                if (existing.state == AudioTrack.STATE_INITIALIZED &&
                    existing.playState != AudioTrack.PLAYSTATE_PLAYING
                ) {
                    existing.play()
                }
            }
            return
        }

        if (initJob?.isActive == true) return
        initJob = scope.launch {
            val pcm = synthesizeLoungeLoopPcm()
            if (isReleased) return@launch
            runCatching {
                val attributes = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build()
                val format = AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(SAMPLE_RATE)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
                val track = AudioTrack.Builder()
                    .setAudioAttributes(attributes)
                    .setAudioFormat(format)
                    .setTransferMode(AudioTrack.MODE_STATIC)
                    .setBufferSizeInBytes(pcm.size * 2)
                    .build()
                if (track.state == AudioTrack.STATE_INITIALIZED) {
                    track.write(pcm, 0, pcm.size)
                    track.setLoopPoints(0, pcm.size, -1)
                    musicTrack = track
                    if (isActive && !isMuted && !isReleased) {
                        track.play()
                    }
                } else {
                    track.release()
                }
            }
        }
    }

    fun playBallReveal(ballOrder: Int) {
        if (isReleased || !isActive || isMuted) return
        scope.launch {
            val scale = doubleArrayOf(523.25, 587.33, 659.25, 783.99, 880.0, 1046.5)
            val dingFreq = scale[((ballOrder - 1).coerceAtLeast(0)) % scale.size]
            val durationSamples = (SAMPLE_RATE * 0.24).toInt()
            val pcm = ShortArray(durationSamples)
            for (i in 0 until durationSamples) {
                val t = i.toDouble() / SAMPLE_RATE
                val popEnv = exp(-t * 36.0)
                val popFreq = 220.0 + 270.0 * (t / 0.08).coerceAtMost(1.0)
                val popWave = sin(2.0 * PI * popFreq * t) * popEnv * 0.34

                val dingT = (t - 0.025).coerceAtLeast(0.0)
                val dingWave = if (t >= 0.025) {
                    val dingEnv = exp(-dingT * 14.0) * (1.0 - exp(-dingT * 180.0))
                    (sin(2.0 * PI * dingFreq * dingT) + 0.25 * sin(4.0 * PI * dingFreq * dingT)) * dingEnv * 0.28
                } else 0.0

                val sample = ((popWave + dingWave).coerceIn(-0.95, 0.95) * Short.MAX_VALUE).toInt()
                pcm[i] = sample.toShort()
            }
            playOneShotPcm(pcm, 260L)
        }
    }

    fun playWinFanfare() {
        if (isReleased || !isActive || isMuted) return
        scope.launch {
            val notes = doubleArrayOf(523.25, 659.25, 783.99, 1046.5, 1318.5)
            val durationSamples = (SAMPLE_RATE * 0.72).toInt()
            val pcm = ShortArray(durationSamples)
            for (i in 0 until durationSamples) {
                val t = i.toDouble() / SAMPLE_RATE
                var mix = 0.0
                for (idx in notes.indices) {
                    val start = idx * 0.075
                    if (t >= start) {
                        val dt = t - start
                        val env = exp(-dt * 7.5) * (1.0 - exp(-dt * 140.0))
                        mix += sin(2.0 * PI * notes[idx] * dt) * env * 0.22
                    }
                }
                pcm[i] = (mix.coerceIn(-0.95, 0.95) * Short.MAX_VALUE).toInt().toShort()
            }
            playOneShotPcm(pcm, 760L)
        }
    }

    private suspend fun playOneShotPcm(pcm: ShortArray, holdMs: Long) {
        runCatching {
            val attributes = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
            val format = AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(SAMPLE_RATE)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build()
            val track = AudioTrack.Builder()
                .setAudioAttributes(attributes)
                .setAudioFormat(format)
                .setTransferMode(AudioTrack.MODE_STATIC)
                .setBufferSizeInBytes(pcm.size * 2)
                .build()
            if (track.state == AudioTrack.STATE_INITIALIZED) {
                track.write(pcm, 0, pcm.size)
                track.play()
                delay(holdMs)
            }
            track.release()
        }
    }

    fun release() {
        if (isReleased) return
        isReleased = true
        isActive = false
        initJob?.cancel()
        runCatching {
            musicTrack?.stop()
            musicTrack?.release()
        }
        musicTrack = null
        scope.cancel()
    }

    private fun synthesizeLoungeLoopPcm(): ShortArray {
        // Exact 10.0-second 4-bar casino lounge progression at 96 BPM (seamless loop)
        val totalSamples = SAMPLE_RATE * 10
        val barSec = 2.5
        val beatSec = 0.625

        data class LoungeChord(val bass: Double, val pad: DoubleArray, val arp: DoubleArray)
        val chords = arrayOf(
            LoungeChord(146.83, doubleArrayOf(261.63, 329.63, 349.23, 440.0), doubleArrayOf(523.25, 659.25, 587.33, 440.0)), // Dm9
            LoungeChord(98.00, doubleArrayOf(246.94, 329.63, 349.23, 440.0), doubleArrayOf(493.88, 659.25, 587.33, 392.0)),  // G13
            LoungeChord(130.81, doubleArrayOf(246.94, 293.66, 329.63, 392.0), doubleArrayOf(523.25, 659.25, 783.99, 587.33)), // Cmaj9
            LoungeChord(110.00, doubleArrayOf(246.94, 261.63, 329.63, 392.0), doubleArrayOf(440.00, 523.25, 659.25, 493.88))  // Am9
        )

        val pcm = ShortArray(totalSamples)
        for (i in 0 until totalSamples) {
            val t = i.toDouble() / SAMPLE_RATE
            val barIdx = (t / barSec).toInt().coerceIn(0, 3)
            val barT = t - barIdx * barSec
            val chord = chords[barIdx]

            // Soft electric piano chord pad + warm bass
            val padAttack = (barT / 0.06).coerceAtMost(1.0)
            val padDecay = exp(-barT * 1.15)
            val padEnv = padAttack * padDecay
            var padMix = 0.0
            for (freq in chord.pad) {
                padMix += (sin(2.0 * PI * freq * barT) + 0.16 * sin(4.0 * PI * freq * barT))
            }
            val bassEnv = (barT / 0.03).coerceAtMost(1.0) * exp(-barT * 2.1)
            val bassMix = sin(2.0 * PI * chord.bass * barT) * bassEnv * 0.24

            // Gentle marimba arpeggio on each beat of the bar
            val beatIdx = (barT / beatSec).toInt().coerceIn(0, 3)
            val beatT = barT - beatIdx * beatSec
            val arpFreq = chord.arp[beatIdx % chord.arp.size]
            val arpEnv = (beatT / 0.015).coerceAtMost(1.0) * exp(-beatT * 6.5)
            val arpMix = sin(2.0 * PI * arpFreq * beatT) * arpEnv * 0.16

            // Smooth crossfade at loop boundaries so loop wraps cleanly
            val edgeFade = when {
                t < 0.04 -> t / 0.04
                t > 9.96 -> (10.0 - t) / 0.04
                else -> 1.0
            }.coerceIn(0.0, 1.0)

            val combined = ((padMix * padEnv * 0.065) + bassMix + arpMix) * edgeFade * 0.72
            pcm[i] = (combined.coerceIn(-0.95, 0.95) * Short.MAX_VALUE).toInt().toShort()
        }
        return pcm
    }

    companion object {
        private const val SAMPLE_RATE = 22050
    }
}
