import type { HybridObject } from 'react-native-nitro-modules';
import type { ListenerSubscription } from '../types/ListenerSubscription';
import type { ThermalSnapshot } from '../types/ThermalSnapshot';

/**
 * Reads the device's thermal throttling level.
 */
export interface ThermalProbe extends HybridObject<{
  ios: 'swift';
  android: 'kotlin';
}> {
  /**
   * `false` on Android below API 29.
   */
  readonly isAvailable: boolean;

  /**
   * Reads the thermal level now. Synchronous and cheap.
   */
  snapshot(): ThermalSnapshot;

  /**
   * Calls `listener` when the thermal level changes. Never fires where
   * {@linkcode isAvailable} is `false`.
   */
  subscribe(
    listener: (snapshot: ThermalSnapshot) => void
  ): ListenerSubscription;
}
