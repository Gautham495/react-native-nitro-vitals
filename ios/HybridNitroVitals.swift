import Foundation
import NitroModules

/// The autolinked root. Owns one instance of each probe.
///
/// Probes are created eagerly so no lazy initialization can race between the
/// JS thread (`snapshot`) and the background queue (`snapshotAsync`). Every
/// probe's `snapshot()` is safe to call from any thread.
final class HybridNitroVitals: HybridNitroVitalsSpec {
  private static let queue = DispatchQueue(label: "com.margelo.nitro.nitrovitals.snapshot", qos: .userInitiated)

  let memory: any HybridMemoryProbeSpec = HybridMemoryProbe()
  let thermal: any HybridThermalProbeSpec = HybridThermalProbe()
  let storage: any HybridStorageProbeSpec = HybridStorageProbe()
  let battery: any HybridBatteryProbeSpec = HybridBatteryProbe()
  let network: any HybridNetworkProbeSpec = HybridNetworkProbe()

  func snapshot() throws -> VitalsSnapshot {
    return try makeSnapshot(storagePath: nil)
  }

  func snapshotAsync(storagePath: String?) throws -> Promise<VitalsSnapshot> {
    return Promise.parallel(Self.queue) {
      return try self.makeSnapshot(storagePath: storagePath)
    }
  }

  private func makeSnapshot(storagePath: String?) throws -> VitalsSnapshot {
    return VitalsSnapshot(
      memory: try memory.snapshot(),
      thermal: try thermal.snapshot(),
      storage: try storage.snapshot(path: storagePath),
      battery: try battery.snapshot(),
      network: try network.snapshot(),
      timestamp: Date().timeIntervalSince1970 * 1000
    )
  }
}
