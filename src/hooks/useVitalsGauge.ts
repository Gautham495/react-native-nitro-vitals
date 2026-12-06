import { useEffect, useState } from 'react';
import { computeGauge } from '../gauge';
import type { GaugeOptions, GaugeReading, GaugeWeights } from '../gauge';
import { readGaugeInputs } from '../Vitals';
import { subscribeToProbes } from './subscribeToProbes';
import type { VitalsHookOptions } from './subscribeToProbes';

/**
 * Options for {@linkcode useVitalsGauge}.
 */
export interface VitalsGaugeHookOptions
  extends VitalsHookOptions, GaugeOptions {}

/**
 * A live weighted headroom score. Weights may be passed inline; the
 * hook compares their values, not the object identity.
 *
 * ```tsx
 * const { score, worst } = useVitalsGauge({ memory: 0.6, thermal: 0.4 })
 * ```
 */
export function useVitalsGauge(
  weights: GaugeWeights,
  options?: VitalsGaugeHookOptions
): GaugeReading {
  const { memory, thermal, storage, battery, network } = weights;
  const pollIntervalMs =
    options === undefined ? undefined : options.pollIntervalMs;
  const storageNeedBytes =
    options === undefined ? undefined : options.storageNeedBytes;

  const read = (): GaugeReading => {
    const stableWeights = { memory, thermal, storage, battery, network };
    return computeGauge(stableWeights, readGaugeInputs(stableWeights), {
      storageNeedBytes,
    });
  };

  const [reading, setReading] = useState<GaugeReading>(read);

  useEffect(() => {
    const refresh = () => setReading(read());
    refresh();
    return subscribeToProbes(refresh, { pollIntervalMs });
    // `read` closes over exactly the values listed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    memory,
    thermal,
    storage,
    battery,
    network,
    pollIntervalMs,
    storageNeedBytes,
  ]);

  return reading;
}
