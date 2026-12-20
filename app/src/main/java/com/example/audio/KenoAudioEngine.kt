package com.example.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.Locale
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin
import kotlin.math.tanh
import kotlin.random.Random

/**
 * 100% original copyright-free upbeat 108 BPM game-show lounge music + continuous crystal drum air-blower
 * + pre-cached zero-lag realistic acrylic ball SFX + natural English female voice announcer (numbers 1..80).
 *
 * All PCM buffers are pre-synthesized once on a background thread so low-end phones never stutter during live draws.
 */
class KenoAudioEngine {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var musicTrack: AudioTrack? = null
    private var drumTrack: AudioTrack? = null
    private var initJob: Job? = null
    private var duckFallbackJob: Job? = null

    private var tts: TextToSpeech? = null

    @Volatile
    private var ttsReady: Boolean = false

    @Volatile
    private var isMuted: Boolean = false

    @Volatile
    private var isActive: Boolean = false

    @Volatile
    private var isDrawingActive: Boolean = false

    @Volatile
    private var isSpeechDucking: Boolean = false

    @Volatile
    private var isReleased: Boolean = false

    @Volatile
    private var lastAnnouncedKey: String? = null

    // Pre-cached SFX PCM buffers (computed once -> zero per-ball CPU spike!)
    @Volatile
    private var launchPcm: ShortArray? = null

    @Volatile
    private var clackPcm: ShortArray? = null

    @Volatile
    private var winPcm: ShortArray? = null

    @Volatile
    private var revealPcmScale: Array<ShortArray>? = null

