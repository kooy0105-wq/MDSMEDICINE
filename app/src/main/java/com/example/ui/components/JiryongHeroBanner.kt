package com.example.ui.components

import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.drawable.AnimatedImageDrawable
import android.os.Build
import android.widget.ImageView
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.example.R
import com.example.ui.theme.PastelThemeMds
import java.io.File

/**
 * Full-bleed Rat-Dragon (쥐룡기어) Hero Banner modeled after MDMEDICINE V1.09.
 *
 * Guaranteed multi-layer rendering pipeline (0% blank grey box):
 * 1. User-persisted custom WEBP/PNG/JPG file in app-private storage (plays animated WEBP natively on API 28+).
 * 2. Compile-time bundled Rat-Dragon + Gears artwork (R.drawable.mds_rat_dragon_banner).
 * 3. Steampunk brass/steel gears Canvas backing layer underneath.
 */
@Composable
fun JiryongHeroBanner(
    customBannerPath: String?,
    bannerRevision: Long,
    activeBlockCount: Int,
    edgeConnected: Boolean,
    cacheCount: Int,
    isPlaying: Boolean,
    activeLabel: String?,
    onPickCustomWebp: () -> Unit,
    onResetDefaultBanner: () -> Unit,
    modifier: Modifier = Modifier
) {
    val customFile = remember(customBannerPath, bannerRevision) {
        customBannerPath?.let { File(it) }?.takeIf { it.exists() && it.length() > 64L }
    }

    Surface(
        color = Color(0xFF12151E),
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(1.2.dp, Color(0x73DFD3FF)),
        shadowElevation = 6.dp,
        modifier = modifier
            .fillMaxWidth()
            .testTag("jiryong_hero_banner")
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            // Full-bleed 16:9-proportioned Hero Artwork Canvas
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(194.dp)
                    .background(Color(0xFF12151E))
            ) {
                // Emergency steampunk gears layer (ensures 0% blank grey surface even during frame 0)
                SteampunkGearCanvasBacking(modifier = Modifier.fillMaxSize())

                // Layer 1 (Custom persistent WEBP with native animation support) or Layer 2 (Bundled Rat-Dragon drawable)
                if (customFile != null) {
                    NativeWebpBannerView(
                        file = customFile,
                        revision = bannerRevision,
                        modifier = Modifier.fillMaxSize()
                    )
                } else {
                    Image(
                        painter = painterResource(id = R.drawable.mds_rat_dragon_banner),
                        contentDescription = "쥐룡기어 스팀펑크 타이틀 배너",
                        contentScale = ContentScale.Crop,
                        alignment = Alignment.Center,
                        modifier = Modifier.fillMaxSize()
                    )
                }

                // Thin top/bottom-only vertical gradient scrim so central Rat-Dragon artwork stays 100% crisp
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                0.00f to Color(0x850C0F18),
                                0.36f to Color(0x140C0F18),
                                0.64f to Color(0x380C0F18),
                                1.00f to Color(0xE00C0F18)
                            )
                        )
                )

                // Top Overlay Row: Left WEBP Picker Pill + Right Glass Status Badge
                Row(
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .fillMaxWidth()
                        .padding(horizontal = 10.dp, vertical = 9.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(
                            color = Color(0xCC12151E),
                            shape = CircleShape,
                            border = BorderStroke(1.dp, Color(0x99FCD34D)),
                            modifier = Modifier
                                .clip(CircleShape)
                                .clickable(onClick = onPickCustomWebp)
                                .testTag("hero_replace_webp_button")
                        ) {
                            Text(
                                text = "🖼️ WEBP 교체",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.Bold
                                ),
                                color = Color(0xFFFDE68A),
                                maxLines = 1,
                                softWrap = false,
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                            )
                        }

                        if (customFile != null) {
                            Surface(
                                color = Color(0xCC12151E),
                                shape = CircleShape,
                                border = BorderStroke(1.dp, Color(0x80CBD5E1)),
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .clickable(onClick = onResetDefaultBanner)
                                    .testTag("hero_reset_webp_button")
                            ) {
                                Text(
                                    text = "기본",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold
                                    ),
                                    color = Color(0xFFE2E8F0),
                                    maxLines = 1,
                                    softWrap = false,
                                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }

                    Surface(
                        color = Color(0xC712151E),
                        shape = CircleShape,
                        border = BorderStroke(1.dp, Color(0x736EE7B7)),
                        modifier = Modifier.padding(start = 6.dp)
                    ) {
                        Text(
                            text = "● V1.01 · 9블록 Edge TTS · P2G 정밀합성",
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold
                            ),
                            color = Color(0xFFA7F3D0),
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                        )
                    }
                }

                // Bottom Overlay: Gold/Cream Title + 9-Language Subtitle + Optional Live Playing Pill
                Column(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "쥐룡기어 · MDSMEDICINE V1.01",
                            style = MaterialTheme.typography.titleLarge.copy(
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Black,
                                shadow = Shadow(
                                    color = Color(0xF2000000),
                                    offset = Offset(0f, 3f),
                                    blurRadius = 8f
                                )
                            ),
                            color = Color(0xFFFFF3D1),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f, fill = false)
                        )

                        if (isPlaying && activeLabel != null) {
                            Surface(
                                color = PastelThemeMds.EdgeActivePastel,
                                shape = RoundedCornerShape(6.dp)
                            ) {
                                Text(
                                    text = "▶ $activeLabel",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.ExtraBold
                                    ),
                                    color = PastelThemeMds.PastelDarkInk,
                                    maxLines = 1,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                        }
                    }

                    Text(
                        text = "FI · PL · 구랄(sk-SK) · RU · SPb · DE · AR · US · UK",
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Medium,
                            shadow = Shadow(
                                color = Color(0xF2000000),
                                offset = Offset(0f, 2f),
                                blurRadius = 6f
                            )
                        ),
                        color = Color(0xFFE2E8F0),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            // Bottom-Attached Status Strip (MDMEDICINE V1.09 heritage bar)
            HorizontalDivider(thickness = 1.dp, color = Color(0x1FFFFFFF))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color(0xFF161A26))
                    .padding(horizontal = 10.dp, vertical = 7.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    Surface(
                        color = PastelThemeMds.BadgeVersionPastel,
                        shape = RoundedCornerShape(6.dp)
                    ) {
                        Text(
                            text = "V1.01",
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.ExtraBold
                            ),
                            color = PastelThemeMds.PastelDarkInk,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                    Surface(
                        color = PastelThemeMds.EdgeActivePastel,
                        shape = RoundedCornerShape(6.dp)
                    ) {
                        Text(
                            text = "${activeBlockCount}블록 활성",
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = PastelThemeMds.PastelDarkInk,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                    Text(
                        text = "Edge TTS · P2G · 캐시 ${cacheCount}건",
                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.5.sp),
                        color = Color(0xFFCBD5E1),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Surface(
                    color = if (edgeConnected) Color(0xFFA8E6CF) else PastelThemeMds.EdgeOfflinePastel,
                    shape = CircleShape
                ) {
                    Text(
                        text = if (edgeConnected) "Worker Direct" else "Fallback",
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontSize = 10.sp,
                            fontWeight = FontWeight.ExtraBold
                        ),
                        color = PastelThemeMds.PastelDarkInk,
                        maxLines = 1,
                        softWrap = false,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.5.dp)
                    )
                }
            }
        }
    }
}

