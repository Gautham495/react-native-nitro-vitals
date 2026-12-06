<a href="https://gauthamvijay.com">
  <picture>
    <img alt="react-native-nitro-vitals" src="./docs/img/banner.png" />
  </picture>
</a>

# react-native-nitro-vitals

Device pressure signals for React Native: memory, thermal, storage,
battery and network. Nitro-backed. iOS + Android. One API to check
whether the device can take heavy work before you start it.

> **Status:** Android is built and running (verified on an API 37
> emulator: all five probes, budgets, gauge and hooks). iOS has not
> been built yet. See [Status by platform](#status-by-platform).

## 🎥 Demo

<table>
  <tr>
    <th align="center">🍏 iOS Demo</th>
    <th align="center">🤖 Android Demo</th>
  </tr>
  <tr>
    <td align="center">
    <img src="./docs/img/iOS.png" width="300" alt="Demo image" />
    </td>
     <td align="center">
    <img src="./docs/img/android.png" width="300" alt="Demo image" />
    </td>
  </tr>
</table>

## What it does

An app that records, compresses and uploads large files fails in a
few predictable ways:

- the OS kills the process for using too much memory
- the device overheats and the CPU is throttled mid-job
- the disk fills up halfway through writing the output
- an upload runs on a metered connection the user did not expect

iOS and Android both expose the signals that predict these.
`react-native-nitro-vitals` reads them through one API, so you can
check before you start (`canRun`) and keep watching while you work
(`subscribe`, `gauge`).

It is a sensor. It never pauses, cancels or retries anything for you.

## Signals

| Probe       | iOS                                                            | Android                                                           |
| ----------- | -------------------------------------------------------------- | ----------------------------------------------------------------- |
| **memory**  | `os_proc_available_memory()` + memory-pressure dispatch source | `ActivityManager.MemoryInfo` + `onTrimMemory`                     |
| **thermal** | `ProcessInfo.thermalState` + change notification               | `PowerManager.getCurrentThermalStatus()` + `getThermalHeadroom()` |
| **storage** | `volumeAvailableCapacityForImportantUsage`                     | `StorageManager.getAllocatableBytes()` + `allocateBytes()`        |
| **battery** | `UIDevice` battery level/state + Low Power Mode                | `BatteryManager` + Battery Saver                                  |
| **network** | `NWPathMonitor` (`isExpensive`, `isConstrained`)               | `ConnectivityManager` + `NetworkCapabilities` + Data Saver        |

Readings are normalized to shared types. Where a platform cannot
provide a value it is `undefined`, never a made-up number.

## Status by platform

| Platform        | Probes | Change events                     | Notes                                                                                |
| --------------- | ------ | --------------------------------- | ------------------------------------------------------------------------------------ |
| **iOS**         | 5 of 5 | memory, thermal, battery, network | Not yet built or run. `lastKillReason()` is always `undefined`.                      |
| **Android 8+**  | 5 of 5 | thermal (10+), battery, network   | Built and run on an API 37 emulator. Thermal needs Android 10 (API 29).              |
| **Android 11+** | 5 of 5 | same                              | Adds `lastKillReason()` and thermal headroom (API 30).                               |
| **Android 14+** | 5 of 5 | same                              | The OS no longer sends memory-pressure events to foreground apps. Poll `snapshot()`. |

Storage has no change events on either platform. Read it when you
need it.

## Install

```bash
yarn add react-native-nitro-vitals react-native-nitro-modules
cd ios && pod install
```

Requires:

- React Native 0.75 or newer (Nitro's minimum)
- `react-native-nitro-modules` (a 0.x release; Nitro 1.0 changes
  `nitro.json` and autolinking and is not supported yet)
- Android `minSdkVersion` 26 or higher. A lower value fails the build
  at manifest merge, on purpose.
- iOS: whatever your React Native version requires (the APIs used
  need iOS 13)

The storage probe uses a disk-space API that Apple requires a reason
for. The pod ships a `PrivacyInfo.xcprivacy` declaring it (reason
`E174.1`). If your app's own privacy manifest lists accessed APIs,
add `NSPrivacyAccessedAPICategoryDiskSpace` with `E174.1` there too.

## Quick start

### Check before heavy work

```typescript
import { Vitals } from 'react-native-nitro-vitals';

const verdict = await Vitals.canRun(
  Vitals.presets.compression({ inputSize: fileSizeInBytes })
);

if (!verdict.ok) {
  console.warn('Skipping compression', verdict.reasons);
  // e.g. { storage: 'needed 220MB, had 90MB' }
  return uploadOriginal(path);
}

await compress(path);
```

`canRun` reads every probe off the JS thread. A signal the device
cannot provide (thermal on Android 9, battery on the Simulator)
never fails a check.

### React while work is running

```typescript
import { Vitals } from 'react-native-nitro-vitals';

const subscription = Vitals.thermal.subscribe((snapshot) => {
  if (snapshot.state === 'critical') {
    uploader.pause();
  } else if (snapshot.state === 'nominal' || snapshot.state === 'fair') {
    uploader.resume();
  }
});

// later
subscription.remove();
```

Between chunks, a synchronous read is cheap:

```typescript
if (Vitals.memory.snapshot().isLow) {
  uploader.pause();
}
```

### A single headroom score

```typescript
import { useVitalsGauge } from 'react-native-nitro-vitals'

function UploadStatus() {
  const { score, worst } = useVitalsGauge(
    { memory: 0.5, thermal: 0.3, network: 0.2 },
    { pollIntervalMs: 3000 }
  )
  if (score < 0.3) {
    return <Text>Uploads paused ({worst})</Text>
  }
  return null
}
```

### Free up disk space first (Android)

```typescript
const ok = await Vitals.storage.reserve(estimatedOutputBytes);
if (!ok) {
  return showNotEnoughSpace();
}
```

On Android this asks the system to clear other apps' caches until
that much space is free. It is not a lock: another app can take the
space before you write. On iOS there is no such API, so it only
reports whether the space is free right now.

## API

### Probes

Each probe has `isAvailable`, a synchronous `snapshot()`, and (except
storage) `subscribe(listener)` which returns `{ remove() }`.

```typescript
Vitals.memory.snapshot()
// { availableBytes, isLow, isCritical, lowMemoryThresholdBytes }

Vitals.thermal.snapshot()
// { state?: 'nominal' | 'fair' | 'serious' | 'critical', isAvailable, headroom? }

Vitals.storage.snapshot(path?)
// { availableBytes, path }

Vitals.battery.snapshot()
// { level?: number, isCharging, isLowPowerMode }

Vitals.network.snapshot()
// { type: 'wifi' | 'cellular' | 'ethernet' | 'none' | 'unknown', isExpensive, isConstrained }

Vitals.snapshot()
// { memory, thermal, storage, battery, network, timestamp }
```

What `memory.availableBytes` means differs by platform:

- **iOS:** this process's remaining budget before the OS kills it.
- **Android:** system-wide free memory above the level where the
  system starts killing background processes. Android has no
  per-process budget for native memory.

Platform-specific members:

```typescript
Vitals.memory.lastKillReason()
// Android 11+: 'oom' | 'crash' | 'user' | 'system' | 'unknown' | undefined
// iOS: always undefined

Vitals.thermal.snapshot().headroom
// Android 11+: 0 = cool, 1.0 = severe throttling. undefined elsewhere.

await Vitals.storage.reserve(bytes, path?)
```

### Budgets

```typescript
const verdict = await Vitals.canRun({
  memory: { needBytes: 200 * MB, safetyMargin: 1.5 },
  storage: { needBytes: 200 * MB, path: outputDir },
  thermal: { max: 'fair' },
  network: { requireConnection: true, notMetered: true },
  battery: { minLevel: 0.15, orCharging: true },
});
// { ok, failed: ['storage'], reasons: { storage: '...' }, readings }
```

Only the probes you list are checked. `evaluateBudget(budget, snapshot)`
is the same check as a pure function, if you already have a snapshot.

### Presets

```typescript
Vitals.presets.compression({ inputSize, loadsInputIntoMemory?, workingSetBytes? })
Vitals.presets.upload({ chunkSize?, parallelism?, wifiOnly? })
Vitals.presets.recording({ estimatedDurationMs, bytesPerSecond? })
```

Presets are plain functions in `src/presets.ts` that return a budget.
Their numbers are stated assumptions, not measurements of your
pipeline. Read them and adjust.

### Gauge

```typescript
const gauge = Vitals.gauge({ memory: 0.5, thermal: 0.3, storage: 0.2 });
const { score, worst, breakdown } = gauge.read();
```

`read()` is synchronous and reads only the probes that have a weight.
Weights are scaled to sum to 1. Each probe is scored from 0 (no
headroom) to 1:

- **memory:** 1.0 with twice the low-memory threshold free, 0 with none.
- **thermal:** nominal 1.0, fair 0.75, serious 0.35, critical 0.
- **storage:** 1.0 with 1.5x `storageNeedBytes` free (default 500MB).
- **battery:** 1.0 while charging; otherwise the level, minus 0.3 in
  low power mode.
- **network:** wifi/ethernet 1.0, cellular 0.7, metered cellular 0.5,
  data saving on 0.3 (0.7 on wifi), no network 0.

A probe whose value is unknown is left out and the other weights are
rescaled. These curves are this library's choices. If you want
different ones, use `snapshot()` and score it yourself.

### Hooks

```typescript
const vitals = useVitals({ pollIntervalMs: 3000 });
const reading = useVitalsGauge({ memory: 1, thermal: 1 });
```

Both re-render on thermal, battery, network and memory-pressure
events. Set `pollIntervalMs` when the screen shows storage or memory
values, since those have no reliable change events.

## What it does NOT do

- **Act for you.** No auto-pause, no retries. You decide what a
  reading means for your app.
- **CPU load.** Momentary CPU percentage is noisy and says little
  about whether work will complete. Thermal state is the signal the
  OS itself throttles on.
- **History.** No ring buffer. Subscribe and store what you need.
- **Static device info.** Total RAM, model and OS version belong to
  `react-native-device-info`.
- **Guarantee anything.** Readings are advisory and change the moment
  after you read them. A passing `canRun` lowers the odds of a crash;
  it does not remove them.

## Comparison to alternatives

|                                | `react-native-device-info` | `@react-native-community/netinfo` | `react-native-nitro-vitals` |
| ------------------------------ | -------------------------- | --------------------------------- | --------------------------- |
| Memory headroom before OS kill | used/total only            | no                                | yes                         |
| Thermal state                  | no                         | no                                | yes                         |
| Free disk space                | yes                        | no                                | yes                         |
| Ask OS to free disk (Android)  | no                         | no                                | yes                         |
| Battery level / power saving   | yes                        | no                                | yes                         |
| Network type / metered         | no                         | yes                               | yes                         |
| Budget check with reasons      | no                         | no                                | yes                         |
| Composed headroom score        | no                         | no                                | yes                         |

The first two columns are from those libraries' documentation at the
time of writing; check them for current capabilities. If you only
need one of these signals, the dedicated library may be all you need.

## Example app

`example/` shows every probe live, the composed gauge, and the
`canRun` presets. It uses `lucide-react-native` for icons:

```bash
cd example
npm install lucide-react-native react-native-svg
npm run android
```

On an emulator, thermal often reads `fair` while idle: emulators
report a high thermal headroom value with no real sensor behind it.
Judge thermal behaviour on a physical device.

## Roadmap

- Build and verify iOS.
- Verify on physical devices, including a low-memory Android phone
  and a thermally loaded iPhone.
- Expo config plugin.
- Nitro 1.0 support.

## Reference material

- iOS: [`os_proc_available_memory`](https://developer.apple.com/documentation/os/os_proc_available_memory)
- iOS: [Profile and optimize your game's memory (WWDC22)](https://developer.apple.com/videos/play/wwdc2022/10106/)
- Android: [Manage your app's memory](https://developer.android.com/training/articles/memory)
- Android: [`ComponentCallbacks2`](https://developer.android.com/reference/android/content/ComponentCallbacks2)
- Android: [Thermal API](https://developer.android.com/games/optimize/adpf/thermal)
- Android: [`StorageManager`](https://developer.android.com/reference/android/os/storage/StorageManager)
- Nitro: [nitro.margelo.com](https://nitro.margelo.com)

## 🪪 License

MIT © [**Gautham Vijayan**](https://gauthamvijay.com)

---

Made with ❤️ and [**Nitro Modules**](https://nitro.margelo.com)
