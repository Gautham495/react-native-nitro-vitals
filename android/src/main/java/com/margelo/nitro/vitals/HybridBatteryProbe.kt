package com.margelo.nitro.nitrovitals

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.Build
import android.os.PowerManager
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip

/**
 * Battery probe.
 *
 * Snapshots read `BatteryManager` directly, so no receiver is held unless
 * someone subscribes. `ACTION_BATTERY_CHANGED` fires for temperature and
 * voltage too; the registry drops emissions that did not change the
 * snapshot.
 */
@Keep
@DoNotStrip
class HybridBatteryProbe : HybridBatteryProbeSpec() {
  private val context: Context
    get() = VitalsContext.require()

  private val batteryManager: BatteryManager
    get() = context.getSystemService(Context.BATTERY_SERVICE) as BatteryManager

  private val powerManager: PowerManager
    get() = context.getSystemService(Context.POWER_SERVICE) as PowerManager

  private val receiver: BroadcastReceiver = object : BroadcastReceiver() {
    override fun onReceive(receiverContext: Context?, intent: Intent?) {
      listeners.emit(snapshot())
    }
  }

  private val listeners: ListenerRegistry<BatterySnapshot> = ListenerRegistry(
    distinct = true,
    onActive = { registerReceiver() },
    onInactive = { context.unregisterReceiver(receiver) },
  )

  override val isAvailable: Boolean
    get() = true

  override fun snapshot(): BatterySnapshot {
    // 0..100, or Integer.MIN_VALUE when the device has no fuel gauge.
    val percent = batteryManager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
    val level = if (percent in 0..100) percent / 100.0 else null
    return BatterySnapshot(
      level = level,
      isCharging = batteryManager.isCharging,
      isLowPowerMode = powerManager.isPowerSaveMode,
    )
  }

  override fun subscribe(listener: (BatterySnapshot) -> Unit): ListenerSubscription {
    return listeners.add(listener)
  }

  private fun registerReceiver() {
    val filter = IntentFilter()
    filter.addAction(Intent.ACTION_BATTERY_CHANGED)
    filter.addAction(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED)
    // Both are protected system broadcasts; they still reach a
    // not-exported receiver.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      context.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
    } else {
      context.registerReceiver(receiver, filter)
    }
  }
}
