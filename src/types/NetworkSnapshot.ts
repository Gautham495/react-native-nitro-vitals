import type { NetworkType } from './NetworkType';

/**
 * A point-in-time network reading from {@linkcode NetworkProbe.snapshot}.
 */
export interface NetworkSnapshot {
  /**
   * The {@linkcode NetworkType} of the default network.
   */
  type: NetworkType;
  /**
   * The connection is metered.
   *
   * - iOS: `NWPath.isExpensive` (cellular, personal hotspot).
   * - Android: the network lacks `NET_CAPABILITY_NOT_METERED`.
   */
  isExpensive: boolean;
  /**
   * The user asked apps to use less data.
   *
   * - iOS: `NWPath.isConstrained` (Low Data Mode).
   * - Android: Data Saver is on for this app
   *   (`RESTRICT_BACKGROUND_STATUS_ENABLED`).
   */
  isConstrained: boolean;
}
