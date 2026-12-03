package com.sonicarcanum.pro.data

import android.content.Context
import com.sonicarcanum.pro.model.PlayerProgress

class GameStorage(context: Context) {
    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun loadProgress(): PlayerProgress {
        val raw = prefs.getString(KEY_PROGRESS, null)
        return ProgressCodec.decode(raw)
    }

    fun saveProgress(progress: PlayerProgress) {
        prefs.edit().putString(KEY_PROGRESS, ProgressCodec.encode(progress)).apply()
    }

    fun clearAll(): PlayerProgress {
        prefs.edit().clear().apply()
        return PlayerProgress()
    }

    private companion object {
        const val PREFS_NAME = "sonic_arcanum_runner_prefs"
        const val KEY_PROGRESS = "player_progress_v1"
    }
}
