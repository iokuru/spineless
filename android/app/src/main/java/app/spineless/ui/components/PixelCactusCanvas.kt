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
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import app.spineless.ui.theme.Gold
import app.spineless.ui.theme.Ink
import kotlinx.coroutines.delay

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
        else -> -1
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

    var frame by remember { mutableIntStateOf(0) }
    LaunchedEffect(mood) {
        while (true) {
            delay(if (mood == "cooked") 180L else 260L)
            frame = (frame + 1) % 4
        }
    }

    val moodRow = moodRowIndex(mood)
    val bgRow = bgRowIndex(timeOfDay)
    val cosCol = cosmeticColIndex(equippedCosmetic)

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
