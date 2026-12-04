package app.spineless.di

import android.content.Context
import androidx.room.Room
import app.spineless.data.local.AuthPreferences
import app.spineless.data.local.PendingUsageDao
import app.spineless.data.local.SpinelessDatabase
import app.spineless.data.repository.SpinelessRepository
import app.spineless.data.usage.UsageStatsCollector
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object AppModule {
    @Provides
    @Singleton
    fun provideDatabase(
        @ApplicationContext context: Context,
    ): SpinelessDatabase = Room.databaseBuilder(context, SpinelessDatabase::class.java, "spineless.db").build()

    @Provides
    fun providePendingUsageDao(db: SpinelessDatabase): PendingUsageDao = db.pendingUsageDao()

    @Provides
    @Singleton
    fun provideAuthPreferences(
        @ApplicationContext context: Context,
    ): AuthPreferences = AuthPreferences(context)

    @Provides
    @Singleton
    fun provideUsageStatsCollector(
        @ApplicationContext context: Context,
    ): UsageStatsCollector = UsageStatsCollector(context)

    @Provides
    @Singleton
    fun provideRepository(
        @ApplicationContext context: Context,
        prefs: AuthPreferences,
        dao: PendingUsageDao,
        collector: UsageStatsCollector,
    ): SpinelessRepository = SpinelessRepository(context, prefs, dao, collector)
}
