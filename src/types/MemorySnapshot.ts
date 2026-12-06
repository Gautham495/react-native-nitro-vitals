/**
 * A point-in-time memory reading from {@linkcode MemoryProbe.snapshot}.
 */
export interface MemorySnapshot {
  /**
   * Bytes this process can still allocate before the OS considers
   * memory low.
   *
   * - iOS: `os_proc_available_memory()`, the per-process budget
   *   before Jetsam. `0` means the process is at its limit.
   * - Android: system-wide `MemoryInfo.availMem - MemoryInfo.threshold`,
   *   clamped at 0. Android has no per-process native budget; the Java
   *   heap limit is deliberately not folded in, because native
   *   allocations (codecs, compression, Hermes) are not bound by it.
   */
  availableBytes: number;
  /**
   * The OS signalled memory pressure, or {@linkcode availableBytes}
   * is under {@linkcode lowMemoryThresholdBytes}.
   */
  isLow: boolean;
  /**
   * Heuristic: critical pressure event (iOS), or available memory
   * below half the low threshold.
   */
  isCritical: boolean;
  /**
   * - iOS: 5% of physical memory (a library heuristic; iOS publishes
   *   no per-app low-memory number).
   * - Android: `MemoryInfo.threshold`, where the system starts killing
   *   background processes.
   */
  lowMemoryThresholdBytes: number;
}
