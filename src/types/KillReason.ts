/**
 * Why the previous instance of this app process died, as returned by
 * {@linkcode MemoryProbe.lastKillReason}.
 *
 * - `oom`: the low-memory killer took the process.
 * - `crash`: the app's own fault (Java/native crash, ANR).
 * - `user`: the user or the app itself ended it.
 * - `system`: killed by the system for another reason.
 * - `unknown`: a reason was recorded but does not fit the above.
 */
export type KillReason = 'oom' | 'crash' | 'user' | 'system' | 'unknown';
