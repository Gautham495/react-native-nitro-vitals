import type { HybridObject } from 'react-native-nitro-modules';
import type { VitalsSnapshot } from '../types/VitalsSnapshot';
import type { BatteryProbe } from './BatteryProbe.nitro';
import type { MemoryProbe } from './MemoryProbe.nitro';
import type { NetworkProbe } from './NetworkProbe.nitro';
import type { StorageProbe } from './StorageProbe.nitro';
import type { ThermalProbe } from './ThermalProbe.nitro';

/**
 * The autolinked root object. Owns the five probes and reads them
 * together. Exposed to apps as `Vitals`.
 */
export interface NitroVitals extends HybridObject<{
  ios: 'swift';
  android: 'kotlin';
}> {
  /** See {@linkcode MemoryProbe}. */
  readonly memory: MemoryProbe;
  /** See {@linkcode ThermalProbe}. */
  readonly thermal: ThermalProbe;
  /** See {@linkcode StorageProbe}. */
  readonly storage: StorageProbe;
  /** See {@linkcode BatteryProbe}. */
  readonly battery: BatteryProbe;
  /** See {@linkcode NetworkProbe}. */
  readonly network: NetworkProbe;

  /**
   * Reads every probe now, on the calling thread.
   */
  snapshot(): VitalsSnapshot;

  /**
   * Reads every probe on a background thread. Use this before heavy
   * work so the storage query never blocks the JS thread.
   *
   * @param storagePath volume to measure; defaults as in
   * {@linkcode StorageProbe.snapshot}.
   */
  snapshotAsync(storagePath?: string): Promise<VitalsSnapshot>;
}
