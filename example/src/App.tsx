import { useEffect, useRef, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  BatteryMedium,
  Check,
  Gauge,
  HardDrive,
  ListChecks,
  MemoryStick,
  ScrollText,
  Thermometer,
  Wifi,
  X,
} from 'lucide-react-native';
import { Vitals, useVitals, useVitalsGauge } from 'react-native-nitro-vitals';
import type { Budget, ThermalState, Verdict } from 'react-native-nitro-vitals';

const MB = 1024 * 1024;
const GB = 1024 * MB;

const color = {
  page: '#f6f5f2',
  card: '#ffffff',
  border: '#e4e2dc',
  ink: '#1c1b19',
  muted: '#6f6c66',
  faint: '#a3a09a',
  track: '#ecebe6',
  good: '#2f7d4f',
  warn: '#b7791f',
  bad: '#b3372c',
  goodSoft: '#e6f2ea',
  warnSoft: '#f8efdc',
  badSoft: '#f7e4e1',
};

type Tone = 'good' | 'warn' | 'bad' | 'neutral';
type IconType = ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

function toneColor(tone: Tone): string {
  if (tone === 'good') return color.good;
  if (tone === 'warn') return color.warn;
  if (tone === 'bad') return color.bad;
  return color.muted;
}

function toneSoft(tone: Tone): string {
  if (tone === 'good') return color.goodSoft;
  if (tone === 'warn') return color.warnSoft;
  if (tone === 'bad') return color.badSoft;
  return color.track;
}

function scoreTone(score: number): Tone {
  if (score >= 0.7) return 'good';
  if (score >= 0.4) return 'warn';
  return 'bad';
}

function thermalTone(state: ThermalState | undefined): Tone {
  if (state === 'nominal') return 'good';
  if (state === 'fair' || state === 'serious') return 'warn';
  if (state === 'critical') return 'bad';
  return 'neutral';
}

