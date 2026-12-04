package app.spineless.worker

import android.content.Context
import androidx.hilt.work.HiltWorker
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import app.spineless.data.repository.SpinelessRepository
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject

@HiltWorker
class UsageSyncWorker
    @AssistedInject
    constructor(
        @Assisted appContext: Context,
        @Assisted params: WorkerParameters,
        private val repository: SpinelessRepository,
    ) : CoroutineWorker(appContext, params) {
        override suspend fun doWork(): Result {
            return runCatching {
                repository.collectAndSyncSystemUsage()
                repository.refreshStatus()
                Result.success()
            }.getOrElse {
                Result.retry()
            }
        }
    }
