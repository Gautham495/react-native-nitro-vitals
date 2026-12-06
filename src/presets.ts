import type { Budget } from './budget';

const MB = 1024 * 1024;

/**
 * Input for {@linkcode compression}.
 */
export interface CompressionOptions {
  /** Size of the file about to be compressed, in bytes. */
  inputSize: number;
  /**
   * Set `true` only if your compressor reads the whole input into
   * memory. Streaming encoders (AVAssetWriter, MediaCodec, zlib
   * streams) do not. Default `false`.
   */
  loadsInputIntoMemory?: boolean;
  /**
   * Working memory of a streaming compressor. Default 64MB, a
   * conservative guess; measure your own.
   */
  workingSetBytes?: number;
}

/**
 * Budget for compressing a file next to the original.
 *
 * Assumes the output can be as large as the input (plus 10%), that the
 * input stays on disk until the output is complete, and that starting
 * heavy CPU work on a device hotter than `fair` is not worth it.
 * These are starting points, not measurements. Tune them.
 */
export function compression(options: CompressionOptions): Budget {
  const workingSet =
    options.workingSetBytes === undefined ? 64 * MB : options.workingSetBytes;
  const memoryNeed =
    options.loadsInputIntoMemory === true
      ? Math.ceil(options.inputSize * 1.5)
      : workingSet;
  return {
    memory: { needBytes: memoryNeed, safetyMargin: 1.2 },
    storage: { needBytes: Math.ceil(options.inputSize * 1.1) },
    thermal: { max: 'fair' },
  };
}

/**
 * Input for {@linkcode upload}.
 */
export interface UploadOptions {
  /** Bytes per multipart chunk. Default 6MB. */
  chunkSize?: number;
  /** Chunks in flight at once. Default 3. */
  parallelism?: number;
  /** Refuse metered connections. Default `false`. */
  wifiOnly?: boolean;
}

/**
 * Budget for a chunked upload.
 *
 * Assumes roughly two buffers per in-flight chunk and that uploads
 * should pause once the device reaches `critical`. A heuristic; an
 * uploader that streams from disk needs less memory than this.
 */
export function upload(options?: UploadOptions): Budget {
  const chunkSize =
    options === undefined || options.chunkSize === undefined
      ? 6 * MB
      : options.chunkSize;
  const parallelism =
    options === undefined || options.parallelism === undefined
      ? 3
      : options.parallelism;
  const wifiOnly = options !== undefined && options.wifiOnly === true;
  return {
    memory: { needBytes: chunkSize * parallelism * 2, safetyMargin: 1.2 },
    thermal: { max: 'serious' },
    network: { requireConnection: true, notMetered: wifiOnly },
  };
}

/**
 * Input for {@linkcode recording}.
 */
export interface RecordingOptions {
  /** Expected length of the recording, in milliseconds. */
  estimatedDurationMs: number;
  /**
   * Bytes written per second. Default 16KB/s (128 kbps audio).
   * 16-bit 44.1 kHz stereo WAV is about 176KB/s.
   */
  bytesPerSecond?: number;
}

/**
 * Budget for starting a long recording that streams to disk.
 *
 * Memory need is a fixed 32MB working set (a guess). Storage is the
 * expected file size plus 20%. Thermal allows `serious` because the
 * recording is the thing the user asked for.
 */
export function recording(options: RecordingOptions): Budget {
  const bytesPerSecond =
    options.bytesPerSecond === undefined ? 16 * 1024 : options.bytesPerSecond;
  const seconds = options.estimatedDurationMs / 1000;
  return {
    memory: { needBytes: 32 * MB, safetyMargin: 1.5 },
    storage: {
      needBytes: Math.ceil(seconds * bytesPerSecond),
      safetyMargin: 1.2,
    },
    thermal: { max: 'serious' },
    battery: { minLevel: 0.1, orCharging: true },
  };
}
