/**
 * Name of one probe. Used as the key in a {@linkcode Verdict} and a
 * {@linkcode GaugeReading}. TypeScript-only; it never crosses into
 * native code.
 */
export type ProbeName =
  'memory' | 'thermal' | 'storage' | 'battery' | 'network';
