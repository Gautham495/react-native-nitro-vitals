/**
 * A point-in-time battery reading from {@linkcode BatteryProbe.snapshot}.
 */
export interface BatterySnapshot {
  /**
   * Charge from 0 to 1. `undefined` when unknown: the iOS Simulator,
   * the first read after launch on iOS, or a device without a gauge.
   */
  level?: number;
  /**
   * Plugged in and charging, or full.
   */
  isCharging: boolean;
  /**
   * iOS Low Power Mode, or Android Battery Saver.
   */
  isLowPowerMode: boolean;
}
