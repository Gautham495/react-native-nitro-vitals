package com.margelo.nitro.nitrovitals

import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.core.Promise

/**
 * The autolinked root. Owns one instance of each probe.
 *
 * Probe constructors do no work and hold no system registrations (those
 * start with the first subscriber), so creating them eagerly is free and
 * avoids any lazy-init race between the JS thread and `snapshotAsync`.
 */
@Keep
@DoNotStrip
class HybridNitroVitals : HybridNitroVitalsSpec() {
  override val memory: HybridMemoryProbeSpec = HybridMemoryProbe()
  override val thermal: HybridThermalProbeSpec = HybridThermalProbe()
  override val storage: HybridStorageProbeSpec = HybridStorageProbe()
  override val battery: HybridBatteryProbeSpec = HybridBatteryProbe()
  override val network: HybridNetworkProbeSpec = HybridNetworkProbe()

  override fun snapshot(): VitalsSnapshot {
    return makeSnapshot(null)
  }

  override fun snapshotAsync(storagePath: String?): Promise<VitalsSnapshot> {
    return Promise.parallel { makeSnapshot(storagePath) }
  }

  private fun makeSnapshot(storagePath: String?): VitalsSnapshot {
    return VitalsSnapshot(
      memory = memory.snapshot(),
      thermal = thermal.snapshot(),
      storage = storage.snapshot(storagePath),
      battery = battery.snapshot(),
      network = network.snapshot(),
      timestamp = System.currentTimeMillis().toDouble(),
    )
  }
}
