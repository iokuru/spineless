package app.spineless.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "pending_usage_events")
data class PendingUsageEntity(
    @PrimaryKey val clientEventId: String,
    val appOrDomain: String,
    val startedAtIso: String,
    val endedAtIso: String,
    val durationSeconds: Int,
    val scrollMeters: Double,
    val createdAtMs: Long,
)
