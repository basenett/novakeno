package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

private val NovaDarkColorScheme = darkColorScheme(
    primary = AppleBlue,
    onPrimary = Color.White,
    primaryContainer = Color(0xFF0A2A52),
    onPrimaryContainer = AppleCyan,
    secondary = AppleEmerald,
    onSecondary = Color(0xFF04210D),
    secondaryContainer = Color(0xFF0E2F1A),
    onSecondaryContainer = AppleEmerald,
    tertiary = AppleGold,
    onTertiary = Color(0xFF231A00),
    tertiaryContainer = Color(0xFF2D2304),
    onTertiaryContainer = AppleGold,
    background = ObsidianBg,
    onBackground = TextPrimary,
    surface = MidnightSurface,
    onSurface = TextPrimary,
    surfaceVariant = ElevatedGlass,
    onSurfaceVariant = TextSecondary,
    outline = GlassBorder,
    outlineVariant = Color(0xFF1E2538),
    error = AppleCoral,
    onError = Color.White,
    errorContainer = Color(0xFF3A1212),
    onErrorContainer = Color(0xFFFFB4AB)
)

private val NovaLightColorScheme = lightColorScheme(
    primary = Color(0xFF007AFF),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFD6E9FF),
    onPrimaryContainer = Color(0xFF002B5C),
    secondary = Color(0xFF248A3D),
    onSecondary = Color.White,
    tertiary = Color(0xFFB28900),
    onTertiary = Color.White,
    background = FrostedLightBg,
    onBackground = LightTextPrimary,
    surface = FrostedLightSurface,
    onSurface = LightTextPrimary,
    surfaceVariant = FrostedLightElevated,
    onSurfaceVariant = LightTextSecondary,
    outline = Color(0xFFD0D7E3),
    error = Color(0xFFD70015),
    onError = Color.White
)

val NovaShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(24.dp),
    extraLarge = RoundedCornerShape(30.dp)
)

@Composable
fun NovaKenoTheme(
    darkTheme: Boolean = true,
    content: @Composable () -> Unit,
) {
    val colorScheme = if (darkTheme) NovaDarkColorScheme else NovaLightColorScheme

    MaterialTheme(
        colorScheme = colorScheme,
        typography = NovaKenoTypography,
        shapes = NovaShapes,
        content = content
    )
}
