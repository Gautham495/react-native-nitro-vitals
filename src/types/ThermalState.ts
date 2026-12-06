/**
 * Normalized thermal level of the device, as reported in a
 * {@linkcode ThermalSnapshot}.
 *
 * - iOS: `ProcessInfo.thermalState` maps 1:1.
 * - Android: `PowerManager.getCurrentThermalStatus()` collapses
 *   NONE → `nominal`, LIGHT → `fair`, MODERATE/SEVERE → `serious`,
 *   CRITICAL/EMERGENCY/SHUTDOWN → `critical`.
 */
export type ThermalState = 'nominal' | 'fair' | 'serious' | 'critical';
