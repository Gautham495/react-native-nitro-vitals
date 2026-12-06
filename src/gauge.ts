import type { BatterySnapshot } from './types/BatterySnapshot';
import type { MemorySnapshot } from './types/MemorySnapshot';
import type { NetworkSnapshot } from './types/NetworkSnapshot';
import type { ProbeName } from './types/ProbeName';
import type { StorageSnapshot } from './types/StorageSnapshot';
import type { ThermalSnapshot } from './types/ThermalSnapshot';

/**
 * How much each probe counts toward a {@linkcode GaugeReading}. Any
 * positive numbers; they are scaled to sum to 1. A probe with no
 * weight (or 0) is not read at all.
 */
export interface GaugeWeights {
  memory?: number;
  thermal?: number;
  storage?: number;
  battery?: number;
  network?: number;
}

/**
 * Tuning for {@linkcode computeGauge}.
 */
export interface GaugeOptions {
  /**
   * Disk space the work you are gauging for will write. Storage scores
   * 1.0 at 1.5x this much free. Default 500MB.
   */
  storageNeedBytes?: number;
}

/**
 * The probe readings a gauge is computed from. Only the weighted
 * probes need to be present.
 */
export interface GaugeInputs {
  memory?: MemorySnapshot;
  thermal?: ThermalSnapshot;
  storage?: StorageSnapshot;
  battery?: BatterySnapshot;
  network?: NetworkSnapshot;
}

/**
 * A composed headroom score from {@linkcode computeGauge}.
 */
export interface GaugeReading {
  /**
   * 0 to 1. 1 means plenty of headroom, 0 means none. 1 when no
   * weighted probe could be scored.
   */
  score: number;
  /**
   * The probe costing the most score, after weighting. `undefined`
   * when nothing was scored.
   */
  worst?: ProbeName;
  /**
   * Unweighted 0 to 1 headroom per scored probe. A probe is missing
   * when it had no weight or its signal is unknown on this device.
   */
  breakdown: Partial<Record<ProbeName, number>>;
  /** Milliseconds since the Unix epoch. */
  timestamp: number;
}

const MB = 1024 * 1024;
const PROBES: ProbeName[] = [
  'memory',
  'thermal',
  'storage',
  'battery',
  'network',
];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * 1.0 with twice the low-memory threshold free, 0 with none free.
 */
export function scoreMemory(memory: MemorySnapshot): number {
  const threshold =
    memory.lowMemoryThresholdBytes > 0
      ? memory.lowMemoryThresholdBytes
      : 200 * MB;
  return clamp01(memory.availableBytes / (2 * threshold));
}

/**
 * nominal 1.0, fair 0.75, serious 0.35, critical 0. `undefined` when
 * the device does not report thermal state.
 */
export function scoreThermal(thermal: ThermalSnapshot): number | undefined {
  if (!thermal.isAvailable || thermal.state === undefined) return undefined;
  switch (thermal.state) {
    case 'nominal':
      return 1;
    case 'fair':
      return 0.75;
    case 'serious':
      return 0.35;
    case 'critical':
      return 0;
  }
}

/**
 * 1.0 with 1.5x `needBytes` free, 0 with none free.
 */
export function scoreStorage(
  storage: StorageSnapshot,
  needBytes: number
): number {
  const need = needBytes > 0 ? needBytes : 500 * MB;
  return clamp01(storage.availableBytes / (need * 1.5));
}

/**
 * 1.0 while charging. Otherwise the charge level, minus 0.3 in low
 * power mode. `undefined` when the level is unknown and not charging.
 */
export function scoreBattery(battery: BatterySnapshot): number | undefined {
  if (battery.isCharging) return 1;
  if (battery.level === undefined) return undefined;
  const penalty = battery.isLowPowerMode ? 0.3 : 0;
  return clamp01(battery.level - penalty);
}

/**
 * wifi/ethernet 1.0 (0.7 with data saving on), cellular 0.7 (0.5
 * metered, 0.3 with data saving on), none 0. `undefined` when the
 * transport is unknown.
 */
export function scoreNetwork(network: NetworkSnapshot): number | undefined {
  switch (network.type) {
    case 'unknown':
      return undefined;
    case 'none':
      return 0;
    case 'wifi':
    case 'ethernet':
      return network.isConstrained ? 0.7 : 1;
    case 'cellular':
      if (network.isConstrained) return 0.3;
      if (network.isExpensive) return 0.5;
      return 0.7;
  }
}

function scoreProbe(
  probe: ProbeName,
  inputs: GaugeInputs,
  storageNeedBytes: number
): number | undefined {
  switch (probe) {
    case 'memory':
      return inputs.memory === undefined
        ? undefined
        : scoreMemory(inputs.memory);
    case 'thermal':
      return inputs.thermal === undefined
        ? undefined
        : scoreThermal(inputs.thermal);
    case 'storage':
      return inputs.storage === undefined
        ? undefined
        : scoreStorage(inputs.storage, storageNeedBytes);
    case 'battery':
      return inputs.battery === undefined
        ? undefined
        : scoreBattery(inputs.battery);
    case 'network':
      return inputs.network === undefined
        ? undefined
        : scoreNetwork(inputs.network);
  }
}

/**
 * Combines probe readings into one weighted 0 to 1 score. Pure; no
 * native calls. Probes whose signal is unknown are left out and the
 * remaining weights are rescaled, so a missing signal neither helps
 * nor hurts the score.
 */
export function computeGauge(
  weights: GaugeWeights,
  inputs: GaugeInputs,
  options?: GaugeOptions
): GaugeReading {
  const storageNeedBytes =
    options === undefined || options.storageNeedBytes === undefined
      ? 500 * MB
      : options.storageNeedBytes;

  const scored: { probe: ProbeName; weight: number; headroom: number }[] = [];
  for (const probe of PROBES) {
    const weight = weights[probe];
    if (weight === undefined || !(weight > 0)) continue;
    const headroom = scoreProbe(probe, inputs, storageNeedBytes);
    if (headroom === undefined) continue;
    scored.push({ probe, weight, headroom });
  }

  const breakdown: Partial<Record<ProbeName, number>> = {};
  const totalWeight = scored.reduce((sum, entry) => sum + entry.weight, 0);
  if (totalWeight <= 0) {
    return { score: 1, worst: undefined, breakdown, timestamp: Date.now() };
  }

  let score = 0;
  let worst: ProbeName | undefined;
  let worstDeficit = 0;
  for (const entry of scored) {
    const share = entry.weight / totalWeight;
    score += entry.headroom * share;
    breakdown[entry.probe] = entry.headroom;
    const deficit = (1 - entry.headroom) * share;
    if (deficit > worstDeficit) {
      worstDeficit = deficit;
      worst = entry.probe;
    }
  }

  return { score: clamp01(score), worst, breakdown, timestamp: Date.now() };
}
