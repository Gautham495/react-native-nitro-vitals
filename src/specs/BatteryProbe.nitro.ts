import type { HybridObject } from 'react-native-nitro-modules';
import type { BatterySnapshot } from '../types/BatterySnapshot';
import type { ListenerSubscription } from '../types/ListenerSubscription';

/**
 * Reads battery charge, charging state and power-saving mode.
 */
export interface BatteryProbe extends HybridObject<{
  ios: 'swift';
  android: 'kotlin';
}> {
  /**
   * Always `true`; present so every probe has the same shape.
   */
  readonly isAvailable: boolean;

  /**
   * Reads the battery now. Synchronous and cheap.
   */
  snapshot(): BatterySnapshot;

  /**
   * Calls `listener` when charge, charging state or power-saving mode
   * changes.
   */
  subscribe(
    listener: (snapshot: BatterySnapshot) => void
  ): ListenerSubscription;
}
