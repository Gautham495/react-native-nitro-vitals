import Foundation
import NitroModules

/// Owns the listeners of one probe.
///
/// All mutation and all emission happen on one private serial queue, so no
/// lock is needed and no caller ever blocks. `add` and `remove` are called
/// from the JS thread; `emit` is called from whichever thread the OS
/// delivers a notification on.
final class ListenerRegistry<Value> {
  private let queue: DispatchQueue
  private var listeners: [UUID: (Value) -> Void] = [:]

  init(label: String) {
    self.queue = DispatchQueue(label: label, qos: .utility)
  }

  func add(_ listener: @escaping (Value) -> Void) -> ListenerSubscription {
    let id = UUID()
    queue.async {
      self.listeners[id] = listener
    }
    return ListenerSubscription(remove: { [weak self] in
      guard let self else { return }
      self.queue.async {
        self.listeners.removeValue(forKey: id)
      }
    })
  }

  /// Builds the value only if someone is listening, then delivers it.
  func emit(_ makeValue: @escaping () -> Value) {
    queue.async {
      if self.listeners.isEmpty { return }
      let value = makeValue()
      for listener in self.listeners.values {
        listener(value)
      }
    }
  }
}
