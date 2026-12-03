package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.shape.RoundedCornerShape

private val MdsDarkColorScheme = darkColorScheme(
    primary = PastelThemeMds.BadgeVersionPastel,
    onPrimary = PastelThemeMds.PastelDarkInk,
    secondary = PastelThemeMds.EdgeActivePastel,
    onSecondary = PastelThemeMds.PastelDarkInk,
    tertiary = PastelThemeMds.ThemeTogglePastel,
    onTertiary = PastelThemeMds.PastelDarkInk,
    background = PastelThemeMds.DarkBackground,
    onBackground = PastelThemeMds.DarkOnSurface,
    surface = PastelThemeMds.DarkSurface,
    onSurface = PastelThemeMds.DarkOnSurface,
    surfaceVariant = PastelThemeMds.DarkSurfaceElevated,
    onSurfaceVariant = PastelThemeMds.DarkOnSurfaceMuted,
    outline = PastelThemeMds.DarkOnSurfaceMuted.copy(alpha = 0.35f)
)

private val MdsLightColorScheme = lightColorScheme(
    primary = PastelThemeMds.BadgeVersionPastel,
    onPrimary = PastelThemeMds.PastelDarkInk,
    secondary = PastelThemeMds.EdgeActivePastel,
    onSecondary = PastelThemeMds.PastelDarkInk,
    tertiary = PastelThemeMds.ThemeTogglePastel,
    onTertiary = PastelThemeMds.PastelDarkInk,
    background = PastelThemeMds.LightBackground,
    onBackground = PastelThemeMds.LightOnSurface,
    surface = PastelThemeMds.LightSurface,
    onSurface = PastelThemeMds.LightOnSurface,
    surfaceVariant = PastelThemeMds.LightSurfaceElevated,
    onSurfaceVariant = PastelThemeMds.LightOnSurfaceMuted,
    outline = PastelThemeMds.LightOnSurfaceMuted.copy(alpha = 0.35f)
)

private val MdsShapes = Shapes(
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp)
)

@Composable
fun MdsMedicineTheme(
    darkTheme: Boolean = true,
    content: @Composable () -> Unit
) {
    val tokens = if (darkTheme) DarkMdsTokens else LightMdsTokens
    val colorScheme = if (darkTheme) MdsDarkColorScheme else MdsLightColorScheme

    CompositionLocalProvider(LocalMdsTokens provides tokens) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = MdsTypography,
            shapes = MdsShapes,
            content = content
        )
    }
}
