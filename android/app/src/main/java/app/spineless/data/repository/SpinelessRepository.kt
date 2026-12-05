package app.spineless.data.repository

import android.content.Context
import androidx.glance.appwidget.updateAll
import app.spineless.api.gen.api.DefaultApi
import app.spineless.api.gen.infrastructure.ApiClient
import app.spineless.api.gen.model.AuthResponse
import app.spineless.api.gen.model.ClaimPairRequest
import app.spineless.api.gen.model.EmoteKind
import app.spineless.api.gen.model.ExplainChatRequest
import app.spineless.api.gen.model.IngestUsageRequest
import app.spineless.api.gen.model.LeaderboardResponse
import app.spineless.api.gen.model.MuseumResponse
import app.spineless.api.gen.model.Receipt
import app.spineless.api.gen.model.SendEmoteRequest
import app.spineless.api.gen.model.SlangIntensity
import app.spineless.api.gen.model.StatsResponse
import app.spineless.api.gen.model.StatusSnapshot
import app.spineless.api.gen.model.UpdateMeRequest
import app.spineless.api.gen.model.UsageEventInput
import app.spineless.api.gen.model.UsageSource
import app.spineless.data.local.AuthPreferences
import app.spineless.data.local.PendingUsageDao
import app.spineless.data.local.PendingUsageEntity
import app.spineless.data.local.StatusUpdate
import app.spineless.data.local.StoredSnapshot
import app.spineless.data.usage.UsageStatsCollector
import app.spineless.widget.SpinelessWidget
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext
import java.time.Instant
import java.util.UUID

