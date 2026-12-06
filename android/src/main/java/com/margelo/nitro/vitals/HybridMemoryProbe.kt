package com.margelo.nitro.nitrovitals

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.ComponentCallbacks2
import android.content.Context
import android.content.res.Configuration
import android.os.Build
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip

/**
 * Memory probe.
 *
 * Android has no per-process native memory budget, so the reading is
 * system-wide: `availMem - threshold` is what is left before the system
 * starts killing background processes. The Java heap limit is not folded
 * in, because native allocations are not bound by it.
 */
@Keep
@DoNotStrip
class HybridMemoryProbe : HybridMemoryProbeSpec() {
  private val context: Context
    get() = VitalsContext.require()

  private val activityManager: ActivityManager
    get() = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager

  private val trimCallbacks: ComponentCallbacks2 = object : ComponentCallbacks2 {
    // Since API 34 only TRIM_MEMORY_UI_HIDDEN and TRIM_MEMORY_BACKGROUND
    // are delivered, so a foreground app receives nothing here.
    override fun onTrimMemory(level: Int) {
      listeners.emit(snapshot())
    }

    override fun onConfigurationChanged(newConfig: Configuration) {}

    @Deprecated("Deprecated in Java")
    override fun onLowMemory() {
      listeners.emit(snapshot())
    }
  }

  private val listeners: ListenerRegistry<MemorySnapshot> = ListenerRegistry(
    distinct = false,
    onActive = { context.registerComponentCallbacks(trimCallbacks) },
    onInactive = { context.unregisterComponentCallbacks(trimCallbacks) },
  )

  override val isAvailable: Boolean
    get() = true

  override fun snapshot(): MemorySnapshot {
    val info = ActivityManager.MemoryInfo()
    activityManager.getMemoryInfo(info)
    val available = (info.availMem - info.threshold).coerceAtLeast(0L)
    return MemorySnapshot(
      availableBytes = available.toDouble(),
      isLow = info.lowMemory || available == 0L,
      // Heuristic: system free memory is under half the low threshold.
      isCritical = info.availMem < info.threshold / 2,
      lowMemoryThresholdBytes = info.threshold.toDouble(),
    )
  }

  override fun subscribe(listener: (MemorySnapshot) -> Unit): ListenerSubscription {
    return listeners.add(listener)
  }

  override fun lastKillReason(): KillReason? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null
    val packageName = context.packageName
    val exits = try {
      activityManager.getHistoricalProcessExitReasons(packageName, 0, 5)
    } catch (error: Throwable) {
      return null
    }
    // Newest first. Prefer the main process over ":service"-style ones.
    val exit = exits.firstOrNull { it.processName == packageName }
      ?: exits.firstOrNull()
      ?: return null
    return when (exit.reason) {
      ApplicationExitInfo.REASON_LOW_MEMORY -> KillReason.OOM
      ApplicationExitInfo.REASON_CRASH,
      ApplicationExitInfo.REASON_CRASH_NATIVE,
      ApplicationExitInfo.REASON_ANR -> KillReason.CRASH
      ApplicationExitInfo.REASON_EXIT_SELF,
      ApplicationExitInfo.REASON_USER_REQUESTED,
      ApplicationExitInfo.REASON_USER_STOPPED -> KillReason.USER
      // Devices where ActivityManager.isLowMemoryKillReportSupported() is
      // false record low-memory kills as REASON_SIGNALED.
      ApplicationExitInfo.REASON_SIGNALED,
      ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE,
      ApplicationExitInfo.REASON_DEPENDENCY_DIED -> KillReason.SYSTEM
      else -> KillReason.UNKNOWN
    }
  }
}