    fun initAnnouncer(context: Context) {
        if (isReleased || tts != null) return
        val appContext = context.applicationContext
        runCatching {
            tts = TextToSpeech(appContext) { status ->
                if (isReleased) return@TextToSpeech
                if (status == TextToSpeech.SUCCESS) {
                    configureBestFemaleEnglishVoice(tts)
                    tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                        override fun onStart(utteranceId: String?) {
                            duckForSpeech(true)
                        }

                        override fun onDone(utteranceId: String?) {
                            duckForSpeech(false)
                        }

                        @Deprecated("Deprecated in Java")
                        override fun onError(utteranceId: String?) {
                            duckForSpeech(false)
                        }
                    })
                    ttsReady = true
                }
            }
        }
    }

    private fun configureBestFemaleEnglishVoice(engine: TextToSpeech?) {
        engine ?: return
        runCatching {
            val voices = engine.voices.orEmpty()
            var best: Voice? = null
            var bestScore = Int.MIN_VALUE

            val femaleTokens = listOf(
                "ava", "zoe", "samantha", "karen", "moira", "tessa", "aria", "jenny",
                "sonia", "libby", "female", "woman", "sfg", "tpf", "iom", "iol",
                "tpc", "iob", "gba", "gbb", "gbc", "f00", "f01", "f02"
            )
            val maleTokens = listOf(
                "male", "man", "daniel", "george", "rjs", "sfb", "tpd", "tom", "david", "mark"
            )

            for (voice in voices) {
                val loc = voice.locale ?: continue
                if (!loc.language.equals("en", ignoreCase = true)) continue
                val name = voice.name.lowercase(Locale.ROOT)
                var score = 0

                if (loc.country.equals("US", ignoreCase = true)) score += 30
                else if (loc.country.equals("GB", ignoreCase = true)) score += 26
                else score += 12

                // Prefer high-quality OFFLINE voices so weak internet never delays number announcements
                if (!voice.isNetworkConnectionRequired) score += 28
                score += (voice.quality / 25)

                if (name.contains("neural") || name.contains("natural") || name.contains("enhanced")) score += 24
                if (femaleTokens.any { name.contains(it) }) score += 36
                if (maleTokens.any { name.contains(it) }) score -= 50

                if (score > bestScore) {
                    bestScore = score
                    best = voice
                }
            }

            if (best != null) {
                engine.voice = best
            } else {
                engine.language = Locale.US
            }
            engine.setPitch(1.06f)
            engine.setSpeechRate(0.94f)
        }
    }

    fun setMuted(muted: Boolean) {
        isMuted = muted
        if (muted) {
            stopSpeech()
        }
        syncPlayback()
    }

    fun setActive(active: Boolean) {
        isActive = active
        if (!active) {
            stopSpeech()
        }
        syncPlayback()
    }

    fun setDrawingActive(active: Boolean) {
        if (isDrawingActive == active) return
        isDrawingActive = active
        if (!active) {
            lastAnnouncedKey = null
        }
        syncDrumPlayback()
    }

    private fun duckForSpeech(speaking: Boolean) {
        isSpeechDucking = speaking
        duckFallbackJob?.cancel()
        if (speaking) {
            duckFallbackJob = scope.launch {
                delay(2200L)
                isSpeechDucking = false
                applyVolumes()
            }
        }
        applyVolumes()
    }

    private fun applyVolumes() {
        val mVol = if (isSpeechDucking) DUCK_MUSIC_VOLUME else BASE_MUSIC_VOLUME
        val dVol = if (isSpeechDucking) DUCK_DRUM_VOLUME else BASE_DRUM_VOLUME
        runCatching { musicTrack?.setVolume(mVol) }
        runCatching { drumTrack?.setVolume(dVol) }
    }

    private fun stopSpeech() {
        duckForSpeech(false)
        runCatching { tts?.stop() }
    }

    /**
     * Announces each drawn ball number (1..80) in a clear, pleasant English female voice.
     * Automatically ducks music and crystal drum roar while speaking.
     */
    fun announceBallNumber(number: Int, roundKey: String = "") {
        if (isReleased || !isActive || isMuted || !ttsReady) return
        if (number !in 1..80) return
        val key = "${roundKey}_$number"
        if (key == lastAnnouncedKey) return
        lastAnnouncedKey = key

        val engine = tts ?: return
        runCatching {
            duckForSpeech(true)
            engine.speak(number.toString(), TextToSpeech.QUEUE_FLUSH, null, "ball_$key")
        }.onFailure {
            duckForSpeech(false)
        }
    }

    private fun syncDrumPlayback() {
        if (isReleased) return
        val shouldPlayDrum = isActive && !isMuted && isDrawingActive
        val track = drumTrack ?: return
        runCatching {
            if (shouldPlayDrum) {
                if (track.state == AudioTrack.STATE_INITIALIZED &&
                    track.playState != AudioTrack.PLAYSTATE_PLAYING
                ) {
                    applyVolumes()
                    track.play()
                }
            } else {
                if (track.playState == AudioTrack.PLAYSTATE_PLAYING) {
                    track.pause()
                }
            }
        }
    }

    private fun syncPlayback() {
        if (isReleased) return
        val shouldPlay = isActive && !isMuted
        if (!shouldPlay) {
            runCatching {
                musicTrack?.let { if (it.playState == AudioTrack.PLAYSTATE_PLAYING) it.pause() }
                drumTrack?.let { if (it.playState == AudioTrack.PLAYSTATE_PLAYING) it.pause() }
            }
            return
        }

        val existingMusic = musicTrack
        if (existingMusic != null) {
            runCatching {
                if (existingMusic.state == AudioTrack.STATE_INITIALIZED &&
                    existingMusic.playState != AudioTrack.PLAYSTATE_PLAYING
                ) {
                    applyVolumes()
                    existingMusic.play()
                }
            }
            syncDrumPlayback()
            return
        }

        if (initJob?.isActive == true) return
        initJob = scope.launch {
            // Pre-cache all lightweight SFX buffers first so ball sounds respond instantaneously
            launchPcm = synthesizeBallLaunchPcm()
            clackPcm = synthesizeBallClackPcm()
            revealPcmScale = Array(6) { idx -> synthesizeBallRevealPcm(idx + 1) }
            winPcm = synthesizeWinFanfarePcm()

            if (isReleased) return@launch
            val drumPcm = synthesizeCrystalDrumLoopPcm()
            if (isReleased) return@launch
            drumTrack = createLoopingTrack(drumPcm, BASE_DRUM_VOLUME)
            syncDrumPlayback()

            val musicPcm = synthesizeUpbeatLoungeLoopPcm()
            if (isReleased) return@launch
            musicTrack = createLoopingTrack(musicPcm, BASE_MUSIC_VOLUME)
            if (isActive && !isMuted && !isReleased) {
                runCatching {
                    applyVolumes()
                    musicTrack?.play()
                }
            }
        }
    }

    private fun createLoopingTrack(pcm: ShortArray, initialVolume: Float): AudioTrack? {
        return runCatching {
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
                track.setVolume(initialVolume)
                track
            } else {
                track.release()
                null
            }
        }.getOrNull()
    }

    /**
     * 1) Pneumatic suction WHOOSH + hollow pop as ball lifts out of the crystal drum into the riser tube.
     */
    fun playBallLaunch() {
        if (isReleased || !isActive || isMuted) return
        val pcm = launchPcm ?: return
        scope.launch { playOneShotPcm(pcm, 270L) }
    }

    /**
     * 2) Crisp acrylic tube drop bounce + bright ascending reveal chime as ball enters the S-tube curve.
     */
    fun playBallReveal(ballOrder: Int) {
        if (isReleased || !isActive || isMuted) return
        val scale = revealPcmScale ?: return
        val pcm = scale[((ballOrder - 1).coerceAtLeast(0)) % scale.size]
        scope.launch { playOneShotPcm(pcm, 310L) }
    }

    /**
     * 3) Realistic acrylic ball-on-ball clack as ball lands/settles into the bottom rail stack.
     */
    fun playBallClack() {
        if (isReleased || !isActive || isMuted) return
        val pcm = clackPcm ?: return
        scope.launch { playOneShotPcm(pcm, 190L) }
    }

    fun playWinFanfare() {
        if (isReleased || !isActive || isMuted) return
        val pcm = winPcm ?: return
        scope.launch { playOneShotPcm(pcm, 820L) }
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
                track.setVolume(1.0f)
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
        isDrawingActive = false
        initJob?.cancel()
        duckFallbackJob?.cancel()
        runCatching {
            tts?.stop()
            tts?.shutdown()
        }
        tts = null
        runCatching {
            musicTrack?.stop()
            musicTrack?.release()
        }
        musicTrack = null
        runCatching {
            drumTrack?.stop()
            drumTrack?.release()
        }
        drumTrack = null
        scope.cancel()
    }

    private fun synthesizeBallLaunchPcm(): ShortArray {
        val durationSamples = (SAMPLE_RATE * 0.25).toInt()
        val pcm = ShortArray(durationSamples)
        val rng = Random(1337)
        var lp = 0.0
        for (i in 0 until durationSamples) {
            val t = i.toDouble() / SAMPLE_RATE
            val norm = t / 0.25
            val white = rng.nextDouble() * 2.0 - 1.0
            val alpha = (0.08 + 0.36 * norm).coerceIn(0.05, 0.46)
            lp += alpha * (white - lp)
            val airEnv = (t / 0.024).coerceAtMost(1.0) * exp(-t * 10.5)
            val whoosh = lp * airEnv * 0.65

            val popFreq = 155.0 + 275.0 * (t / 0.095).coerceAtMost(1.0)
            val popEnv = (t / 0.01).coerceAtMost(1.0) * exp(-t * 25.0)
            val pop = sin(2.0 * PI * popFreq * t) * popEnv * 0.72

            val sample = tanh((whoosh + pop) * 1.25) * 0.96
            pcm[i] = (sample * Short.MAX_VALUE).toInt().toShort()
        }
        return pcm
    }

    private fun synthesizeBallRevealPcm(ballOrder: Int): ShortArray {
        val scale = doubleArrayOf(523.25, 587.33, 659.25, 783.99, 880.0, 1046.5)
        val dingFreq = scale[((ballOrder - 1).coerceAtLeast(0)) % scale.size]
        val durationSamples = (SAMPLE_RATE * 0.29).toInt()
        val pcm = ShortArray(durationSamples)
        for (i in 0 until durationSamples) {
            val t = i.toDouble() / SAMPLE_RATE
            val click1 = acrylicClickSample(t, 1180.0) * 0.56
            val click2 = acrylicClickSample(t - 0.065, 1460.0) * 0.36

            val dingT = (t - 0.02).coerceAtLeast(0.0)
            val ding = if (t >= 0.02) {
                val env = exp(-dingT * 10.8) * (1.0 - exp(-dingT * 190.0))
                (sin(2.0 * PI * dingFreq * dingT) + 0.30 * sin(4.0 * PI * dingFreq * dingT)) * env * 0.48
            } else 0.0

            val sample = tanh((click1 + click2 + ding) * 1.22) * 0.96
            pcm[i] = (sample * Short.MAX_VALUE).toInt().toShort()
        }
        return pcm
    }

    private fun synthesizeBallClackPcm(): ShortArray {
        val durationSamples = (SAMPLE_RATE * 0.17).toInt()
        val pcm = ShortArray(durationSamples)
        for (i in 0 until durationSamples) {
            val t = i.toDouble() / SAMPLE_RATE
            val c1 = acrylicClickSample(t, 960.0) * 0.78
            val c2 = acrylicClickSample(t - 0.046, 1280.0) * 0.46
            val c3 = acrylicClickSample(t - 0.088, 1520.0) * 0.24
            val sample = tanh((c1 + c2 + c3) * 1.28) * 0.96
            pcm[i] = (sample * Short.MAX_VALUE).toInt().toShort()
        }
        return pcm
    }

    private fun synthesizeWinFanfarePcm(): ShortArray {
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
                    val env = exp(-dt * 6.2) * (1.0 - exp(-dt * 150.0))
                    mix += (sin(2.0 * PI * notes[idx] * dt) + 0.24 * sin(4.0 * PI * notes[idx] * dt)) * env * 0.36
                }
            }
            pcm[i] = (tanh(mix * 1.2) * 0.96 * Short.MAX_VALUE).toInt().toShort()
        }
        return pcm
    }

    private fun acrylicClickSample(dt: Double, freq: Double): Double {
        if (dt < 0.0 || dt > 0.065) return 0.0
        val env = (dt / 0.002).coerceAtMost(1.0) * exp(-dt * 72.0)
        val pitchDrop = freq * (1.0 - (dt / 0.05).coerceAtMost(0.45))
        return (sin(2.0 * PI * pitchDrop * dt) + 0.45 * sin(2.0 * PI * (freq * 0.42) * dt)) * env
    }

    /**
     * Seamless 2.8s crystal globe air-blower hum + swirling air rush + randomized tumbling acrylic ball ticks.
     */
    private fun synthesizeCrystalDrumLoopPcm(): ShortArray {
        val durationSec = 2.8
        val totalSamples = (SAMPLE_RATE * durationSec).toInt()
        val pcm = ShortArray(totalSamples)
        val rng = Random(8080)

        // Pre-plan tumbling ball click events inside the crystal globe loop
        val clickTimes = mutableListOf<Triple<Double, Double, Double>>() // time, freq, amp
        var ct = 0.04
        while (ct < durationSec - 0.08) {
            clickTimes.add(
                Triple(
                    ct,
                    980.0 + rng.nextDouble() * 680.0,
                    0.18 + rng.nextDouble() * 0.22
                )
            )
            ct += 0.065 + rng.nextDouble() * 0.115
        }

        var b0 = 0.0
        var b1 = 0.0
        var b2 = 0.0
        var rushLp = 0.0
        var startIdx = 0

        for (i in 0 until totalSamples) {
            val t = i.toDouble() / SAMPLE_RATE
            val white = rng.nextDouble() * 2.0 - 1.0
            b0 = 0.996 * b0 + white * 0.032
            b1 = 0.980 * b1 + white * 0.038
            b2 = 0.935 * b2 + white * 0.056
            val pink = b0 + b1 + b2 + white * 0.10

            // Breathing air current inside spinning glass globe
            val lfo = 0.65 + 0.35 * sin(2.0 * PI * (1.0 / durationSec) * 3.0 * t)
            rushLp += (0.09 + 0.06 * lfo) * (pink - rushLp)
            val blower = rushLp * 0.58 * lfo + b0 * 0.42

            // Tumbling acrylic ball knocks against the glass drum
            while (startIdx < clickTimes.size && t - clickTimes[startIdx].first > 0.065) {
                startIdx++
            }
            var tumble = 0.0
            var k = startIdx
            while (k < clickTimes.size && clickTimes[k].first <= t) {
                val (evT, evFreq, evAmp) = clickTimes[k]
                tumble += acrylicClickSample(t - evT, evFreq) * evAmp
                k++
            }

            val edgeFade = when {
                t < 0.06 -> t / 0.06
                t > durationSec - 0.06 -> (durationSec - t) / 0.06
                else -> 1.0
            }.coerceIn(0.0, 1.0)

            val combined = tanh((blower + tumble) * 1.35) * 0.92 * edgeFade
            pcm[i] = (combined * Short.MAX_VALUE).toInt().toShort()
        }
        return pcm
    }

    private fun synthesizeUpbeatLoungeLoopPcm(): ShortArray {
        // 8-bar upbeat 108 BPM modern game-show lounge groove (exact seamless loop)
        val eighthSec = 60.0 / 108.0 / 2.0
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

            // 0. Lush Warm Lounge Pad
            val padEnv = (barT / 0.14).coerceAtMost(1.0) * (1.0 - ((barT - (barSec - 0.14)) / 0.14).coerceIn(0.0, 1.0))
            var padMix = 0.0
            for (ci in 0..2) {
                padMix += sin(PI * bar.chord[ci] * barT)
            }
            padMix *= padEnv * 0.042

            // 1. Bright Electric-Piano Rhodes chords
            val chordLocalT = if (eighthIdx < 3) barT else barT - 3.0 * eighthSec
            val chordAttack = (chordLocalT / 0.018).coerceAtMost(1.0)
            val chordDecay = if (eighthIdx < 3) exp(-chordLocalT * 1.55) else exp(-chordLocalT * 1.2)
            val chordLvl = if (eighthIdx < 3) 0.105 else 0.082
            var epMix = 0.0
            for (f in bar.chord) {
                epMix += sin(2.0 * PI * f * barT) + 0.25 * sin(4.0 * PI * f * barT)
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
                val bEnv = (bLocal / 0.010).coerceAtMost(1.0) * exp(-bLocal * 4.0)
                (sin(2.0 * PI * bassFreq * bLocal) + 0.28 * sin(4.0 * PI * bassFreq * bLocal)) * bEnv * 0.31
            } else 0.0

            // 3. Sparkling celesta/bell melody hook
            val melFreq = bar.melody[eighthIdx]
            val melMix = if (melFreq > 0.0) {
                val mEnv = (eighthT / 0.007).coerceAtMost(1.0) * exp(-eighthT * 6.4)
                (sin(2.0 * PI * melFreq * eighthT) + 0.26 * sin(4.0 * PI * melFreq * eighthT)) * mEnv * 0.25
            } else 0.0

            // 4. Punchy kick on beats 1 & 3
            val kickMix = if (eighthIdx == 0 || eighthIdx == 4) {
                val kFreq = 50.0 + 82.0 * exp(-eighthT * 28.0)
                val kEnv = exp(-eighthT * 17.0)
                sin(2.0 * PI * kFreq * eighthT) * kEnv * 0.34
            } else 0.0

            // 5. Snappy rimshot on 2 & 4 + crisp shaker groove
            val rimMix = if (eighthIdx == 2 || eighthIdx == 6) {
                val rEnv = exp(-eighthT * 68.0)
                (rng.nextDouble() * 2.0 - 1.0) * rEnv * 0.075 + sin(2.0 * PI * 1920.0 * eighthT) * rEnv * 0.04
            } else 0.0
            val shakerEnv = exp(-eighthT * 52.0)
            val shakerLvl = if (eighthIdx % 2 == 0) 0.042 else 0.022
            val shakerMix = (rng.nextDouble() * 2.0 - 1.0) * shakerEnv * shakerLvl

            val edgeFade = when {
                t < 0.035 -> t / 0.035
                t > totalDuration - 0.035 -> (totalDuration - t) / 0.035
                else -> 1.0
            }.coerceIn(0.0, 1.0)

            val combined = tanh((padMix + epMix + bassMix + melMix + kickMix + rimMix + shakerMix) * 1.55) * 0.94 * edgeFade
            pcm[i] = (combined * Short.MAX_VALUE).toInt().toShort()
        }
        return pcm
    }

    companion object {
        private const val SAMPLE_RATE = 22050
        private const val BASE_MUSIC_VOLUME = 1.0f
        private const val DUCK_MUSIC_VOLUME = 0.36f
        private const val BASE_DRUM_VOLUME = 0.88f
        private const val DUCK_DRUM_VOLUME = 0.30f
    }
}
