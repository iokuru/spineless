package app.spineless.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query

@Dao
interface PendingUsageDao {
    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertAll(events: List<PendingUsageEntity>)

    @Query("SELECT * FROM pending_usage_events ORDER BY createdAtMs ASC LIMIT :limit")
    suspend fun getPending(limit: Int = 100): List<PendingUsageEntity>

    @Query("DELETE FROM pending_usage_events WHERE clientEventId IN (:ids)")
    suspend fun deleteByIds(ids: List<String>)

    @Query("SELECT COUNT(*) FROM pending_usage_events")
    suspend fun countPending(): Int
}
