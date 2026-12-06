import { nativeVitals } from '../native';

/**
 * Options shared by {@linkcode useVitals} and {@linkcode useVitalsGauge}.
 */
export interface VitalsHookOptions {
  /**
   * Also refresh on a timer, in milliseconds. Storage has no change
   * events on either platform, and Android 14+ sends no memory events
   * to a foreground app, so set this (2000 to 5000 is reasonable) when
   * the screen shows those values. Default: no polling.
   */
  pollIntervalMs?: number;
}

/**
 * Calls `onChange` whenever any probe emits, and on the optional
 * timer. Returns a cleanup function.
 */
export function subscribeToProbes(
  onChange: () => void,
  options?: VitalsHookOptions
): () => void {
  const subscriptions = [
    nativeVitals.memory.subscribe(onChange),
    nativeVitals.thermal.subscribe(onChange),
    nativeVitals.battery.subscribe(onChange),
    nativeVitals.network.subscribe(onChange),
  ];

  let timer: ReturnType<typeof setInterval> | undefined;
  const pollIntervalMs =
    options === undefined ? undefined : options.pollIntervalMs;
  if (pollIntervalMs !== undefined && pollIntervalMs > 0) {
    timer = setInterval(onChange, pollIntervalMs);
  }

  return () => {
    for (const subscription of subscriptions) subscription.remove();
    if (timer !== undefined) clearInterval(timer);
  };
}
