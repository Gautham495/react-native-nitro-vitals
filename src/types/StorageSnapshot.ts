/**
 * A point-in-time disk reading from {@linkcode StorageProbe.snapshot}.
 */
export interface StorageSnapshot {
  /**
   * Bytes this app can write on the volume holding {@linkcode path}.
   *
   * - iOS: `volumeAvailableCapacityForImportantUsage`, which counts
   *   purgeable space the OS will evict for important writes.
   * - Android: `StorageManager.getAllocatableBytes`, which counts
   *   cached data the OS will clear on your behalf.
   */
  availableBytes: number;
  /**
   * The path the reading was taken against.
   */
  path: string;
}
