import { evaluateBudget } from './budget';
import type { Budget, Verdict } from './budget';
import { computeGauge } from './gauge';
import type {
  GaugeInputs,
  GaugeOptions,
  GaugeReading,
  GaugeWeights,
} from './gauge';
import { nativeVitals } from './native';
import * as presets from './presets';
import type { VitalsSnapshot } from './types/VitalsSnapshot';

function isWeighted(weight: number | undefined): boolean {
  return weight !== undefined && weight > 0;
}

/**
 * Reads only the probes that carry weight, on the calling thread.
 */
export function readGaugeInputs(weights: GaugeWeights): GaugeInputs {
  const inputs: GaugeInputs = {};
  if (isWeighted(weights.memory))
    inputs.memory = nativeVitals.memory.snapshot();
  if (isWeighted(weights.thermal))
    inputs.thermal = nativeVitals.thermal.snapshot();
  if (isWeighted(weights.storage))
    inputs.storage = nativeVitals.storage.snapshot();
  if (isWeighted(weights.battery))
    inputs.battery = nativeVitals.battery.snapshot();
  if (isWeighted(weights.network))
    inputs.network = nativeVitals.network.snapshot();
  return inputs;
}

/**
 * Device pressure signals.
 *
 * ```ts
 * Vitals.thermal.snapshot()                     // one probe, sync
 * Vitals.snapshot()                             // all probes, sync
 * const verdict = await Vitals.canRun(budget)   // gate before heavy work
 * Vitals.gauge({ memory: 1, thermal: 1 }).read() // 0..1 headroom
 * ```
 */
export const Vitals = {
  memory: nativeVitals.memory,
  thermal: nativeVitals.thermal,
  storage: nativeVitals.storage,
  battery: nativeVitals.battery,
  network: nativeVitals.network,

  /**
   * Reads every probe now, on the JS thread.
   */
  snapshot(): VitalsSnapshot {
    return nativeVitals.snapshot();
  },

  /**
   * Reads every probe off the JS thread, then checks `budget`.
   * A signal the device cannot provide never fails the check.
   */
  async canRun(budget: Budget): Promise<Verdict> {
    const storagePath =
      budget.storage === undefined ? undefined : budget.storage.path;
    const readings = await nativeVitals.snapshotAsync(storagePath);
    return evaluateBudget(budget, readings);
  },

  /**
   * A weighted 0 to 1 headroom score. `read()` is synchronous and
   * reads only the probes that have a weight.
   */
  gauge(weights: GaugeWeights, options?: GaugeOptions) {
    return {
      read(): GaugeReading {
        return computeGauge(weights, readGaugeInputs(weights), options);
      },
    };
  },

  presets,
};
