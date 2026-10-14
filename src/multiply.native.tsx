import { NitroModules } from 'react-native-nitro-modules';
import type { NitroVitals } from './NitroVitals.nitro';

const NitroVitalsHybridObject =
  NitroModules.createHybridObject<NitroVitals>('NitroVitals');

export function multiply(a: number, b: number): number {
  return NitroVitalsHybridObject.multiply(a, b);
}
