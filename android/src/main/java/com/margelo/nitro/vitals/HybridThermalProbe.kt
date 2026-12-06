package com.margelo.nitro.nitrovitals

import android.content.Context
import android.os.Build
import android.os.PowerManager
import android.os.SystemClock
import androidx.annotation.Keep
import androidx.annotation.RequiresApi
import com.facebook.proguard.annotations.DoNotStrip

/**
 * Thermal probe.
 *
 * `getCurrentThermalStatus()` needs API 29. Some devices never report
 * anything but NONE, so on API 30+ the headroom value is used as a
 * cross-check, following Android's ADPF guidance: with status NONE, a
 * headroom of 0.85 can already mean LIGHT and 0.95 MODERATE or worse.
 */
@Keep
@DoNotStrip
class HybridThermalProbe : HybridThermalProbeSpec() {
  private val powerManager: PowerManager
    get() = VitalsContext.require().getSystemService(Context.POWER_SERVICE) as PowerManager

  // Only touched on API 29+, where the interface exists.
  private val statusListener: Any? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      PowerManager.OnThermalStatusChangedListener { listeners.emit(snapshot()) }
    } else {
      null
    }

   private val listeners: ListenerRegistry<ThermalSnapshot> = ListenerRegistry(
    distinct = true,
    onActive = {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        powerManager.addThermalStatusListener(statusListener as PowerManager.OnThermalStatusChangedListener)
      }
    },
    onInactive = {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        powerManager.removeThermalStatusListener(statusListener as PowerManager.OnThermalStatusChangedListener)
      }
    },
  )

  @Volatile
  private var cachedHeadroom: Double? = null

  @Volatile
  private var headroomReadAtMs = 0L

  override val isAvailable: Boolean
    get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q

  override fun snapshot(): ThermalSnapshot {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      return ThermalSnapshot(state = null, isAvailable = false, headroom = null)
    }
    val headroom = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) readHeadroom() else null
    var state = normalize(powerManager.currentThermalStatus)
    if (state == ThermalState.NOMINAL && headroom != null) {
      if (headroom >= 0.95) {
        state = ThermalState.SERIOUS
      } else if (headroom >= 0.85) {
        state = ThermalState.FAIR
      }
    }
    return ThermalSnapshot(state = state, isAvailable = true, headroom = headroom)
  }

  override fun subscribe(listener: (ThermalSnapshot) -> Unit): ListenerSubscription {
    return listeners.add(listener)
  }

  /**
   * The OS returns NaN when polled much faster than once per second, so
   * the last good value is reused inside that window.
   */
  @RequiresApi(Build.VERSION_CODES.R)
  private fun readHeadroom(): Double? {
    val now = SystemClock.elapsedRealtime()
    if (headroomReadAtMs != 0L && now - headroomReadAtMs < 1000L) {
      return cachedHeadroom
    }
    val value = try {
      powerManager.getThermalHeadroom(0)
    } catch (error: Throwable) {
      Float.NaN
    }
    headroomReadAtMs = now
    cachedHeadroom = if (value.isNaN()) null else value.toDouble()
    return cachedHeadroom
  }

  private fun normalize(status: Int): ThermalState {
    return when (status) {
      PowerManager.THERMAL_STATUS_NONE -> ThermalState.NOMINAL
      PowerManager.THERMAL_STATUS_LIGHT -> ThermalState.FAIR
      PowerManager.THERMAL_STATUS_MODERATE,
      PowerManager.THERMAL_STATUS_SEVERE -> ThermalState.SERIOUS
      PowerManager.THERMAL_STATUS_CRITICAL,
      PowerManager.THERMAL_STATUS_EMERGENCY,
      PowerManager.THERMAL_STATUS_SHUTDOWN -> ThermalState.CRITICAL
      // A level added by a future Android is at least as hot as these.
      else -> ThermalState.CRITICAL
    }
  }
}