function formatBytes(bytes: number): string {
  if (bytes >= GB) return `${(bytes / GB).toFixed(2)} GB`;
  if (bytes >= MB) return `${Math.round(bytes / MB)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function formatPercent(value: number | undefined): string {
  return value === undefined ? 'Unknown' : `${Math.round(value * 100)}%`;
}

function yesNo(value: boolean): string {
  return value ? 'Yes' : 'No';
}

interface LogEntry {
  id: number;
  time: string;
  message: string;
}

export default function App() {
  // Poll every 3s: storage has no change events, and Android 14+ sends
  // no memory events to a foreground app.
  const vitals = useVitals({ pollIntervalMs: 3000 });
  const gauge = useVitalsGauge(
    { memory: 0.5, thermal: 0.3, storage: 0.1, network: 0.1 },
    { pollIntervalMs: 3000 }
  );

  const [verdict, setVerdict] = useState<
    { label: string; result: Verdict } | undefined
  >(undefined);
  const [log, setLog] = useState<LogEntry[]>([]);
  const nextLogId = useRef(0);

  const append = (message: string) => {
    const id = nextLogId.current;
    nextLogId.current += 1;
    const time = new Date().toTimeString().slice(0, 8);
    setLog((previous) => [{ id, time, message }, ...previous].slice(0, 30));
  };

  useEffect(() => {
    const reason = Vitals.memory.lastKillReason();
    if (reason !== undefined) append(`Previous launch ended: ${reason}`);
    const thermal = Vitals.thermal.subscribe((snapshot) => {
      append(`Thermal is now ${snapshot.state ?? 'unavailable'}`);
    });
    const network = Vitals.network.subscribe((snapshot) => {
      append(
        `Network is now ${snapshot.type}${snapshot.isExpensive ? ', metered' : ''}`
      );
    });
    return () => {
      thermal.remove();
      network.remove();
    };
  }, []);

  const check = async (label: string, budget: Budget) => {
    try {
      const result = await Vitals.canRun(budget);
      setVerdict({ label, result });
      append(
        `${label}: ${result.ok ? 'can run' : `blocked by ${result.failed.join(', ')}`}`
      );
    } catch (error) {
      append(error instanceof Error ? error.message : String(error));
    }
  };

  const reserve = async () => {
    try {
      const ok = await Vitals.storage.reserve(50 * MB);
      append(
        `Reserve 50 MB: ${ok ? 'space is available' : 'not enough space'}`
      );
    } catch (error) {
      append(error instanceof Error ? error.message : String(error));
    }
  };

  const gaugeTone = scoreTone(gauge.score);
  const memoryTone: Tone = vitals.memory.isCritical
    ? 'bad'
    : vitals.memory.isLow
      ? 'warn'
      : 'good';

  return (
    <View style={styles.page}>
      <StatusBar barStyle="dark-content" backgroundColor={color.page} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Vitals</Text>
        <Text style={styles.subtitle}>
          {Platform.OS === 'ios' ? 'iOS' : 'Android'} {String(Platform.Version)}
        </Text>

        <Card
          icon={Gauge}
          title="Headroom"
          badge={
            gauge.worst === undefined ? undefined : `Lowest: ${gauge.worst}`
          }
          tone={gaugeTone}
        >
          <View style={styles.scoreRow}>
            <Text style={[styles.score, { color: toneColor(gaugeTone) }]}>
              {Math.round(gauge.score * 100)}
            </Text>
            <Text style={styles.scoreUnit}>/ 100</Text>
          </View>
          {Object.entries(gauge.breakdown).map(([probe, headroom]) => (
            <View key={probe} style={styles.barRow}>
              <Text style={styles.barLabel}>{probe}</Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.round(headroom * 100)}%`,
                      backgroundColor: toneColor(scoreTone(headroom)),
                    },
                  ]}
                />
              </View>
              <Text style={styles.barValue}>{formatPercent(headroom)}</Text>
            </View>
          ))}
        </Card>

        <Card
          icon={MemoryStick}
          title="Memory"
          badge={
            vitals.memory.isCritical
              ? 'Critical'
              : vitals.memory.isLow
                ? 'Low'
                : 'OK'
          }
          tone={memoryTone}
        >
          <Row
            label="Available"
            value={formatBytes(vitals.memory.availableBytes)}
          />
          <Row
            label="Low threshold"
            value={formatBytes(vitals.memory.lowMemoryThresholdBytes)}
          />
        </Card>

        <Card
          icon={Thermometer}
          title="Thermal"
          badge={vitals.thermal.state ?? 'Unavailable'}
          tone={thermalTone(vitals.thermal.state)}
        >
          <Row
            label="Headroom"
            value={
              vitals.thermal.headroom === undefined
                ? 'Not reported'
                : vitals.thermal.headroom.toFixed(2)
            }
          />
        </Card>

        <Card icon={HardDrive} title="Storage">
          <Row
            label="Available"
            value={formatBytes(vitals.storage.availableBytes)}
          />
          <Row label="Path" value={vitals.storage.path} />
        </Card>

        <Card icon={BatteryMedium} title="Battery">
          <Row label="Level" value={formatPercent(vitals.battery.level)} />
          <Row label="Charging" value={yesNo(vitals.battery.isCharging)} />
          <Row
            label="Low power mode"
            value={yesNo(vitals.battery.isLowPowerMode)}
          />
        </Card>

        <Card icon={Wifi} title="Network">
          <Row label="Type" value={vitals.network.type} />
          <Row label="Metered" value={yesNo(vitals.network.isExpensive)} />
          <Row
            label="Data saving"
            value={yesNo(vitals.network.isConstrained)}
          />
        </Card>

        <Card icon={ListChecks} title="Can it run?">
          <View style={styles.actions}>
            <Action
              label="Compress 200 MB"
              onPress={() =>
                check(
                  'Compress 200 MB',
                  Vitals.presets.compression({ inputSize: 200 * MB })
                )
              }
            />
            <Action
              label="Upload"
              onPress={() => check('Upload', Vitals.presets.upload())}
            />
            <Action
              label="Record 1 hour"
              onPress={() =>
                check(
                  'Record 1 hour',
                  Vitals.presets.recording({ estimatedDurationMs: 3600000 })
                )
              }
            />
            <Action
              label="Write 500 GB"
              onPress={() =>
                check('Write 500 GB', { storage: { needBytes: 500 * GB } })
              }
            />
            <Action label="Reserve 50 MB" onPress={reserve} />
          </View>

          {verdict !== undefined ? (
            <View
              style={[
                styles.verdict,
                {
                  backgroundColor: verdict.result.ok
                    ? color.goodSoft
                    : color.badSoft,
                },
              ]}
            >
              <View style={styles.verdictHeader}>
                {verdict.result.ok ? (
                  <Check size={16} color={'#2f7d4f'} strokeWidth={2.5} />
                ) : (
                  <X size={16} color={color.bad} strokeWidth={2.5} />
                )}
                <Text
                  style={[
                    styles.verdictTitle,
                    { color: verdict.result.ok ? color.good : color.bad },
                  ]}
                >
                  {verdict.label}: {verdict.result.ok ? 'can run' : 'blocked'}
                </Text>
              </View>
              {Object.entries(verdict.result.reasons).map(([probe, reason]) => (
                <Text key={probe} style={styles.verdictReason}>
                  {probe}: {reason}
                </Text>
              ))}
            </View>
          ) : null}
        </Card>

        <Card icon={ScrollText} title="Events">
          {log.length === 0 ? (
            <Text style={styles.empty}>Nothing has changed yet.</Text>
          ) : null}
          {log.map((entry) => (
            <View key={entry.id} style={styles.logRow}>
              <Text style={styles.logTime}>{entry.time}</Text>
              <Text style={styles.logMessage}>{entry.message}</Text>
            </View>
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}

function Card(props: {
  icon: IconType;
  title: string;
  badge?: string;
  tone?: Tone;
  children: ReactNode;
}) {
  const Icon = props.icon;
  const tone = props.tone ?? 'neutral';
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Icon size={18} color={color.ink} strokeWidth={1.75} />
        <Text style={styles.cardTitle}>{props.title}</Text>
        {props.badge !== undefined ? (
          <View style={[styles.badge, { backgroundColor: toneSoft(tone) }]}>
            <Text style={[styles.badgeText, { color: toneColor(tone) }]}>
              {props.badge}
            </Text>
          </View>
        ) : null}
      </View>
      {props.children}
    </View>
  );
}

function Row(props: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{props.label}</Text>
      <Text style={styles.rowValue} numberOfLines={1} ellipsizeMode="middle">
        {props.value}
      </Text>
    </View>
  );
}