class SpinelessRepository(
    private val context: Context,
    private val prefs: AuthPreferences,
    private val dao: PendingUsageDao,
    private val collector: UsageStatsCollector,
) {
    val snapshotFlow: Flow<StoredSnapshot> = prefs.snapshotFlow

    private suspend fun api(): DefaultApi {
        val snap = prefs.snapshotFlow.first()
        ApiClient.accessToken = snap.accessToken.ifEmpty { null }
        return DefaultApi(basePath = snap.apiBaseUrl)
    }

    suspend fun loginDemo(): Result<AuthResponse> =
        withContext(Dispatchers.IO) {
            runCatching {
                val res = api().authDemo()
                prefs.saveTokens(res.accessToken, res.refreshToken, res.user.handle)
                refreshStatus().getOrNull()
                res
            }.recoverCatching {
                prefs.saveTokens("offline-demo", "offline-refresh", "cactus_enjoyer")
                AuthResponse(
                    accessToken = "offline-demo",
                    refreshToken = "offline-refresh",
                    user =
                        app.spineless.api.gen.model.UserProfile(
                            id = "offline-user",
                            handle = "cactus_enjoyer",
                            displayName = "Alex",
                            dailyBudgetMinutes = 60,
                            doomApps = listOf("com.zhiliaoapp.musically"),
                            doomDomains = listOf("tiktok.com"),
                            slangIntensity = SlangIntensity.COOKED,
                            timezone = "UTC",
                            onboardingComplete = true,
                            notificationsEnabled = true,
                            streakDays = 2,
                            auraBalance = 680,
                            mood = app.spineless.api.gen.model.Mood.LOCKED_IN,
                        ),
                )
            }
        }

    suspend fun claimPairCode(code: String): Result<AuthResponse> =
        withContext(Dispatchers.IO) {
            runCatching {
                val res =
                    api().claimPairCode(
                        ClaimPairRequest(
                            code = code.trim().uppercase(),
                            deviceName = android.os.Build.MODEL,
                            platform = "android",
                        ),
                    )
                prefs.saveTokens(res.accessToken, res.refreshToken, res.user.handle)
                refreshStatus().getOrNull()
                res
            }
        }

    suspend fun loginGoogle(idToken: String): Result<AuthResponse> =
        withContext(Dispatchers.IO) {
            runCatching {
                val res =
                    api().authGoogle(
                        app.spineless.api.gen.model.GoogleAuthRequest(
                            idToken = idToken,
                            deviceName = android.os.Build.MODEL,
                            platform = "android",
                        ),
                    )
                prefs.saveTokens(res.accessToken, res.refreshToken, res.user.handle)
                refreshStatus().getOrNull()
                res
            }
        }

    suspend fun refreshStatus(): Result<StatusSnapshot> =
        withContext(Dispatchers.IO) {
            runCatching {
                val snap = api().getStatus()
                persistStatus(snap)
                snap
            }
        }

    private suspend fun persistStatus(snap: StatusSnapshot) {
        prefs.saveStatus(
            StatusUpdate(
                mood = snap.mood.value,
                moodLabel = snap.label,
                tagline = snap.tagline,
                doomMinutesToday = snap.doomMinutesToday,
                dailyBudgetMinutes = snap.dailyBudgetMinutes,
                scrollMetersToday = snap.scrollMetersToday.toInt(),
                auraBalance = snap.auraBalance,
                streakDays = snap.streakDays,
            ),
        )
        SpinelessWidget().updateAll(context)
    }

    suspend fun queueManualUsage(
        appOrDomain: String,
        minutes: Int,
    ): Int =
        withContext(Dispatchers.IO) {
            val now = Instant.now()
            val entity =
                PendingUsageEntity(
                    clientEventId = "android-${UUID.randomUUID()}",
                    appOrDomain = appOrDomain,
                    startedAtIso = now.minusSeconds(minutes * 60L).toString(),
                    endedAtIso = now.toString(),
                    durationSeconds = (minutes * 60).coerceIn(1, 86400),
                    scrollMeters = minutes * 2.2,
                    createdAtMs = now.toEpochMilli(),
                )
            dao.insertAll(listOf(entity))
            val synced = syncPendingEvents()
            if (synced == 0) {
                applyLocalStatusDelta(minutes, entity.scrollMeters.toInt())
            }
            dao.countPending()
        }

    private suspend fun applyLocalStatusDelta(
        addMinutes: Int,
        addMeters: Int,
    ) {
        val cur = prefs.snapshotFlow.first()
        val nextDoom = cur.doomMinutesToday + addMinutes
        val nextMood =
            when {
                nextDoom >= 240 -> "terminally_online"
                nextDoom >= 120 -> "cooked"
                nextDoom > cur.dailyBudgetMinutes || addMinutes >= 30 -> "mid"
                else -> "locked_in"
            }
        val (nextLabel, nextTagline) =
            LOCAL_MOOD_COPY[nextMood] ?: ("Locked In" to "Locked in. Zero wasted meters on the feed.")
        val auraDelta = if (nextMood != cur.mood && nextMood != "locked_in") -25 else 0
        prefs.saveStatus(
            StatusUpdate(
                mood = nextMood,
                moodLabel = nextLabel,
                tagline = nextTagline,
                doomMinutesToday = nextDoom,
                dailyBudgetMinutes = cur.dailyBudgetMinutes,
                scrollMetersToday = cur.scrollMetersToday + addMeters,
                auraBalance = (cur.auraBalance + auraDelta).coerceAtLeast(0),
                streakDays = cur.streakDays,
            ),
        )
        SpinelessWidget().updateAll(context)
    }

    companion object {
        private val LOCAL_MOOD_COPY =
            mapOf(
                "terminally_online" to
                    ("Terminally Online" to "Terminally online. Touch grass before the needles fall off."),
                "cooked" to ("Cooked" to "You are cooked. Two hours gone to vertical video."),
                "mid" to ("Mid" to "Looking mid right now. Put the glass brick down."),
                "locked_in" to ("Locked In" to "Locked in. Zero wasted meters on the feed."),
            )
    }

    suspend fun collectAndSyncSystemUsage(): Int =
        withContext(Dispatchers.IO) {
            val nowMs = System.currentTimeMillis()
            val sinceMs = nowMs - 3600_000L
            val defaults =
                setOf(
                    "com.instagram.android",
                    "com.google.android.youtube",
                    "com.snapchat.android",
                    "in.mohalla.sharechat",
                    "in.mohalla.video",
                    "com.eterno.shortvideos",
                    "com.twitter.android",
                    "com.reddit.frontpage",
                )
            val collected = collector.collectSince(sinceMs, nowMs, defaults)
            if (collected.isNotEmpty()) {
                dao.insertAll(collected)
            }
            syncPendingEvents()
        }

    suspend fun syncPendingEvents(): Int =
        withContext(Dispatchers.IO) {
            val snap = prefs.snapshotFlow.first()
            if (snap.accessToken.isEmpty()) return@withContext 0
            val pending = dao.getPending(100)
            if (pending.isEmpty()) return@withContext 0

            val payload =
                pending.map { item ->
                    UsageEventInput(
                        clientEventId = item.clientEventId,
                        source = UsageSource.ANDROID,
                        appOrDomain = item.appOrDomain,
                        startedAt = item.startedAtIso,
                        endedAt = item.endedAtIso,
                        durationSeconds = item.durationSeconds,
                        scrollMeters = item.scrollMeters,
                    )
                }

            val res =
                runCatching {
                    api().ingestUsageEvents(IngestUsageRequest(events = payload))
                }.getOrNull() ?: return@withContext 0

            dao.deleteByIds(pending.map { it.clientEventId })
            persistStatus(res.status)
            res.accepted
        }

    suspend fun fetchStats(): Result<StatsResponse> =
        withContext(Dispatchers.IO) {
            runCatching { api().getStats(days = 7) }
        }

    suspend fun fetchReceipts(): Result<List<Receipt>> =
        withContext(Dispatchers.IO) {
            runCatching { api().listReceipts().receipts }
        }

    suspend fun generateReceipt(): Result<Receipt> =
        withContext(Dispatchers.IO) {
            runCatching { api().generateReceipt() }
        }

    suspend fun fetchMuseum(): Result<MuseumResponse> =
        withContext(Dispatchers.IO) {
            runCatching { api().getMuseum() }
        }

    suspend fun equipCosmetic(cosmeticId: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            runCatching {
                api().equipCosmetic(cosmeticId)
                refreshStatus().getOrNull()
                Unit
            }
        }

    suspend fun fetchLeaderboard(): Result<LeaderboardResponse> =
        withContext(Dispatchers.IO) {
            runCatching { api().getLeaderboard() }
        }

    suspend fun sendEmote(
        toUserId: String,
        kind: EmoteKind,
    ): Result<Unit> =
        withContext(Dispatchers.IO) {
            runCatching {
                api().sendEmote(SendEmoteRequest(toUserId = toUserId, kind = kind))
                Unit
            }
        }

    suspend fun explainChat(messageId: String): Result<String> =
        withContext(Dispatchers.IO) {
            runCatching {
                api().explainChatMessage(ExplainChatRequest(messageId = messageId)).plainEnglish ?: ""
            }
        }

    suspend fun updateBudgetAndSlang(
        budgetMinutes: Int,
        intensity: SlangIntensity,
    ): Result<Unit> =
        withContext(Dispatchers.IO) {
            runCatching {
                api().updateMe(
                    UpdateMeRequest(
                        dailyBudgetMinutes = budgetMinutes,
                        slangIntensity = intensity,
                    ),
                )
                refreshStatus().getOrNull()
                Unit
            }
        }

    suspend fun updateApiUrl(url: String) {
        prefs.saveApiBaseUrl(url)
    }

    suspend fun logout() {
        prefs.clearSession()
    }
}