/**
 * Renders a user-selected WEBP/PNG/JPG file natively.
 * On Android 9+ (API 28+), ImageDecoder decodes animated WebP into AnimatedImageDrawable and loops it smoothly.
 */
@Composable
fun NativeWebpBannerView(
    file: File,
    revision: Long,
    modifier: Modifier = Modifier
) {
    AndroidView(
        factory = { ctx ->
            ImageView(ctx).apply {
                scaleType = ImageView.ScaleType.CENTER_CROP
                contentDescription = "사용자 지정 쥐룡기어 WEBP 배너"
            }
        },
        update = { imageView ->
            val tagKey = "${file.absolutePath}:$revision"
            if (imageView.tag == tagKey) return@AndroidView
            imageView.tag = tagKey
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    val source = ImageDecoder.createSource(file)
                    val drawable = ImageDecoder.decodeDrawable(source)
                    imageView.setImageDrawable(drawable)
                    if (drawable is AnimatedImageDrawable) {
                        drawable.repeatCount = AnimatedImageDrawable.REPEAT_INFINITE
                        drawable.start()
                    }
                } else {
                    val bmp = BitmapFactory.decodeFile(file.absolutePath)
                    if (bmp != null) {
                        imageView.setImageBitmap(bmp)
                    } else {
                        imageView.setImageResource(R.drawable.mds_rat_dragon_banner)
                    }
                }
            } catch (_: Exception) {
                imageView.setImageResource(R.drawable.mds_rat_dragon_banner)
            }
        },
        modifier = modifier
    )
}

@Composable
private fun SteampunkGearCanvasBacking(modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        drawRect(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xFF2C2420), Color(0xFF171922), Color(0xFF0B0D13)),
                center = Offset(size.width * 0.45f, size.height * 0.45f),
                radius = size.maxDimension * 0.75f
            )
        )
        val steelStroke = Stroke(
            width = 14f,
            pathEffect = PathEffect.dashPathEffect(floatArrayOf(18f, 12f), 0f)
        )
        val brassStroke = Stroke(
            width = 10f,
            pathEffect = PathEffect.dashPathEffect(floatArrayOf(14f, 10f), 0f)
        )
        drawCircle(
            color = Color(0x6694A3B8),
            radius = size.height * 0.46f,
            center = Offset(size.width * 0.22f, size.height * 0.48f),
            style = steelStroke
        )
        drawCircle(
            color = Color(0x73D99B5E),
            radius = size.height * 0.30f,
            center = Offset(size.width * 0.22f, size.height * 0.48f),
            style = brassStroke
        )
        drawCircle(
            color = Color(0x6694A3B8),
            radius = size.height * 0.52f,
            center = Offset(size.width * 0.56f, size.height * 0.44f),
            style = steelStroke
        )
        drawCircle(
            color = Color(0x73D99B5E),
            radius = size.height * 0.34f,
            center = Offset(size.width * 0.56f, size.height * 0.44f),
            style = brassStroke
        )
        drawCircle(
            color = Color(0x73D99B5E),
            radius = size.height * 0.38f,
            center = Offset(size.width * 0.84f, size.height * 0.65f),
            style = brassStroke
        )
    }
}
