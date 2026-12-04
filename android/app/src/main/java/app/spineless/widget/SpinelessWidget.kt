package app.spineless.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import app.spineless.MainActivity
import app.spineless.data.local.AuthPreferences
import kotlinx.coroutines.flow.first

class SpinelessWidget : GlanceAppWidget() {
    override suspend fun provideGlance(
        context: Context,
        id: GlanceId,
    ) {
        val snap = AuthPreferences(context).snapshotFlow.first()
        provideContent {
            WidgetBody(
                moodLabel = snap.moodLabel,
                doomMinutes = snap.doomMinutesToday,
                budgetMinutes = snap.dailyBudgetMinutes,
                auraBalance = snap.auraBalance,
                tagline = snap.tagline,
            )
        }
    }
}

@Composable
private fun WidgetBody(
    moodLabel: String,
    doomMinutes: Int,
    budgetMinutes: Int,
    auraBalance: Int,
    tagline: String,
) {
    Column(
        modifier =
            GlanceModifier
                .fillMaxSize()
                .background(Color(0xFFF2D7A0))
                .padding(10.dp)
                .clickable(actionStartActivity<MainActivity>()),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            modifier = GlanceModifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "SPINELESS",
                style =
                    TextStyle(
                        color = ColorProvider(Color(0xFF1F4D2B)),
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                    ),
            )
            Spacer(modifier = GlanceModifier.defaultWeight())
            Text(
                text = moodLabel.uppercase(),
                style =
                    TextStyle(
                        color = ColorProvider(Color(0xFFC8603A)),
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                    ),
            )
        }
        Spacer(modifier = GlanceModifier.height(4.dp))
        Text(
            text = "${doomMinutes}m / ${budgetMinutes}m | Aura $auraBalance",
            style =
                TextStyle(
                    color = ColorProvider(Color(0xFF161616)),
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp,
                ),
        )
        Spacer(modifier = GlanceModifier.height(4.dp))
        Text(
            text = tagline,
            style =
                TextStyle(
                    color = ColorProvider(Color(0xFF2B2D5E)),
                    fontSize = 11.sp,
                ),
            maxLines = 2,
        )
    }
}

class SpinelessWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = SpinelessWidget()
}
