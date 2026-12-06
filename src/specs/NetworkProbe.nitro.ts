import type { HybridObject } from 'react-native-nitro-modules';
import type { ListenerSubscription } from '../types/ListenerSubscription';
import type { NetworkSnapshot } from '../types/NetworkSnapshot';

/**
 * Reads the default network's transport and data-cost flags.
 */
export interface NetworkProbe extends HybridObject<{
  ios: 'swift';
  android: 'kotlin';
}> {
  /**
   * Always `true`; present so every probe has the same shape.
   */
  readonly isAvailable: boolean;

  /**
   * Reads the network now. Synchronous and cheap.
   */
  snapshot(): NetworkSnapshot;

  /**
   * Calls `listener` when the default network or its flags change.
   */
  subscribe(
    listener: (snapshot: NetworkSnapshot) => void
  ): ListenerSubscription;
}
