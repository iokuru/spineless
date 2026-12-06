package app.spineless.ui.components

import android.content.Context
import android.graphics.BitmapFactory
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import app.spineless.ui.theme.Cream
import app.spineless.ui.theme.Gold
import app.spineless.ui.theme.Ink
import app.spineless.ui.theme.PhoneGlow
import app.spineless.ui.theme.WarningPink
import kotlinx.coroutines.delay
import java.util.Calendar

private fun DrawScope.drawSeasonalWeather(
    seasonRow: Int,
    tick: Int,
) {
    if (seasonRow != 0 && seasonRow != 1 && seasonRow != 3) return
    val flakeColor =
        when (seasonRow) {
            0 -> Cream
            3 -> PhoneGlow
            else -> WarningPink
        }
    val flakeH = if (seasonRow == 3) 14f else 6f
    val flakeW = if (seasonRow == 3) 3f else 6f
    for (i in 0 until 12) {
        val fx = ((i * 53 + 17) % 100) / 100f * size.width
        val fy = (((tick * 12 + i * 29) % 100) / 100f) * size.height
        drawRect(
            color = flakeColor,
            topLeft = Offset(fx, fy),
            size = Size(flakeW, flakeH),
        )
    }
}

private fun loadAssetBitmap(
    context: Context,
    assetPath: String,
): ImageBitmap? =
    runCatching {
        context.assets.open(assetPath).use {
            BitmapFactory.decodeStream(it)?.asImageBitmap()
        }
    }.getOrNull()

private fun moodRowIndex(mood: String): Int =
    when (mood) {
        "mid" -> 1
        "cooked" -> 2
        "terminally_online" -> 3
        else -> 0
    }

private fun bgRowIndex(timeOfDay: String): Int =
    when (timeOfDay) {
        "morning" -> 0
        "dusk" -> 2
        "night" -> 3
        else -> 1
    }

private fun cosmeticColIndex(cosmetic: String?): Int =
    when (cosmetic) {
        "cowboy_hat" -> 0
        "earbuds" -> 1
        "flower_crown" -> 2
        "tumbler_pot" -> 3
        "santa_hat" -> 4
        "rain_umbrella" -> 5
        "sun_hat" -> 6
        "knit_beanie" -> 7
        "party_crown" -> 8
        else -> -1
    }

private fun currentSeasonRow(): Int {
    val month = Calendar.getInstance().get(Calendar.MONTH) + 1
    return when {
        month == 12 || month == 1 -> 0
        month in 2..4 -> 1
        month in 5..6 -> 2
        month in 7..9 -> 3
        else -> 4
    }
}

@Composable
fun PixelCactusCanvas(
    mood: String,
    equippedCosmetic: String?,
    timeOfDay: String = "day",
    owlVisible: Boolean = false,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val cactusBitmap = remember { loadAssetBitmap(context, "sprites/cactus.png") }
    val accBitmap = remember { loadAssetBitmap(context, "sprites/accessories.png") }
    val bgBitmap = remember { loadAssetBitmap(context, "sprites/backgrounds.png") }
    val seasonBitmap = remember { loadAssetBitmap(context, "sprites/seasons.png") }

    var tick by remember { mutableIntStateOf(0) }
    LaunchedEffect(mood) {
        while (true) {
            delay(if (mood == "cooked") 180L else 260L)
            tick = (tick + 1) % 32
        }
    }

    val frame = tick % 4
    val moodRow = moodRowIndex(mood)
    val bgRow = bgRowIndex(timeOfDay)
    val cosCol = cosmeticColIndex(equippedCosmetic)
    val seasonRow = remember { currentSeasonRow() }

    Canvas(
        modifier =
            modifier
                .size(width = 320.dp, height = 192.dp)
                .border(2.dp, Ink),
    ) {
        val w = size.width.toInt()
        val h = size.height.toInt()

        bgBitmap?.let { bg ->
            drawImage(
                image = bg,
                srcOffset = IntOffset(0, bgRow * 96),
                srcSize = IntSize(160, 96),
                dstOffset = IntOffset.Zero,
                dstSize = IntSize(w, h),
                filterQuality = FilterQuality.None,
            )
        }

        seasonBitmap?.let { sSheet ->
            drawImage(
                image = sSheet,
                srcOffset = IntOffset(0, seasonRow * 96),
                srcSize = IntSize(160, 96),
                dstOffset = IntOffset.Zero,
                dstSize = IntSize(w, h),
                filterQuality = FilterQuality.None,
            )
        }

        drawSeasonalWeather(seasonRow = seasonRow, tick = tick)

        val cactusSize = (h * 0.72f).toInt()
        val dstX = (w - cactusSize) / 2
        val dstY = h - cactusSize - 8

        cactusBitmap?.let { sheet ->
            drawImage(
                image = sheet,
                srcOffset = IntOffset(frame * 32, moodRow * 32),
                srcSize = IntSize(32, 32),
                dstOffset = IntOffset(dstX, dstY),
                dstSize = IntSize(cactusSize, cactusSize),
                filterQuality = FilterQuality.None,
            )
        }

        if (cosCol >= 0) {
            accBitmap?.let { acc ->
                drawImage(
                    image = acc,
                    srcOffset = IntOffset(cosCol * 32, 0),
                    srcSize = IntSize(32, 32),
                    dstOffset = IntOffset(dstX, dstY),
                    dstSize = IntSize(cactusSize, cactusSize),
                    filterQuality = FilterQuality.None,
                )
            }
        }

        if (owlVisible) {
            drawCircle(
                color = Gold,
                radius = 6f,
                center = center.copy(x = w * 0.18f, y = h * 0.24f),
            )
        }
    }
}
