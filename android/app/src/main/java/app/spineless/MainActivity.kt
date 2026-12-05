package app.spineless

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import app.spineless.data.local.StoredSnapshot
import app.spineless.data.repository.SpinelessRepository
import app.spineless.data.usage.UsageStatsCollector
import app.spineless.ui.screens.SpinelessActions
import app.spineless.ui.screens.SpinelessMainContent
import app.spineless.ui.theme.SpinelessTheme
import dagger.hilt.android.AndroidEntryPoint
import kotlinx.coroutines.launch
import javax.inject.Inject

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    @Inject
    lateinit var repository: SpinelessRepository

    @Inject
    lateinit var collector: UsageStatsCollector

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            SpinelessTheme {
                val scope = rememberCoroutineScope()
                val snapshot by repository.snapshotFlow.collectAsState(
                    initial =
                        StoredSnapshot(
                            apiBaseUrl = "http://10.0.2.2:8080",
                            accessToken = "",
                            refreshToken = "",
                            handle = "cactus_enjoyer",
                            mood = "locked_in",
                            moodLabel = "Locked In",
                            tagline = "Under budget. Spine intact.",
                            doomMinutesToday = 35,
                            dailyBudgetMinutes = 60,
                            scrollMetersToday = 64,
                            auraBalance = 680,
                            streakDays = 2,
                            slangIntensity = "cooked",
                        ),
                )
                var msg by remember { mutableStateOf<String?>(null) }

                SpinelessMainContent(
                    snapshot = snapshot,
                    hasUsagePermission = collector.hasUsageAccess(),
                    statusMessage = msg,
                    actions =
                        SpinelessActions(
                            onDemoLogin = {
                                scope.launch {
                                    msg =
                                        repository.loginDemo().fold(
                                            onSuccess = { "Connected as @${it.user.handle}" },
                                            onFailure = { "Demo login failed: ${it.message}" },
                                        )
                                }
                            },
                            onClaimPairCode = { code ->
                                scope.launch {
                                    msg =
                                        repository.claimPairCode(code).fold(
                                            onSuccess = { "Linked account @${it.user.handle}" },
                                            onFailure = { "Pairing failed: ${it.message}" },
                                        )
                                }
                            },
                            onSyncNow = {
                                scope.launch {
                                    val synced = repository.collectAndSyncSystemUsage()
                                    msg = "Synced $synced events"
                                }
                            },
                            onQueueSampleSession = { mins ->
                                scope.launch {
                                    val pending = repository.queueManualUsage("com.instagram.android", mins)
                                    msg = "Queued ${mins}m session ($pending pending)"
                                }
                            },
                            onUpdateApiUrl = { url ->
                                scope.launch {
                                    repository.updateApiUrl(url)
                                    msg = "Saved API URL"
                                }
                            },
                            onLogout = {
                                scope.launch {
                                    repository.logout()
                                    msg = "Signed out"
                                }
                            },
                        ),
                )
            }
        }
    }
}
