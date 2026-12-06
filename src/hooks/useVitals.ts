import { useEffect, useState } from 'react';
import { nativeVitals } from '../native';
import type { VitalsSnapshot } from '../types/VitalsSnapshot';
import { subscribeToProbes } from './subscribeToProbes';
import type { VitalsHookOptions } from './subscribeToProbes';

/**
 * Live readings from every probe. Re-renders when thermal, battery,
 * network or memory pressure changes, and on `pollIntervalMs` if set.
 *
 * ```tsx
 * const { thermal, memory } = useVitals({ pollIntervalMs: 3000 })
 * ```
 */
export function useVitals(options?: VitalsHookOptions): VitalsSnapshot {
  const [snapshot, setSnapshot] = useState<VitalsSnapshot>(() =>
    nativeVitals.snapshot()
  );
  const pollIntervalMs =
    options === undefined ? undefined : options.pollIntervalMs;

  useEffect(() => {
    const refresh = () => setSnapshot(nativeVitals.snapshot());
    refresh();
    return subscribeToProbes(refresh, { pollIntervalMs });
  }, [pollIntervalMs]);

  return snapshot;
}
