package com.example.ui.components

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Color as AndroidColor
import android.graphics.ImageDecoder
import android.graphics.drawable.AnimatedImageDrawable
import android.os.Build
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.ImageView
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.R
import com.example.ui.theme.PastelThemeMds
import java.io.File

/**
 * Canonical 2D Rat-Dragon Clockwork Infinite-Loop Embed Specification:
 * - view=2d, breath=smoke, preset=hyper-mesh, duration=12, alloy=rose-platinum, speed=1, accel=0
 * - Aspect ratio: 1376:768, borderless, zero control UI.
 *
 * Rendered from the bundled zero-dependency local asset (`rat_dragon_loop.html`) derived directly
 * from the identical ClockworkScene 2D canvas engine so playback is instant, offline-safe, and
 * immune to private dev-server sign-in redirects.
 */
const val RAT_DRAGON_LOOP_EMBED_URL =
    "https://ais-dev-o65g7l5i22ywiwno2nj5l2-371822364544.asia-east1.run.app/?embed=1&view=2d&breath=smoke&preset=hyper-mesh&duration=12&alloy=rose-platinum&speed=1&accel=0"

private const val RAT_DRAGON_LOOP_ASSET_URL = "file:///android_asset/rat_dragon_loop.html"
private const val RAT_DRAGON_ASPECT_RATIO = 1376f / 768f

/**
 * Pure, borderless 1376:768 Rat-Dragon (쥐룡 원형 기어 무한루프) Title Banner.
 *
 * - Pure visual loop viewport ONLY: zero control buttons, zero overlays, zero borders on the video.
 * - Compact V1.00 title & status strip sits cleanly below the 1376:768 viewport.
 */
@Composable
fun JiryongHeroBanner(
    activeBlockCount: Int,
    edgeConnected: Boolean,
    cacheCount: Int,
    isPlaying: Boolean,
    activeLabel: String?,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(Color(0xFF090B0F))
            .testTag("jiryong_hero_banner")
    ) {
        // Pure borderless 1376:768 2D Smoke Infinite-Loop Viewport (ZERO controls, ZERO overlays, ZERO borders)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(RAT_DRAGON_ASPECT_RATIO)
                .background(Color(0xFF090B0F))
                .semantics { contentDescription = "쥐룡 원형 기어 무한루프" }
                .testTag("jiryong_loop_viewport")
        ) {
            // Instant 0ms first-frame backing matching exact 1376:768 composition while WebView boots
            Image(
                painter = painterResource(id = R.drawable.mds_rat_dragon_banner),
                contentDescription = null,
                contentScale = ContentScale.FillBounds,
                modifier = Modifier.fillMaxSize()
            )

            RatDragonLoopWebView(
                modifier = Modifier.fillMaxSize()
            )
        }

        // Unobstructed Title & Status Strip cleanly below the video viewport
        HorizontalDivider(thickness = 1.dp, color = Color(0x1AFFFFFF))
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF141824))
                .padding(horizontal = 14.dp, vertical = 9.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Text(
                        text = "쥐룡기어 · MDSMEDICINE V1.00",
                        style = MaterialTheme.typography.titleMedium.copy(
                            fontSize = 15.5.sp,
                            fontWeight = FontWeight.Black
                        ),
                        color = Color(0xFFFFF3D1),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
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

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    color = PastelThemeMds.BadgeVersionPastel,
                    shape = RoundedCornerShape(6.dp)
                ) {
                    Text(
                        text = "V1.00",
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontSize = 10.sp,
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
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold
                        ),
                        color = PastelThemeMds.PastelDarkInk,
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }
                Text(
                    text = "FI·PL·구랄·RU·SPb·DE·AR·US·UK · 캐시 ${cacheCount}건",
                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.5.sp),
                    color = Color(0xFFCBD5E1),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun RatDragonLoopWebView(
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var isPageReady by remember { mutableStateOf(false) }
    val webAlpha by animateFloatAsState(
        targetValue = if (isPageReady) 1f else 0f,
        animationSpec = tween(durationMillis = 220),
        label = "rat_dragon_loop_fade"
    )

    val webView = remember(context) {
        NonInteractiveLoopWebView(context).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(AndroidColor.parseColor("#090B0F"))
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            isClickable = false
            isLongClickable = false
            isFocusable = false
            isFocusableInTouchMode = false
            setLayerType(View.LAYER_TYPE_HARDWARE, null)

            settings.apply {
                javaScriptEnabled = true
                allowFileAccess = true
                allowContentAccess = false
                @Suppress("DEPRECATION")
                allowFileAccessFromFileURLs = false
                @Suppress("DEPRECATION")
                allowUniversalAccessFromFileURLs = false
                domStorageEnabled = false
                databaseEnabled = false
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                useWideViewPort = true
                loadWithOverviewMode = true
                cacheMode = WebSettings.LOAD_NO_CACHE
                mediaPlaybackRequiresUserGesture = false
            }

            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    // Block all external navigation; purely local infinite loop canvas
                    return true
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    if (url == RAT_DRAGON_LOOP_ASSET_URL) {
                        isPageReady = true
                    }
                }
            }

            loadUrl(RAT_DRAGON_LOOP_ASSET_URL)
        }
    }

    DisposableEffect(lifecycleOwner, webView) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_RESUME -> {
                    webView.onResume()
                    webView.resumeTimers()
                }
                Lifecycle.Event.ON_PAUSE -> {
                    webView.onPause()
                    webView.pauseTimers()
                }
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            webView.stopLoading()
            webView.loadUrl("about:blank")
            webView.onPause()
            webView.removeAllViews()
            webView.destroy()
        }
    }

    AndroidView(
        factory = { webView },
        modifier = modifier.alpha(webAlpha)
    )
}

/**
 * Pass-through WebView that never intercepts touch events so parent LazyColumn scrolling
 * remains completely fluid over the pure video viewport.
 */
private class NonInteractiveLoopWebView(context: Context) : WebView(context) {
    override fun onTouchEvent(event: MotionEvent?): Boolean = false
    override fun performClick(): Boolean = false
}

/**
 * Renders a user-selected WEBP/GIF/PNG/JPG file natively with zero re-encoding.
 * Preserved for GlobalHeaderBar emblem synchronization.
 */
@Composable
fun NativeWebpBannerView(
    file: File,
    revision: Long,
    animateWebp: Boolean = true,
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
            if (imageView.tag != tagKey) {
                imageView.tag = tagKey
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                        val source = ImageDecoder.createSource(file)
                        val drawable = ImageDecoder.decodeDrawable(source)
                        imageView.setImageDrawable(drawable)
                        if (drawable is AnimatedImageDrawable) {
                            drawable.repeatCount = AnimatedImageDrawable.REPEAT_INFINITE
                            if (animateWebp) drawable.start() else drawable.stop()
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
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val drawable = imageView.drawable
                if (drawable is AnimatedImageDrawable) {
                    if (animateWebp && !drawable.isRunning) drawable.start()
                    else if (!animateWebp && drawable.isRunning) drawable.stop()
                }
            }
        },
        modifier = modifier
    )
}
