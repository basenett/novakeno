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
import kotlin.math.tanh
import kotlin.random.Random

/**
 * 100% original copyright-free upbeat 104 BPM lounge game-show music + realistic pneumatic ball SFX.
 * - Louder, fuller warm mix with soft-saturation limiting
 * - Catchy 8-bar melody (Fmaj9 -> Em7 -> Dm9 -> Cmaj9 -> Bbmaj7 -> Am7 -> Gm9 -> C13)
 * - Synced SFX: playBallLaunch (drum exit whoosh-pop), playBallReveal (tube drop bounce + chime), playBallClack (rail landing clack)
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
            val pcm = synthesizeUpbeatLoungeLoopPcm()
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

    /**
     * 1) Pneumatic suction WHOOSH + hollow pop as ball lifts out of the crystal drum into the riser tube.
     */
    fun playBallLaunch() {
        if (isReleased || !isActive || isMuted) return
        scope.launch {
            val durationSamples = (SAMPLE_RATE * 0.24).toInt()
            val pcm = ShortArray(durationSamples)
            val rng = Random(System.nanoTime())
            var lp = 0.0
            for (i in 0 until durationSamples) {
                val t = i.toDouble() / SAMPLE_RATE
                val norm = t / 0.24
                // Upward-swept filtered air noise
                val white = rng.nextDouble() * 2.0 - 1.0
                val alpha = (0.08 + 0.34 * norm).coerceIn(0.05, 0.45)
                lp += alpha * (white - lp)
                val airEnv = (t / 0.025).coerceAtMost(1.0) * exp(-t * 11.0)
                val whoosh = lp * airEnv * 0.55

                // Hollow suction tube thump sweeping 160 -> 410 Hz
                val popFreq = 160.0 + 250.0 * (t / 0.09).coerceAtMost(1.0)
                val popEnv = (t / 0.01).coerceAtMost(1.0) * exp(-t * 26.0)
                val pop = sin(2.0 * PI * popFreq * t) * popEnv * 0.62

                val sample = tanh((whoosh + pop) * 1.15) * 0.92
                pcm[i] = (sample * Short.MAX_VALUE).toInt().toShort()
            }
            playOneShotPcm(pcm, 260L)
        }
    }

    /**
     * 2) Crisp acrylic tube drop bounce + bright ascending reveal chime as ball enters the S-tube curve.
     */
    fun playBallReveal(ballOrder: Int) {
        if (isReleased || !isActive || isMuted) return
        scope.launch {
            val scale = doubleArrayOf(523.25, 587.33, 659.25, 783.99, 880.0, 1046.5)
            val dingFreq = scale[((ballOrder - 1).coerceAtLeast(0)) % scale.size]
            val durationSamples = (SAMPLE_RATE * 0.28).toInt()
            val pcm = ShortArray(durationSamples)
            for (i in 0 until durationSamples) {
                val t = i.toDouble() / SAMPLE_RATE
                val click1 = acrylicClickSample(t, 1180.0) * 0.48
                val click2 = acrylicClickSample(t - 0.065, 1460.0) * 0.30

                val dingT = (t - 0.02).coerceAtLeast(0.0)
                val ding = if (t >= 0.02) {
                    val env = exp(-dingT * 11.5) * (1.0 - exp(-dingT * 190.0))
                    (sin(2.0 * PI * dingFreq * dingT) + 0.28 * sin(4.0 * PI * dingFreq * dingT)) * env * 0.42
                } else 0.0

                val sample = tanh((click1 + click2 + ding) * 1.1) * 0.92
                pcm[i] = (sample * Short.MAX_VALUE).toInt().toShort()
            }
            playOneShotPcm(pcm, 300L)
        }
    }

    /**
     * 3) Realistic acrylic ball-on-ball clack as ball lands/settles into the bottom rail stack.
     */
    fun playBallClack() {
        if (isReleased || !isActive || isMuted) return
        scope.launch {
            val durationSamples = (SAMPLE_RATE * 0.16).toInt()
            val pcm = ShortArray(durationSamples)
            for (i in 0 until durationSamples) {
                val t = i.toDouble() / SAMPLE_RATE
                val c1 = acrylicClickSample(t, 960.0) * 0.65
                val c2 = acrylicClickSample(t - 0.048, 1280.0) * 0.38
                val c3 = acrylicClickSample(t - 0.092, 1520.0) * 0.20
                val sample = tanh((c1 + c2 + c3) * 1.15) * 0.92
                pcm[i] = (sample * Short.MAX_VALUE).toInt().toShort()
            }
            playOneShotPcm(pcm, 180L)
        }
    }

    private fun acrylicClickSample(dt: Double, freq: Double): Double {
        if (dt < 0.0 || dt > 0.065) return 0.0
        val env = (dt / 0.002).coerceAtMost(1.0) * exp(-dt * 72.0)
        val pitchDrop = freq * (1.0 - (dt / 0.05).coerceAtMost(0.45))
        return (sin(2.0 * PI * pitchDrop * dt) + 0.45 * sin(2.0 * PI * (freq * 0.42) * dt)) * env
    }

    fun playWinFanfare() {
        if (isReleased || !isActive || isMuted) return
        scope.launch {
            val notes = doubleArrayOf(523.25, 659.25, 783.99, 1046.5, 1318.5)
            val durationSamples = (SAMPLE_RATE * 0.78).toInt()
            val pcm = ShortArray(durationSamples)
            for (i in 0 until durationSamples) {
                val t = i.toDouble() / SAMPLE_RATE
                var mix = 0.0
                for (idx in notes.indices) {
                    val start = idx * 0.075
                    if (t >= start) {
                        val dt = t - start
                        val env = exp(-dt * 6.5) * (1.0 - exp(-dt * 150.0))
                        mix += (sin(2.0 * PI * notes[idx] * dt) + 0.22 * sin(4.0 * PI * notes[idx] * dt)) * env * 0.32
                    }
                }
                pcm[i] = (tanh(mix * 1.1) * 0.94 * Short.MAX_VALUE).toInt().toShort()
            }
            playOneShotPcm(pcm, 820L)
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

    private fun synthesizeUpbeatLoungeLoopPcm(): ShortArray {
        // 8-bar upbeat 104 BPM modern game-show lounge groove (exact seamless loop)
        val eighthSec = 60.0 / 104.0 / 2.0
        val barSec = eighthSec * 8.0
        val totalBars = 8
        val totalDuration = barSec * totalBars
        val totalSamples = (SAMPLE_RATE * totalDuration).toInt()

        data class GrooveBar(
            val bass: Double,
            val fifth: Double,
            val chord: DoubleArray,
            val melody: DoubleArray
        )

        val bars = arrayOf(
            GrooveBar(174.61, 130.81, doubleArrayOf(349.23, 440.00, 523.25, 659.25), doubleArrayOf(698.46, 0.0, 880.00, 783.99, 659.25, 0.0, 523.25, 659.25)), // Fmaj9
            GrooveBar(164.81, 123.47, doubleArrayOf(329.63, 392.00, 493.88, 587.33), doubleArrayOf(783.99, 0.0, 659.25, 587.33, 493.88, 0.0, 587.33, 659.25)), // Em7
            GrooveBar(146.83, 110.00, doubleArrayOf(293.66, 349.23, 440.00, 523.25), doubleArrayOf(659.25, 0.0, 587.33, 523.25, 440.00, 0.0, 523.25, 587.33)), // Dm9
            GrooveBar(130.81, 98.00,  doubleArrayOf(261.63, 329.63, 392.00, 493.88), doubleArrayOf(783.99, 0.0, 659.25, 523.25, 587.33, 0.0, 659.25, 783.99)), // Cmaj9
            GrooveBar(116.54, 174.61, doubleArrayOf(233.08, 293.66, 349.23, 440.00), doubleArrayOf(698.46, 0.0, 659.25, 587.33, 523.25, 0.0, 440.00, 523.25)), // Bbmaj7
            GrooveBar(110.00, 164.81, doubleArrayOf(261.63, 329.63, 392.00, 493.88), doubleArrayOf(659.25, 0.0, 783.99, 659.25, 523.25, 0.0, 493.88, 523.25)), // Am7
            GrooveBar(98.00,  146.83, doubleArrayOf(293.66, 349.23, 440.00, 466.16), doubleArrayOf(587.33, 0.0, 698.46, 659.25, 587.33, 0.0, 523.25, 587.33)), // Gm9
            GrooveBar(130.81, 196.00, doubleArrayOf(261.63, 329.63, 440.00, 466.16), doubleArrayOf(659.25, 783.99, 880.00, 0.0, 783.99, 659.25, 587.33, 523.25))  // C13
        )

        val rng = Random(4242)
        val pcm = ShortArray(totalSamples)
        for (i in 0 until totalSamples) {
            val t = i.toDouble() / SAMPLE_RATE
            val barIdx = (t / barSec).toInt().coerceIn(0, totalBars - 1)
            val barT = t - barIdx * barSec
            val eighthIdx = (barT / eighthSec).toInt().coerceIn(0, 7)
            val eighthT = barT - eighthIdx * eighthSec
            val bar = bars[barIdx]

            // 1. Silky Electric-Piano Rhodes chords (hit on 0 and push on 3)
            val chordLocalT = if (eighthIdx < 3) barT else barT - 3.0 * eighthSec
            val chordAttack = (chordLocalT / 0.02).coerceAtMost(1.0)
            val chordDecay = if (eighthIdx < 3) exp(-chordLocalT * 1.6) else exp(-chordLocalT * 1.25)
            val chordLvl = if (eighthIdx < 3) 0.088 else 0.068
            var epMix = 0.0
            for (f in bar.chord) {
                epMix += sin(2.0 * PI * f * barT) + 0.22 * sin(4.0 * PI * f * barT)
            }
            epMix *= chordAttack * chordDecay * chordLvl

            // 2. Bouncy funky bassline
            val bassFreq = when (eighthIdx) {
                0, 1 -> bar.bass
                3 -> bar.fifth
                4, 5 -> bar.bass
                6 -> bar.bass * 2.0
                else -> 0.0
            }
            val bassMix = if (bassFreq > 0.0) {
                val bLocal = when (eighthIdx) {
                    0, 1 -> barT
                    3 -> eighthT
                    4, 5 -> barT - 4.0 * eighthSec
                    else -> eighthT
                }
                val bEnv = (bLocal / 0.012).coerceAtMost(1.0) * exp(-bLocal * 4.2)
                (sin(2.0 * PI * bassFreq * bLocal) + 0.25 * sin(4.0 * PI * bassFreq * bLocal)) * bEnv * 0.26
            } else 0.0

            // 3. Sparkling celesta/bell melody hook
            val melFreq = bar.melody[eighthIdx]
            val melMix = if (melFreq > 0.0) {
                val mEnv = (eighthT / 0.008).coerceAtMost(1.0) * exp(-eighthT * 6.8)
                (sin(2.0 * PI * melFreq * eighthT) + 0.24 * sin(4.0 * PI * melFreq * eighthT)) * mEnv * 0.21
            } else 0.0

            // 4. Soft punchy kick on beats 1 & 3 (eighth 0 & 4)
            val kickMix = if (eighthIdx == 0 || eighthIdx == 4) {
                val kFreq = 52.0 + 76.0 * exp(-eighthT * 28.0)
                val kEnv = exp(-eighthT * 18.0)
                sin(2.0 * PI * kFreq * eighthT) * kEnv * 0.28
            } else 0.0

            // 5. Crisp soft shaker groove
            val shakerEnv = exp(-eighthT * 52.0)
            val shakerLvl = if (eighthIdx % 2 == 0) 0.032 else 0.018
            val shakerMix = (rng.nextDouble() * 2.0 - 1.0) * shakerEnv * shakerLvl

            // Smooth fade at loop seam
            val edgeFade = when {
                t < 0.035 -> t / 0.035
                t > totalDuration - 0.035 -> (totalDuration - t) / 0.035
                else -> 1.0
            }.coerceIn(0.0, 1.0)

            val combined = tanh((epMix + bassMix + melMix + kickMix + shakerMix) * 1.38) * 0.88 * edgeFade
            pcm[i] = (combined * Short.MAX_VALUE).toInt().toShort()
        }
        return pcm
    }

    companion object {
        private const val SAMPLE_RATE = 22050
    }
}
