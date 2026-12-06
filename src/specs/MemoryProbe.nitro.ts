import type { HybridObject } from 'react-native-nitro-modules';
import type { KillReason } from '../types/KillReason';
import type { ListenerSubscription } from '../types/ListenerSubscription';
import type { MemorySnapshot } from '../types/MemorySnapshot';

/**
 * Reads how much memory this process can still use.
 */
export interface MemoryProbe extends HybridObject<{
  ios: 'swift';
  android: 'kotlin';
}> {
  /**
   * Always `true`; present so every probe has the same shape.
   */
  readonly isAvailable: boolean;

  /**
   * Reads memory now. Synchronous and cheap; safe between upload chunks.
   */
  snapshot(): MemorySnapshot;

  /**
   * Calls `listener` when the OS signals a memory pressure change.
   *
   * - iOS: fires on normal / warning / critical pressure transitions.
   * - Android: fires on `onTrimMemory`. Since Android 14 the system
   *   only delivers UI-hidden and background levels, so a foreground
   *   app gets no events. Poll {@linkcode snapshot} there instead.
   */
  subscribe(listener: (snapshot: MemorySnapshot) => void): ListenerSubscription;

  /**
   * Why the previous process instance died. Android API 30+ only;
   * `undefined` on iOS, on older Android, and when nothing is recorded.
   * Some devices do not report low-memory kills and record them as
   * `system` instead of `oom`.
   */
  lastKillReason(): KillReason | undefined;
}
