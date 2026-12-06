import type { HybridObject } from 'react-native-nitro-modules';
import type { StorageSnapshot } from '../types/StorageSnapshot';

/**
 * Reads how much disk space this app can write.
 */
export interface StorageProbe extends HybridObject<{
  ios: 'swift';
  android: 'kotlin';
}> {
  /**
   * Always `true`; present so every probe has the same shape.
   */
  readonly isAvailable: boolean;

  /**
   * Reads free space for the volume holding `path`. Defaults to the
   * app's temporary directory (iOS) or cache directory (Android).
   * Synchronous; on Android this is a call into the storage service,
   * so avoid it in tight loops.
   *
   * @throws if `path` does not exist or cannot be read.
   */
  snapshot(path?: string): StorageSnapshot;

  /**
   * Asks the OS to make `bytes` available on the volume holding `path`.
   *
   * - Android: `StorageManager.allocateBytes`. The system deletes other
   *   apps' cached files if needed. This is not a lock: another app can
   *   still take the space before you write.
   * - iOS: there is no such API. Resolves `true` when that much space
   *   is available right now.
   *
   * Resolves `false` when the space could not be made available.
   */
  reserve(bytes: number, path?: string): Promise<boolean>;
}
