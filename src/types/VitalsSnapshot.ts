import type { BatterySnapshot } from './BatterySnapshot';
import type { MemorySnapshot } from './MemorySnapshot';
import type { NetworkSnapshot } from './NetworkSnapshot';
import type { StorageSnapshot } from './StorageSnapshot';
import type { ThermalSnapshot } from './ThermalSnapshot';

/**
 * Every probe read at once, from {@linkcode VitalsProbes.snapshot}.
 */
export interface VitalsSnapshot {
  /** See {@linkcode MemorySnapshot}. */
  memory: MemorySnapshot;
  /** See {@linkcode ThermalSnapshot}. */
  thermal: ThermalSnapshot;
  /** See {@linkcode StorageSnapshot}. */
  storage: StorageSnapshot;
  /** See {@linkcode BatterySnapshot}. */
  battery: BatterySnapshot;
  /** See {@linkcode NetworkSnapshot}. */
  network: NetworkSnapshot;
  /**
   * Milliseconds since the Unix epoch when the readings were taken.
   */
  timestamp: number;
}
