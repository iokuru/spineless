package app.spineless

import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import app.spineless.data.local.StoredSnapshot
import app.spineless.ui.screens.SpinelessActions
import app.spineless.ui.screens.SpinelessMainContent
import app.spineless.ui.theme.SpinelessTheme
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class HomeScreenUiTest {
    @get:Rule
    val rule = createComposeRule()

    @Test
    fun rendersMoodBadgeAndTriggersDemoLogin() {
        var clicked = false
        val snap =
            StoredSnapshot(
                apiBaseUrl = "http://10.0.2.2:8080",
                accessToken = "",
                refreshToken = "",
                handle = "cactus_enjoyer",
                mood = "locked_in",
                moodLabel = "Locked In",
                tagline = "Under budget.",
                doomMinutesToday = 35,
                dailyBudgetMinutes = 60,
                scrollMetersToday = 64,
                auraBalance = 680,
                streakDays = 2,
                slangIntensity = "cooked",
            )

        rule.setContent {
            SpinelessTheme {
                SpinelessMainContent(
                    snapshot = snap,
                    hasUsagePermission = false,
                    statusMessage = null,
                    actions =
                        SpinelessActions(
                            onDemoLogin = { clicked = true },
                            onClaimPairCode = {},
                            onSyncNow = {},
                            onQueueSampleSession = {},
                            onUpdateApiUrl = {},
                            onLogout = {},
                        ),
                )
            }
        }

        rule.onNodeWithTag("android_mood_badge").assertTextEquals("LOCKED IN")
        rule.onNodeWithTag("android_demo_login_btn").performClick()
        assertTrue(clicked)
    }
}
