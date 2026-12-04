package app.spineless.data.local

import androidx.room.Database
import androidx.room.RoomDatabase

@Database(entities = [PendingUsageEntity::class], version = 1, exportSchema = false)
abstract class SpinelessDatabase : RoomDatabase() {
    abstract fun pendingUsageDao(): PendingUsageDao
}
