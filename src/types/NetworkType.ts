/**
 * Transport of the default network in a {@linkcode NetworkSnapshot}.
 *
 * `unknown` means the OS has not reported a path yet (iOS, right after
 * launch) or the transport is something else (VPN-only, Bluetooth).
 * `none` means the OS reported that there is no usable network.
 */
export type NetworkType = 'wifi' | 'cellular' | 'ethernet' | 'none' | 'unknown';