function Action(props: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={props.onPress}
      style={({ pressed }: { pressed: boolean }) => [
        styles.action,
        pressed ? styles.actionPressed : null,
      ]}
    >
      <Text style={styles.actionText}>{props.label}</Text>
    </Pressable>
  );
}

const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.page },
  scroll: { paddingHorizontal: 16, paddingTop: 64, paddingBottom: 48 },
  title: {
    fontSize: 30,
    fontWeight: '700',
    color: color.ink,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: color.muted,
    marginTop: 2,
    marginBottom: 20,
  },

  card: {
    backgroundColor: color.card,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: color.ink,
    marginLeft: 8,
    flex: 1,
  },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },

  scoreRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 12 },
  score: { fontSize: 44, fontWeight: '700', letterSpacing: -1 },
  scoreUnit: { fontSize: 16, color: color.faint, marginLeft: 6 },

  barRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  barLabel: {
    width: 72,
    fontSize: 13,
    color: color.muted,
    textTransform: 'capitalize',
  },
  barTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: color.track,
    overflow: 'hidden',
    marginHorizontal: 10,
  },
  barFill: { height: 6, borderRadius: 3 },
  barValue: {
    width: 44,
    fontSize: 13,
    color: color.ink,
    fontFamily: mono,
    textAlign: 'right',
  },

  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  rowLabel: { width: 130, fontSize: 14, color: color.muted },
  rowValue: {
    flex: 1,
    fontSize: 14,
    color: color.ink,
    fontFamily: mono,
    textAlign: 'right',
  },

  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.card,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  actionPressed: { backgroundColor: color.track },
  actionText: { fontSize: 14, fontWeight: '500', color: color.ink },

  verdict: { borderRadius: 10, padding: 12, marginTop: 12 },
  verdictHeader: { flexDirection: 'row', alignItems: 'center' },
  verdictTitle: { fontSize: 14, fontWeight: '600', marginLeft: 6 },
  verdictReason: {
    fontSize: 13,
    color: color.ink,
    fontFamily: mono,
    marginTop: 6,
  },

  empty: { fontSize: 14, color: color.faint },
  logRow: { flexDirection: 'row', paddingVertical: 4 },
  logTime: { width: 76, fontSize: 12, color: color.faint, fontFamily: mono },
  logMessage: { flex: 1, fontSize: 13, color: color.ink },
});
