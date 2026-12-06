import type { ThermalState } from './ThermalState';

/**
 * A point-in-time thermal reading from {@linkcode ThermalProbe.snapshot}.
 */
export interface ThermalSnapshot {
  /**
   * Normalized {@linkcode ThermalState}. `undefined` when the OS does
   * not expose thermal status (Android below API 29).
   */
  state?: ThermalState;
  /**
   * `false` on Android below API 29. Always `true` on iOS.
   */
  isAvailable: boolean;
  /**
   * Android API 30+ only: `PowerManager.getThermalHeadroom(0)`, where
   * `1.0` is the SEVERE throttling threshold and values can exceed 1.
   * Refreshed at most once per second (the OS returns NaN if polled
   * faster). `undefined` on iOS, on older Android, and when the device
   * does not support it.
   */
  headroom?: number;
}
