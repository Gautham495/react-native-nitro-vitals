import { NitroModules } from 'react-native-nitro-modules';
import type { NitroVitals } from './specs/NitroVitals.nitro';

/**
 * The one native root instance. Everything in this package shares it,
 * so native observers are registered once.
 */
export const nativeVitals =
  NitroModules.createHybridObject<NitroVitals>('NitroVitals');
