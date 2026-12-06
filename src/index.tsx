export { Vitals } from './Vitals';
export { evaluateBudget } from './budget';
export { computeGauge } from './gauge';
export { useVitals } from './hooks/useVitals';
export { useVitalsGauge } from './hooks/useVitalsGauge';

export type {
  Budget,
  MemoryBudget,
  StorageBudget,
  ThermalBudget,
  NetworkBudget,
  BatteryBudget,
  Verdict,
} from './budget';
export type {
  GaugeWeights,
  GaugeOptions,
  GaugeInputs,
  GaugeReading,
} from './gauge';
export type {
  CompressionOptions,
  UploadOptions,
  RecordingOptions,
} from './presets';
export type { VitalsHookOptions } from './hooks/subscribeToProbes';
export type { VitalsGaugeHookOptions } from './hooks/useVitalsGauge';

export type { NitroVitals } from './specs/NitroVitals.nitro';
export type { MemoryProbe } from './specs/MemoryProbe.nitro';
export type { ThermalProbe } from './specs/ThermalProbe.nitro';
export type { StorageProbe } from './specs/StorageProbe.nitro';
export type { BatteryProbe } from './specs/BatteryProbe.nitro';
export type { NetworkProbe } from './specs/NetworkProbe.nitro';

export type { VitalsSnapshot } from './types/VitalsSnapshot';
export type { MemorySnapshot } from './types/MemorySnapshot';
export type { ThermalSnapshot } from './types/ThermalSnapshot';
export type { StorageSnapshot } from './types/StorageSnapshot';
export type { BatterySnapshot } from './types/BatterySnapshot';
export type { NetworkSnapshot } from './types/NetworkSnapshot';
export type { ThermalState } from './types/ThermalState';
export type { NetworkType } from './types/NetworkType';
export type { KillReason } from './types/KillReason';
export type { ProbeName } from './types/ProbeName';
export type { ListenerSubscription } from './types/ListenerSubscription';
