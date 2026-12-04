package app.spineless.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

private val SpinelessLightScheme =
    lightColorScheme(
        primary = CactusGreen,
        onPrimary = Cream,
        secondary = Terracotta,
        onSecondary = Cream,
        background = Sand,
        onBackground = Ink,
        surface = Cream,
        onSurface = Ink,
        error = WarningPink,
    )

private val PixelTypography =
    Typography(
        headlineSmall =
            TextStyle(
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Bold,
                fontSize = 20.sp,
            ),
        titleMedium =
            TextStyle(
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp,
            ),
        bodyLarge =
            TextStyle(
                fontFamily = FontFamily.Monospace,
                fontSize = 15.sp,
            ),
        labelMedium =
            TextStyle(
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Bold,
                fontSize = 12.sp,
            ),
    )

@Composable
fun SpinelessTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = SpinelessLightScheme,
        typography = PixelTypography,
        content = content,
    )
}
