import type { ProbeName } from './types/ProbeName';
import type { ThermalState } from './types/ThermalState';
import type { VitalsSnapshot } from './types/VitalsSnapshot';

/**
 * Memory an operation needs, for {@linkcode Budget.memory}.
 */
export interface MemoryBudget {
  needBytes: number;
  /**
   * Multiplier on `needBytes`. `1.5` insists on 50% spare. Default 1.
   */
  safetyMargin?: number;
}

/**
 * Disk space an operation needs, for {@linkcode Budget.storage}.
 */
export interface StorageBudget {
  needBytes: number;
  /**
   * Multiplier on `needBytes`. Default 1.
   */
  safetyMargin?: number;
  /**
   * Volume to measure. Defaults to the temp/cache directory.
   */
  path?: string;
}

/**
 * Hottest acceptable device state, for {@linkcode Budget.thermal}.
 */
export interface ThermalBudget {
  /**
   * Fail when the device is hotter than this.
   */
  max: ThermalState;
}

/**
 * Network conditions an operation needs, for {@linkcode Budget.network}.
 */
export interface NetworkBudget {
  /** Fail when the OS reports no network. */
  requireConnection?: boolean;
  /** Fail on a metered connection. */
  notMetered?: boolean;
  /** Fail when Low Data Mode / Data Saver is on. */
  notConstrained?: boolean;
}

/**
 * Battery conditions an operation needs, for {@linkcode Budget.battery}.
 */
export interface BatteryBudget {
  /** Minimum charge, 0 to 1. */
  minLevel?: number;
  /** Forgive a low charge while the device is charging. */
  orCharging?: boolean;
  /** Fail when Low Power Mode / Battery Saver is on. */
  refuseInLowPower?: boolean;
}

/**
 * What an operation needs from the device. Only the probes you list
 * are checked. Passed to `Vitals.canRun` or {@linkcode evaluateBudget}.
 */
export interface Budget {
  memory?: MemoryBudget;
  storage?: StorageBudget;
  thermal?: ThermalBudget;
  network?: NetworkBudget;
  battery?: BatteryBudget;
}

/**
 * The result of checking a {@linkcode Budget}.
 */
export interface Verdict {
  ok: boolean;
  /** Probes whose constraint failed, in a stable order. */
  failed: ProbeName[];
  /** One human-readable sentence per failed probe, fit for logs. */
  reasons: Partial<Record<ProbeName, string>>;
  /** The readings the verdict was computed from. */
  readings: VitalsSnapshot;
}

const THERMAL_RANK: Record<ThermalState, number> = {
  nominal: 0,
  fair: 1,
  serious: 2,
  critical: 3,
};

const KB = 1024;
const MB = 1024 * KB;
const GB = 1024 * MB;

function formatBytes(bytes: number): string {
  if (bytes >= GB) return `${(bytes / GB).toFixed(1)}GB`;
  if (bytes >= MB) return `${Math.round(bytes / MB)}MB`;
  return `${Math.round(bytes / KB)}KB`;
}

function requiredBytes(needBytes: number, safetyMargin: number | undefined) {
  const margin = safetyMargin === undefined ? 1 : safetyMargin;
  if (!Number.isFinite(needBytes) || needBytes < 0) {
    throw new Error(
      `Budget: needBytes must be a number >= 0, got ${needBytes}`
    );
  }
  if (!Number.isFinite(margin) || margin <= 0) {
    throw new Error(`Budget: safetyMargin must be a number > 0, got ${margin}`);
  }
  return needBytes * margin;
}

/**
 * Checks `budget` against `readings`. Pure; no native calls.
 *
 * A signal the device cannot provide never fails a budget: thermal
 * where it is unavailable, an unknown battery level, and an `unknown`
 * network type all pass.
 *
 * @throws if a `needBytes` or `safetyMargin` is not a usable number.
 */
export function evaluateBudget(
  budget: Budget,
  readings: VitalsSnapshot
): Verdict {
  const failed: ProbeName[] = [];
  const reasons: Partial<Record<ProbeName, string>> = {};
  const fail = (probe: ProbeName, reason: string) => {
    failed.push(probe);
    reasons[probe] = reason;
  };

  if (budget.memory !== undefined) {
    const required = requiredBytes(
      budget.memory.needBytes,
      budget.memory.safetyMargin
    );
    const available = readings.memory.availableBytes;
    if (available < required) {
      fail(
        'memory',
        `needed ${formatBytes(required)}, had ${formatBytes(available)}`
      );
    }
  }

  if (budget.thermal !== undefined) {
    const state = readings.thermal.state;
    if (readings.thermal.isAvailable && state !== undefined) {
      if (THERMAL_RANK[state] > THERMAL_RANK[budget.thermal.max]) {
        fail('thermal', `state is '${state}', max is '${budget.thermal.max}'`);
      }
    }
  }

  if (budget.storage !== undefined) {
    const required = requiredBytes(
      budget.storage.needBytes,
      budget.storage.safetyMargin
    );
    const available = readings.storage.availableBytes;
    if (available < required) {
      fail(
        'storage',
        `needed ${formatBytes(required)}, had ${formatBytes(available)}`
      );
    }
  }

  if (budget.battery !== undefined) {
    const { minLevel, orCharging, refuseInLowPower } = budget.battery;
    const { level, isCharging, isLowPowerMode } = readings.battery;
    if (refuseInLowPower === true && isLowPowerMode) {
      fail('battery', 'low power mode is on');
    } else if (
      minLevel !== undefined &&
      level !== undefined &&
      level < minLevel
    ) {
      const forgiven = orCharging === true && isCharging;
      if (!forgiven) {
        fail(
          'battery',
          `level ${Math.round(level * 100)}% is below ${Math.round(minLevel * 100)}%`
        );
      }
    }
  }

  if (budget.network !== undefined) {
    const { requireConnection, notMetered, notConstrained } = budget.network;
    const { type, isExpensive, isConstrained } = readings.network;
    if (requireConnection === true && type === 'none') {
      fail('network', 'no network connection');
    } else if (notMetered === true && isExpensive) {
      fail('network', 'connection is metered');
    } else if (notConstrained === true && isConstrained) {
      fail('network', 'data saving mode is on');
    }
  }

  return { ok: failed.length === 0, failed, reasons, readings };
}
