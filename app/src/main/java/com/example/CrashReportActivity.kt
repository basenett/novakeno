package com.example

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

/**
 * Isolated crash-reporting Activity running in process `:crash`.
 * Uses pure native Android Views so it can display errors even if Compose, fonts,
 * or Firebase fail to initialize.
 */
class CrashReportActivity : Activity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val report = intent?.getStringExtra(EXTRA_CRASH_REPORT)
            ?.takeIf { it.isNotBlank() }
            ?: prefs.getString(KEY_LAST_CRASH, null)
            ?: "Unknown startup error occurred."

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#0B0D12"))
            val padH = dp(18)
            val padTop = dp(48)
            val padBot = dp(28)
            setPadding(padH, padTop, padH, padBot)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        val badge = TextView(this).apply {
            text = "DIAGNOSTIC CRASH REPORT"
            setTextColor(Color.parseColor("#F5B942"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.DEFAULT_BOLD
            letterSpacing = 0.08f
        }
        root.addView(badge)

        val title = TextView(this).apply {
            text = "NovaKeno encountered an error"
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
            typeface = Typeface.DEFAULT_BOLD
            setPadding(0, dp(6), 0, dp(4))
        }
        root.addView(title)

        val subtitle = TextView(this).apply {
            text = "App: ${BuildConfig.APPLICATION_ID}  •  v${BuildConfig.VERSION_NAME}  •  Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})"
            setTextColor(Color.parseColor("#94A3B8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(0, 0, 0, dp(14))
        }
        root.addView(subtitle)

        val cardBg = GradientDrawable().apply {
            setColor(Color.parseColor("#131824"))
            cornerRadius = dp(18).toFloat()
            setStroke(dp(1), Color.parseColor("#33FFFFFF"))
        }

        val scrollView = ScrollView(this).apply {
            background = cardBg
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            val p = dp(14)
            setPadding(p, p, p, p)
        }

        val stackView = TextView(this).apply {
            text = report
            setTextColor(Color.parseColor("#E2E8F0"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.MONOSPACE
            setTextIsSelectable(true)
            setLineSpacing(dp(2).toFloat(), 1.1f)
        }
        scrollView.addView(stackView)
        root.addView(scrollView)

        val buttonRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = dp(14)
            }
        }

        val copyBtn = Button(this).apply {
            text = "Copy Error"
            isAllCaps = false
            setTextColor(Color.parseColor("#1C1304"))
            typeface = Typeface.DEFAULT_BOLD
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#F5B942"))
                cornerRadius = dp(99).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(0, dp(50), 1f).apply {
                marginEnd = dp(8)
            }
            setOnClickListener {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                cm?.setPrimaryClip(ClipData.newPlainText("NovaKeno Crash", report))
                Toast.makeText(this@CrashReportActivity, "Error copied to clipboard", Toast.LENGTH_SHORT).show()
            }
        }
        buttonRow.addView(copyBtn)

        val restartBtn = Button(this).apply {
            text = "Restart App"
            isAllCaps = false
            setTextColor(Color.WHITE)
            typeface = Typeface.DEFAULT_BOLD
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#0A84FF"))
                cornerRadius = dp(99).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(0, dp(50), 1f).apply {
                marginStart = dp(8)
            }
            setOnClickListener {
                prefs.edit().remove(KEY_LAST_CRASH).commit()
                val launch = Intent(this@CrashReportActivity, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
                }
                startActivity(launch)
                finish()
            }
        }
        buttonRow.addView(restartBtn)

        root.addView(buttonRow)
        setContentView(root)
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).toInt()

    companion object {
        const val PREFS_NAME = "novakeno_crash_prefs"
        const val KEY_LAST_CRASH = "last_crash_report"
        const val EXTRA_CRASH_REPORT = "extra_crash_report"

        fun launch(context: Context, report: String) {
            runCatching {
                context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_LAST_CRASH, report)
                    .commit()
            }
            val intent = Intent(context, CrashReportActivity::class.java).apply {
                putExtra(EXTRA_CRASH_REPORT, report)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            }
            context.startActivity(intent)
        }
    }
}
