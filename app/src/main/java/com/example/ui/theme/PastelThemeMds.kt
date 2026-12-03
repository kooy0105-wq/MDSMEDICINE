package com.example.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp

/**
 * MDSMEDICINE 100% Differentiated Pastel Theme System (PastelThemeMds)
 * Inheriting WCAG AAA contrast rules:
 * - Dark mode: Canvas #12151E, Surface #1B202E, Card = Surface + Pastel 11%, Border = Pastel 56% / Active 95%
 * - Light mode: Canvas #FAF9F6, Card = Canvas + Pastel 24%
 * - Forced Dark Ink on all pastel fills: #1A1D24 (contrast >= 8.9:1, white text forbidden on pastel)
 * - 3-Row Visual Hierarchy Blending: Row 3 = 100%, Row 1 = White 18% blend, Row 2 = White 35% blend
 */
object PastelThemeMds {
    val DarkBackground = Color(0xFF12151E)
    val DarkSurface = Color(0xFF1B202E)
    val DarkSurfaceElevated = Color(0xFF23293B)
    val DarkOnSurface = Color(0xFFF1F3F9)
    val DarkOnSurfaceMuted = Color(0xFFA6B0C6)

    val LightBackground = Color(0xFFFAF9F6)
    val LightSurface = Color(0xFFFFFFFF)
    val LightSurfaceElevated = Color(0xFFF3F1EB)
    val LightOnSurface = Color(0xFF1A1D24)
    val LightOnSurfaceMuted = Color(0xFF555D70)

    // Forced Dark Ink on every pastel fill (WCAG AAA >= 8.9:1)
    val PastelDarkInk = Color(0xFF1A1D24)

    // Global Header Controls Pastels
    val BadgeVersionPastel = Color(0xFFDFD3FF)
    val EdgeActivePastel = Color(0xFFC7F2E3)
    val EdgeOfflinePastel = Color(0xFFFFCBC1)
    val GenderSwitchPastel = Color(0xFFD6E6F2)
    val SpeedGapPastel = Color(0xFFFFF0C2)
    val ThemeTogglePastel = Color(0xFFFAD2E1)

    // 3-Tier Grammar Cards
    val TierEnglishPivot = Color(0xFFD6ECFF)
    val TierKoreanCard = Color(0xFFFFE0EB)
    val TierChineseTtsBar = Color(0xFFFFD6CC)

    fun cardSurfaceFor(pastel: Color, isDark: Boolean): Color =
        if (isDark) lerp(DarkSurface, pastel, 0.11f) else lerp(LightBackground, pastel, 0.24f)

    fun cardBorderFor(pastel: Color, isActive: Boolean): Color =
        pastel.copy(alpha = if (isActive) 0.95f else 0.56f)

    // 3-Row Grammar Capsule Visual Hierarchy Blending
    fun row1PosFill(posPastel: Color): Color = lerp(posPastel, Color.White, 0.18f)
    fun row2GlossFill(posPastel: Color): Color = lerp(posPastel, Color.White, 0.35f)
    fun row3SurfaceFill(posPastel: Color): Color = posPastel
}

@Immutable
data class MdsPaletteTokens(
    val isDark: Boolean,
    val canvas: Color,
    val surface: Color,
    val surfaceElevated: Color,
    val onCanvas: Color,
    val onCanvasMuted: Color,
    val pastelInk: Color = PastelThemeMds.PastelDarkInk
) {
    fun blendedCard(pastel: Color): Color = PastelThemeMds.cardSurfaceFor(pastel, isDark)
    fun border(pastel: Color, active: Boolean = false): Color = PastelThemeMds.cardBorderFor(pastel, active)
}

val DarkMdsTokens = MdsPaletteTokens(
    isDark = true,
    canvas = PastelThemeMds.DarkBackground,
    surface = PastelThemeMds.DarkSurface,
    surfaceElevated = PastelThemeMds.DarkSurfaceElevated,
    onCanvas = PastelThemeMds.DarkOnSurface,
    onCanvasMuted = PastelThemeMds.DarkOnSurfaceMuted
)

val LightMdsTokens = MdsPaletteTokens(
    isDark = false,
    canvas = PastelThemeMds.LightBackground,
    surface = PastelThemeMds.LightSurface,
    surfaceElevated = PastelThemeMds.LightSurfaceElevated,
    onCanvas = PastelThemeMds.LightOnSurface,
    onCanvasMuted = PastelThemeMds.LightOnSurfaceMuted
)

val LocalMdsTokens = staticCompositionLocalOf { DarkMdsTokens }
