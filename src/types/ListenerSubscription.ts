/**
 * Handle returned by every probe's `subscribe(...)`, for example
 * {@linkcode ThermalProbe.subscribe}.
 */
export interface ListenerSubscription {
  /**
   * Stops future emissions to the listener owned by this subscription.
   * An emission that is already in flight may still arrive.
   */
  remove: () => void;
}
