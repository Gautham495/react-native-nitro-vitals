import Foundation
import NitroModules

/// Storage probe.
///
/// `volumeAvailableCapacityForImportantUsage` is a "required reason" API.
/// `PrivacyInfo.xcprivacy` in this pod declares it with reason E174.1
/// (checking for enough space before writing files).
final class HybridStorageProbe: HybridStorageProbeSpec {
  private static let queue = DispatchQueue(label: "com.margelo.nitro.nitrovitals.storage", qos: .utility)

  var isAvailable: Bool {
    return true
  }

  func snapshot(path: String?) throws -> StorageSnapshot {
    return try Self.read(path: path)
  }

  func reserve(bytes: Double, path: String?) throws -> Promise<Bool> {
    // iOS has no reservation API. Report whether the space exists right now.
    return Promise.parallel(Self.queue) {
      let snapshot = try Self.read(path: path)
      return snapshot.availableBytes >= bytes
    }
  }

  /// Thread-safe; touches no instance state.
  static func read(path: String?) throws -> StorageSnapshot {
    let resolvedPath = path ?? NSTemporaryDirectory()
    let url = URL(fileURLWithPath: resolvedPath)
    let values = try url.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey])
    guard let capacity = values.volumeAvailableCapacityForImportantUsage else {
      throw RuntimeError.error(withMessage: "Vitals: no capacity reported for \(resolvedPath)")
    }
    return StorageSnapshot(availableBytes: Double(capacity), path: resolvedPath)
  }
}
