import Foundation
import NitroModules
import UIKit

/// Battery probe.
///
/// `UIDevice` is main-thread API, and `snapshot()` is called from the JS
/// thread, so level and state are read on the main queue and cached. Until
/// the first main-queue read lands, `level` is nil (unknown).
final class HybridBatteryProbe: HybridBatteryProbeSpec {
  private let listeners = ListenerRegistry<BatterySnapshot>(label: "com.margelo.nitro.nitrovitals.battery")
  private var observers: [NSObjectProtocol] = []
  private let lock = NSLock()
  private var cachedLevel: Double?
  private var cachedIsCharging = false

  override init() {
    super.init()
    let center = NotificationCenter.default
    let deviceEvents = [
      UIDevice.batteryLevelDidChangeNotification,
      UIDevice.batteryStateDidChangeNotification,
    ]
    for name in deviceEvents {
      observers.append(
        center.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
          self?.refreshOnMain()
        }
      )
    }
    observers.append(
      center.addObserver(forName: .NSProcessInfoPowerStateDidChange, object: nil, queue: nil) { [weak self] _ in
        guard let self else { return }
        self.listeners.emit { self.makeSnapshot() }
      }
    )
    DispatchQueue.main.async { [weak self] in
      // Without this, UIDevice reports level -1 and state .unknown.
      UIDevice.current.isBatteryMonitoringEnabled = true
      self?.refreshOnMain()
    }
  }

  deinit {
    for observer in observers {
      NotificationCenter.default.removeObserver(observer)
    }
  }

  var isAvailable: Bool {
    return true
  }

  func snapshot() throws -> BatterySnapshot {
    return makeSnapshot()
  }

  func subscribe(listener: @escaping (BatterySnapshot) -> Void) throws -> ListenerSubscription {
    return listeners.add(listener)
  }

  /// Must run on the main thread.
  private func refreshOnMain() {
    let device = UIDevice.current
    let rawLevel = device.batteryLevel // -1 when unknown (Simulator)
    let state = device.batteryState
    lock.lock()
    cachedLevel = rawLevel >= 0 ? Double(rawLevel) : nil
    cachedIsCharging = state == .charging || state == .full
    lock.unlock()
    listeners.emit { self.makeSnapshot() }
  }

  private func makeSnapshot() -> BatterySnapshot {
    lock.lock()
    let level = cachedLevel
    let isCharging = cachedIsCharging
    lock.unlock()
    return BatterySnapshot(
      level: level,
      isCharging: isCharging,
      isLowPowerMode: ProcessInfo.processInfo.isLowPowerModeEnabled
    )
  }
}
