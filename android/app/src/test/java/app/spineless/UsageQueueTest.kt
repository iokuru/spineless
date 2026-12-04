package app.spineless

import app.spineless.data.usage.AppDurationRecord
import app.spineless.data.usage.UsageStatsCollector
import org.junit.Assert.assertEquals
import org.junit.Test

class UsageQueueTest {
    @Test
    fun filterToEntitiesMatchesOnlyDoomPackages() {
        val records =
            listOf(
                AppDurationRecord("com.zhiliaoapp.musically", 180, 1_000_000L, 1_180_000L),
                AppDurationRecord("com.android.settings", 120, 1_000_000L, 1_120_000L),
                AppDurationRecord("com.instagram.android", 0, 1_000_000L, 1_000_000L),
            )
        val targets = setOf("com.zhiliaoapp.musically", "com.instagram.android")
        val filtered = UsageStatsCollector.filterToEntities(records, targets)
        assertEquals(1, filtered.size)
        assertEquals("com.zhiliaoapp.musically", filtered.first().appOrDomain)
        assertEquals(180, filtered.first().durationSeconds)
    }
}
