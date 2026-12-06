import Foundation
import NitroModules

/// Thermal probe. `ProcessInfo.thermalState` is thread-safe and maps 1:1 to
/// the normalized `ThermalState`.
final class HybridThermalProbe: HybridThermalProbeSpec {
  private let listeners = ListenerRegistry<ThermalSnapshot>(label: "com.margelo.nitro.nitrovitals.thermal")
  private var observer: NSObjectProtocol?

  override init() {
    super.init()
    observer = NotificationCenter.default.addObserver(
      forName: ProcessInfo.thermalStateDidChangeNotification,
      object: nil,
      queue: nil
    ) { [weak self] _ in
      guard let self else { return }
      self.listeners.emit { self.makeSnapshot() }
    }
  }

  deinit {
    if let observer {
      NotificationCenter.default.removeObserver(observer)
    }
  }

  var isAvailable: Bool {
    return true
  }

  func snapshot() throws -> ThermalSnapshot {
    return makeSnapshot()
  }

  func subscribe(listener: @escaping (ThermalSnapshot) -> Void) throws -> ListenerSubscription {
    return listeners.add(listener)
  }

  private func makeSnapshot() -> ThermalSnapshot {
    let state: ThermalState
    switch ProcessInfo.processInfo.thermalState {
    case .nominal:
      state = .nominal
    case .fair:
      state = .fair
    case .serious:
      state = .serious
    case .critical:
      state = .critical
    @unknown default:
      // A level added by a future iOS is at least as hot as the ones we know.
      state = .critical
    }
    return ThermalSnapshot(state: state, isAvailable: true, headroom: nil)
  }
}
