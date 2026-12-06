import Foundation
import Network
import NitroModules

/// Network probe backed by `NWPathMonitor`.
///
/// The latest path is cached under a lock because the monitor delivers on
/// its own queue while `snapshot()` is called from the JS thread. Until the
/// monitor's first update the type is `unknown`, not `none`.
final class HybridNetworkProbe: HybridNetworkProbeSpec {
  private let listeners = ListenerRegistry<NetworkSnapshot>(label: "com.margelo.nitro.nitrovitals.network")
  private let monitor = NWPathMonitor()
  private let monitorQueue = DispatchQueue(label: "com.margelo.nitro.nitrovitals.network.monitor", qos: .utility)
  private let lock = NSLock()
  private var cached = NetworkSnapshot(type: .unknown, isExpensive: false, isConstrained: false)

  override init() {
    super.init()
    monitor.pathUpdateHandler = { [weak self] path in
      guard let self else { return }
      let snapshot = Self.makeSnapshot(path: path)
      self.lock.lock()
      self.cached = snapshot
      self.lock.unlock()
      self.listeners.emit { snapshot }
    }
    monitor.start(queue: monitorQueue)
  }

  deinit {
    monitor.cancel()
  }

  var isAvailable: Bool {
    return true
  }

  func snapshot() throws -> NetworkSnapshot {
    lock.lock()
    defer { lock.unlock() }
    return cached
  }

  func subscribe(listener: @escaping (NetworkSnapshot) -> Void) throws -> ListenerSubscription {
    return listeners.add(listener)
  }

  private static func makeSnapshot(path: NWPath) -> NetworkSnapshot {
    let type: NetworkType
    if path.status != .satisfied {
      type = NetworkType.none
    } else if path.usesInterfaceType(.wifi) {
      type = .wifi
    } else if path.usesInterfaceType(.cellular) {
      type = .cellular
    } else if path.usesInterfaceType(.wiredEthernet) {
      type = .ethernet
    } else {
      type = .unknown
    }
    return NetworkSnapshot(
      type: type,
      isExpensive: path.isExpensive,
      isConstrained: path.isConstrained
    )
  }
}
