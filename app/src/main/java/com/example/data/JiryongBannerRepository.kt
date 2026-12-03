package com.example.data

import android.content.Context
import android.net.Uri
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/**
 * Persistent local storage for the Rat-Dragon (쥐룡기어) hero banner WEBP/image.
 * Saves the exact raw file bytes into app-private filesDir so animated WEBP files
 * play natively via ImageDecoder (API 28+) and persist offline across restarts (0KB network).
 */
class JiryongBannerRepository(context: Context) {

    private val appContext = context.applicationContext
    private val bannerFile = File(appContext.filesDir, "jiryong_gear_banner_custom.webp")

    fun getSavedCustomBannerFile(): File? {
        return if (bannerFile.exists() && bannerFile.length() > 64L) bannerFile else null
    }

    suspend fun saveCustomBannerFromUri(uri: Uri): Result<File> = withContext(Dispatchers.IO) {
        runCatching {
            val input = appContext.contentResolver.openInputStream(uri)
                ?: throw IllegalStateException("선택한 이미지 파일을 열 수 없습니다.")
            val tmpFile = File(appContext.filesDir, "jiryong_gear_banner_custom.tmp")
            input.use { stream ->
                tmpFile.outputStream().use { out ->
                    stream.copyTo(out)
                }
            }
            if (!tmpFile.exists() || tmpFile.length() < 64L) {
                tmpFile.delete()
                throw IllegalStateException("유효하지 않은 이미지 파일입니다.")
            }
            if (bannerFile.exists()) {
                bannerFile.delete()
            }
            if (!tmpFile.renameTo(bannerFile)) {
                tmpFile.copyTo(bannerFile, overwrite = true)
                tmpFile.delete()
            }
            bannerFile
        }
    }

    fun clearCustomBanner(): Boolean {
        return if (bannerFile.exists()) bannerFile.delete() else false
    }
}
