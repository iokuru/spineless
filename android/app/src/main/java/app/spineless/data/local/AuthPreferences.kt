package app.spineless.data.local

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore(name = "spineless_prefs")

data class StoredSnapshot(
    val apiBaseUrl: String,
    val accessToken: String,
    val refreshToken: String,
    val handle: String,
    val mood: String,
    val moodLabel: String,
    val tagline: String,
    val doomMinutesToday: Int,
    val dailyBudgetMinutes: Int,
    val scrollMetersToday: Int,
    val auraBalance: Int,
    val streakDays: Int,
    val slangIntensity: String,
)

data class StatusUpdate(
    val mood: String,
    val moodLabel: String,
    val tagline: String,
    val doomMinutesToday: Int,
    val dailyBudgetMinutes: Int,
    val scrollMetersToday: Int,
    val auraBalance: Int,
    val streakDays: Int,
)

class AuthPreferences(private val context: Context) {
    private object Keys {
        val apiBaseUrl = stringPreferencesKey("api_base_url")
        val accessToken = stringPreferencesKey("access_token")
        val refreshToken = stringPreferencesKey("refresh_token")
        val handle = stringPreferencesKey("handle")
        val mood = stringPreferencesKey("mood")
        val moodLabel = stringPreferencesKey("mood_label")
        val tagline = stringPreferencesKey("tagline")
        val doomMinutes = intPreferencesKey("doom_minutes")
        val dailyBudget = intPreferencesKey("daily_budget")
        val scrollMeters = intPreferencesKey("scroll_meters")
        val auraBalance = intPreferencesKey("aura_balance")
        val streakDays = intPreferencesKey("streak_days")
        val slangIntensity = stringPreferencesKey("slang_intensity")
    }

    val snapshotFlow: Flow<StoredSnapshot> =
        context.dataStore.data.map { prefs ->
            StoredSnapshot(
                apiBaseUrl = prefs[Keys.apiBaseUrl] ?: "http://10.0.2.2:8080",
                accessToken = prefs[Keys.accessToken] ?: "",
                refreshToken = prefs[Keys.refreshToken] ?: "",
                handle = prefs[Keys.handle] ?: "cactus_enjoyer",
                mood = prefs[Keys.mood] ?: "locked_in",
                moodLabel = prefs[Keys.moodLabel] ?: "Locked In",
                tagline = prefs[Keys.tagline] ?: "Under budget. Spine intact.",
                doomMinutesToday = prefs[Keys.doomMinutes] ?: 35,
                dailyBudgetMinutes = prefs[Keys.dailyBudget] ?: 60,
                scrollMetersToday = prefs[Keys.scrollMeters] ?: 64,
                auraBalance = prefs[Keys.auraBalance] ?: 680,
                streakDays = prefs[Keys.streakDays] ?: 2,
                slangIntensity = prefs[Keys.slangIntensity] ?: "cooked",
            )
        }

    suspend fun saveTokens(
        accessToken: String,
        refreshToken: String,
        handle: String,
    ) {
        context.dataStore.edit { prefs ->
            prefs[Keys.accessToken] = accessToken
            prefs[Keys.refreshToken] = refreshToken
            prefs[Keys.handle] = handle
        }
    }

    suspend fun saveApiBaseUrl(url: String) {
        context.dataStore.edit { prefs ->
            prefs[Keys.apiBaseUrl] = url
        }
    }

    suspend fun saveStatus(update: StatusUpdate) {
        context.dataStore.edit { prefs ->
            prefs[Keys.mood] = update.mood
            prefs[Keys.moodLabel] = update.moodLabel
            prefs[Keys.tagline] = update.tagline
            prefs[Keys.doomMinutes] = update.doomMinutesToday
            prefs[Keys.dailyBudget] = update.dailyBudgetMinutes
            prefs[Keys.scrollMeters] = update.scrollMetersToday
            prefs[Keys.auraBalance] = update.auraBalance
            prefs[Keys.streakDays] = update.streakDays
        }
    }

    suspend fun clearSession() {
        context.dataStore.edit { prefs ->
            prefs[Keys.accessToken] = ""
            prefs[Keys.refreshToken] = ""
        }
    }
}
