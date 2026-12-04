package app.spineless.data.usage

import android.app.AppOpsManager
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Build
import android.os.Process
import app.spineless.data.local.PendingUsageEntity
import java.time.Instant
import java.util.UUID

data class AppDurationRecord(
    val packageName: String,
    val totalSeconds: Int,
    val firstTimestampMs: Long,
    val lastTimestampMs: Long,
)

class UsageStatsCollector(private val context: Context) {
    fun hasUsageAccess(): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                appOps.unsafeCheckOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    Process.myUid(),
                    context.packageName,
                )
            } else {
                @Suppress("DEPRECATION")
                appOps.checkOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    Process.myUid(),
                    context.packageName,
                )
            }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun collectSince(
        sinceMs: Long,
        untilMs: Long,
        doomPackages: Set<String>,
    ): List<PendingUsageEntity> {
        if (!hasUsageAccess()) return emptyList()
        val mgr = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val stats = mgr.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, sinceMs, untilMs)
        if (stats.isNullOrEmpty()) return emptyList()

        val records =
            stats.map {
                AppDurationRecord(
                    packageName = it.packageName,
                    totalSeconds = (it.totalTimeInForeground / 1000L).toInt(),
                    firstTimestampMs = it.firstTimeStamp.coerceAtLeast(sinceMs),
                    lastTimestampMs = it.lastTimeStamp.coerceAtMost(untilMs),
                )
            }
        return filterToEntities(records, doomPackages)
    }

    companion object {
        fun filterToEntities(
            records: List<AppDurationRecord>,
            doomPackages: Set<String>,
        ): List<PendingUsageEntity> {
            val normalizedTargets = doomPackages.map { it.lowercase() }.toSet()
            return records.mapNotNull { rec ->
                if (rec.totalSeconds <= 0) return@mapNotNull null
                if (rec.packageName.lowercase() !in normalizedTargets) return@mapNotNull null
                val start = rec.firstTimestampMs
                val end = maxOf(start + 1000L, rec.lastTimestampMs)
                PendingUsageEntity(
                    clientEventId = "android-${UUID.randomUUID()}",
                    appOrDomain = rec.packageName.lowercase(),
                    startedAtIso = Instant.ofEpochMilli(start).toString(),
                    endedAtIso = Instant.ofEpochMilli(end).toString(),
                    durationSeconds = rec.totalSeconds.coerceAtMost(86400),
                    scrollMeters = rec.totalSeconds * 0.04,
                    createdAtMs = end,
                )
            }
        }
    }
}
