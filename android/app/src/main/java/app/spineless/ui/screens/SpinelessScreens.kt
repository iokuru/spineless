package app.spineless.ui.screens

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import app.spineless.data.local.StoredSnapshot
import app.spineless.ui.components.PixelCactusCanvas
import app.spineless.ui.theme.CactusGreen
import app.spineless.ui.theme.Cream
import app.spineless.ui.theme.DarkGreen
import app.spineless.ui.theme.Dusk
import app.spineless.ui.theme.Gold
import app.spineless.ui.theme.Ink
import app.spineless.ui.theme.PhoneGlow
import app.spineless.ui.theme.Sand
import app.spineless.ui.theme.SandLight
import app.spineless.ui.theme.Terracotta
import app.spineless.ui.theme.WarningPink

data class SpinelessActions(
    val onDemoLogin: () -> Unit,
    val onClaimPairCode: (String) -> Unit,
    val onSyncNow: () -> Unit,
    val onQueueSampleSession: (Int) -> Unit,
    val onUpdateApiUrl: (String) -> Unit,
    val onLogout: () -> Unit,
)

data class PixelButtonPalette(
    val container: Color = CactusGreen,
    val content: Color = Cream,
)

@Composable
fun SpinelessMainContent(
    snapshot: StoredSnapshot,
    hasUsagePermission: Boolean,
    statusMessage: String?,
    actions: SpinelessActions,
) {
    val context = LocalContext.current
    var tab by remember { mutableIntStateOf(0) }
    var apiInput by remember(snapshot.apiBaseUrl) { mutableStateOf(snapshot.apiBaseUrl) }

    Column(
        modifier =
            Modifier
                .fillMaxSize()
                .background(Sand)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "SPINELESS",
                style = MaterialTheme.typography.headlineSmall,
                color = DarkGreen,
            )
            Text(
                text = "@${snapshot.handle}",
                style = MaterialTheme.typography.labelMedium,
                modifier =
                    Modifier
                        .background(Cream)
                        .border(2.dp, Ink)
                        .padding(horizontal = 8.dp, vertical = 4.dp),
            )
        }

        if (snapshot.accessToken.isEmpty()) {
            var pairCodeInput by remember { mutableStateOf("") }
            PixelCard {
                Text(
                    text = "Connect to track phone doomscrolls",
                    style = MaterialTheme.typography.titleMedium,
                )
                Spacer(modifier = Modifier.height(8.dp))
                PixelButton(
                    text = "Enter Demo Mode",
                    tag = "android_demo_login_btn",
                    onClick = actions.onDemoLogin,
                )
                Spacer(modifier = Modifier.height(10.dp))
                OutlinedTextField(
                    value = pairCodeInput,
                    onValueChange = { pairCodeInput = it.uppercase().take(6) },
                    label = { Text("Web Pairing Code") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(modifier = Modifier.height(6.dp))
                PixelButton(
                    text = "Link Same Account",
                    palette = PixelButtonPalette(container = Dusk, content = PhoneGlow),
                    onClick = { actions.onClaimPairCode(pairCodeInput) },
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            listOf("Home", "Sync", "Settings").forEachIndexed { idx, label ->
                val active = tab == idx
                PixelButton(
                    text = label,
                    modifier = Modifier.weight(1f),
                    palette =
                        PixelButtonPalette(
                            container = if (active) CactusGreen else Cream,
                            content = if (active) Cream else Ink,
                        ),
                    onClick = { tab = idx },
                )
            }
        }

        when (tab) {
            0 -> HomeTab(snapshot = snapshot, onQueueSampleSession = actions.onQueueSampleSession)
            1 ->
                SyncTab(
                    hasUsagePermission = hasUsagePermission,
                    onOpenUsageAccess = {
                        context.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
                    },
                    onSyncNow = actions.onSyncNow,
                )
            else ->
                SettingsTab(
                    apiInput = apiInput,
                    onApiInputChange = { apiInput = it },
                    onSaveApiUrl = { actions.onUpdateApiUrl(apiInput) },
                    onLogout = actions.onLogout,
                )
        }

        if (!statusMessage.isNullOrEmpty()) {
            PixelCard {
                Text(text = statusMessage, style = MaterialTheme.typography.bodyLarge)
            }
        }
    }
}

@Composable
private fun HomeTab(
    snapshot: StoredSnapshot,
    onQueueSampleSession: (Int) -> Unit,
) {
    PixelCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(
                text = snapshot.moodLabel.uppercase(),
                style = MaterialTheme.typography.labelMedium,
                modifier =
                    Modifier
                        .testTag("android_mood_badge")
                        .background(Gold)
                        .border(2.dp, Ink)
                        .padding(horizontal = 8.dp, vertical = 4.dp),
            )
            Text(
                text = "${snapshot.doomMinutesToday}m / ${snapshot.dailyBudgetMinutes}m",
                style = MaterialTheme.typography.labelMedium,
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            PixelCactusCanvas(
                mood = snapshot.mood,
                equippedCosmetic = "santa_hat",
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        Text(
            text = snapshot.tagline,
            style = MaterialTheme.typography.bodyLarge,
            modifier =
                Modifier
                    .fillMaxWidth()
                    .background(SandLight)
                    .border(2.dp, Ink)
                    .padding(10.dp),
        )

        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(text = "AURA: ${snapshot.auraBalance}", style = MaterialTheme.typography.labelMedium)
            Text(text = "SCROLL: ${snapshot.scrollMetersToday}M", style = MaterialTheme.typography.labelMedium)
            Text(text = "STREAK: ${snapshot.streakDays}D", style = MaterialTheme.typography.labelMedium)
        }

        Spacer(modifier = Modifier.height(10.dp))
        PixelButton(
            text = "Queue 20m Session",
            tag = "android_queue_btn",
            palette = PixelButtonPalette(container = Terracotta),
            onClick = { onQueueSampleSession(20) },
        )
    }
}

@Composable
private fun SyncTab(
    hasUsagePermission: Boolean,
    onOpenUsageAccess: () -> Unit,
    onSyncNow: () -> Unit,
) {
    PixelCard {
        Text(
            text = "UsageStats Access: ${if (hasUsagePermission) "Granted" else "Needed"}",
            style = MaterialTheme.typography.titleMedium,
        )
        Spacer(modifier = Modifier.height(8.dp))
        if (!hasUsagePermission) {
            PixelButton(
                text = "Grant Usage Access",
                palette = PixelButtonPalette(container = Dusk),
                onClick = onOpenUsageAccess,
            )
            Spacer(modifier = Modifier.height(8.dp))
        }
        PixelButton(
            text = "Sync Offline Queue",
            onClick = onSyncNow,
        )
    }
}

@Composable
private fun SettingsTab(
    apiInput: String,
    onApiInputChange: (String) -> Unit,
    onSaveApiUrl: () -> Unit,
    onLogout: () -> Unit,
) {
    val context = LocalContext.current
    PixelCard {
        Text(text = "API Endpoint", style = MaterialTheme.typography.titleMedium)
        Spacer(modifier = Modifier.height(6.dp))
        OutlinedTextField(
            value = apiInput,
            onValueChange = onApiInputChange,
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(modifier = Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            PixelButton(text = "Save URL", onClick = onSaveApiUrl)
            PixelButton(
                text = "Sign Out",
                palette = PixelButtonPalette(container = WarningPink),
                onClick = onLogout,
            )
        }
    }
    Spacer(modifier = Modifier.height(10.dp))
    PixelCard {
        Text(text = "Web & Extension Links", style = MaterialTheme.typography.titleMedium)
        Spacer(modifier = Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            PixelButton(
                text = "Web App",
                palette = PixelButtonPalette(container = Dusk, content = PhoneGlow),
                onClick = {
                    val urlIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://spineless-eight.vercel.app/"))
                    runCatching { context.startActivity(urlIntent) }
                },
            )
            PixelButton(
                text = "Chrome Ext",
                palette = PixelButtonPalette(container = Sand, content = Ink),
                onClick = {
                    val urlIntent =
                        Intent(
                            Intent.ACTION_VIEW,
                            Uri.parse("https://github.com/iokuru/spineless/tree/main/extension"),
                        )
                    runCatching { context.startActivity(urlIntent) }
                },
            )
        }
    }
}

@Composable
private fun PixelCard(content: @Composable () -> Unit) {
    Column(
        modifier =
            Modifier
                .fillMaxWidth()
                .background(Cream)
                .border(2.dp, Ink)
                .padding(14.dp),
    ) {
        content()
    }
}

@Composable
private fun PixelButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    tag: String = "",
    palette: PixelButtonPalette = PixelButtonPalette(),
) {
    val mod = if (tag.isNotEmpty()) modifier.testTag(tag) else modifier
    Button(
        onClick = onClick,
        modifier = mod.border(2.dp, Ink),
        colors =
            ButtonDefaults.buttonColors(
                containerColor = palette.container,
                contentColor = palette.content,
            ),
        shape = RectangleShape,
    ) {
        Text(text = text, style = MaterialTheme.typography.labelMedium)
    }
}
