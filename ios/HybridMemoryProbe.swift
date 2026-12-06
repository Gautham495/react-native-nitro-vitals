import Foundation
import NitroModules
import os

/// Memory probe.
///
/// - `os_proc_available_memory()` is the process's remaining budget before
///   Jetsam. Apple documents it as advisory and says not to cache it, so it
///   is read fresh on every snapshot.
/// - A memory-pressure dispatch source reports normal / warning / critical
///   transitions.
final class HybridMemoryProbe: HybridMemoryProbeSpec {
  private let listeners = ListenerRegistry<MemorySnapshot>(label: "com.margelo.nitro.nitrovitals.memory")
  private let pressureSource: DispatchSourceMemoryPressure
  private let pressureLock = NSLock()
  private var pressure: DispatchSource.MemoryPressureEvent = .normal

  /// iOS publishes no per-app low-memory number. 5% of physical memory is
  /// this library's heuristic.
  private let lowThresholdBytes = Double(ProcessInfo.processInfo.physicalMemory) * 0.05

  override init() {
    self.pressureSource = DispatchSource.makeMemoryPressureSource(
      eventMask: [.normal, .warning, .critical],
      queue: DispatchQueue.global(qos: .utility)
    )
    super.init()
    pressureSource.setEventHandler { [weak self] in
      guard let self else { return }
      let event = self.pressureSource.data
      self.pressureLock.lock()
      self.pressure = event
      self.pressureLock.unlock()
      self.listeners.emit { self.makeSnapshot() }
    }
    pressureSource.resume()
  }

  deinit {
    pressureSource.cancel()
  }

  var isAvailable: Bool {
    return true
  }

  func snapshot() throws -> MemorySnapshot {
    return makeSnapshot()
  }

  func subscribe(listener: @escaping (MemorySnapshot) -> Void) throws -> ListenerSubscription {
    return listeners.add(listener)
  }

  func lastKillReason() throws -> KillReason? {
    // iOS has no public API for the previous launch's exit reason.
    // MetricKit's MXAppExitMetric only reports aggregated exit counts.
    return nil
  }

  private func makeSnapshot() -> MemorySnapshot {
    pressureLock.lock()
    let event = pressure
    pressureLock.unlock()

    var available = Double(os_proc_available_memory())
    #if targetEnvironment(simulator)
    // The Simulator runs as a macOS process, where this call can return 0.
    // Report the host's physical memory there instead of a false "at limit".
    if available == 0 {
      available = Double(ProcessInfo.processInfo.physicalMemory)
    }
    #endif

    // On a device, 0 means the process is at or over its limit.
    let isCritical = event.contains(.critical) || available < lowThresholdBytes * 0.5
    let isLow = isCritical || event.contains(.warning) || available < lowThresholdBytes
    return MemorySnapshot(
      availableBytes: available,
      isLow: isLow,
      isCritical: isCritical,
      lowMemoryThresholdBytes: lowThresholdBytes
    )
  }
}
