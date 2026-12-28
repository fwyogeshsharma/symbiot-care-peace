import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from 'recharts';
import { Activity, Bed, Droplets, HeartPulse, Moon, Wind, type LucideIcon } from 'lucide-react';
import { format, parseISO, addHours, startOfDay, startOfHour } from 'date-fns';
import { metricNumber } from '@/lib/healthMetrics';
import { extractStringValue } from '@/lib/valueExtractor';

interface BedPadActivityProps {
  selectedPerson: string;
  dateRange: {
    from: Date;
    to: Date;
  };
}

interface Reading {
  data_type: string;
  value: unknown;
  recorded_at: string;
}

type Stage = 'deep' | 'light' | 'rem' | 'awake' | 'unstaged';

interface SleepSession {
  start: Date | null;
  end: Date;
  /** A bare number sent alongside the other readings, rather than a session with a timeline. */
  snapshot: boolean;
  inBedMinutes: number;
  stages: Record<Stage, number>;
}

const STAGES: { key: Stage; label: string; color: string }[] = [
  { key: 'deep', label: 'Deep', color: '#257de0' },
  { key: 'light', label: 'Light', color: '#00b894' },
  { key: 'rem', label: 'REM', color: '#6a4ce2' },
  { key: 'awake', label: 'Awake', color: '#f47230' },
  { key: 'unstaged', label: 'No stage detail', color: '#94a3b8' },
];

const VITALS: { type: string; label: string; unit: string; precision: number; icon: LucideIcon }[] = [
  { type: 'heart_rate', label: 'Heart Rate', unit: 'bpm', precision: 0, icon: HeartPulse },
  { type: 'respiratory_rate', label: 'Respiratory Rate', unit: 'breaths/min', precision: 1, icon: Wind },
  { type: 'heart_rate_variability', label: 'Heart Rate Variability', unit: 'ms', precision: 0, icon: Activity },
  { type: 'oxygen_saturation', label: 'Oxygen Saturation', unit: '%', precision: 1, icon: Droplets },
];

const DATA_TYPES = ['sleep', 'sleep_stage', ...VITALS.map((v) => v.type)];

// Supabase returns at most 1000 rows per request, and a mat samples vitals often enough
// to pass that within a few nights.
const PAGE_SIZE = 1000;

const asRecord = (value: unknown): Record<string, unknown> => {
  if (typeof value === 'string') {
    try {
      return asRecord(JSON.parse(value));
    } catch {
      return {};
    }
  }
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
};

const num = (value: unknown): number => (typeof value === 'number' && value > 0 ? value : 0);

// Readings sent together are stamped within moments of each other.
const SAME_READING_MS = 60_000;

const takenTogether = (a: Date, b: Date) => Math.abs(a.getTime() - b.getTime()) <= SAME_READING_MS;

/** A value arrives either bare (74) or wrapped ({ bpm: 74 }, { value: 74 }). */
const readNumber = (dataType: string, raw: unknown): number | null => {
  const bare = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  const value = Number.isFinite(bare) ? bare : metricNumber(dataType, asRecord(raw));
  return value !== null && value > 0 ? value : null;
};

const toStage = (name: string | null): Stage => {
  if (name === 'deep' || name === 'light' || name === 'rem') return name;
  if (name === 'awake' || name === 'awake_in_bed' || name === 'out_of_bed') return 'awake';
  return 'unstaged';
};

const readStage = (raw: unknown): Stage =>
  toStage(extractStringValue(raw, 'sleep_stage')?.toLowerCase() ?? null);

const emptyStages = (): Record<Stage, number> => ({ deep: 0, light: 0, rem: 0, awake: 0, unstaged: 0 });

/** Sleep sessions carry their own stage breakdown; loose stage rows are only a fallback. */
const buildSessions = (rows: Reading[]): SleepSession[] => {
  const stageRows = rows
    .filter((row) => row.data_type === 'sleep_stage')
    .map((row) => ({ ...row, at: parseISO(row.recorded_at) }));

  const sessions = rows
    .filter((row) => row.data_type === 'sleep')
    .map((row): SleepSession => {
      const value = asRecord(row.value);
      const minutes = asRecord(value.stage_minutes);
      const end = parseISO(row.recorded_at);
      const start = typeof value.start === 'string' ? parseISO(value.start) : null;
      const snapshot = !start && !value.stage_minutes;
      const stages = emptyStages();
      stages.deep = num(minutes.deep_minutes);
      stages.light = num(minutes.light_minutes);
      stages.rem = num(minutes.rem_minutes);
      stages.awake =
        num(minutes.awake_minutes) + num(minutes.awake_in_bed_minutes) + num(minutes.out_of_bed_minutes);
      const staged = stages.deep + stages.light + stages.rem + stages.awake;
      const inBedMinutes = readNumber('sleep', row.value) ?? staged;

      // A bare duration takes its stage from the sleep_stage reading sent with it.
      const paired = snapshot ? stageRows.find((stage) => takenTogether(stage.at, end)) : undefined;
      if (paired) stages[readStage(paired.value)] += inBedMinutes;
      else stages.unstaged = Math.max(0, inBedMinutes - staged);

      return { start, end, snapshot, inBedMinutes, stages };
    });
  if (sessions.length) return sessions;

  // Group loose stages into nights: anything after 6 PM counts towards the next morning.
  const nights = new Map<number, SleepSession>();
  stageRows.forEach((row) => {
      const minutes = num(asRecord(row.value).duration_minutes);
      if (!minutes) return;
      const recordedAt = row.at;
      const key = startOfDay(addHours(recordedAt, 6)).getTime();
      const night = nights.get(key) ?? {
        start: null, end: recordedAt, snapshot: false, inBedMinutes: 0, stages: emptyStages(),
      };
      night.stages[readStage(row.value)] += minutes;
      night.inBedMinutes += minutes;
      night.end = recordedAt;
      nights.set(key, night);
  });
  return [...nights.values()];
};

const asleepMinutes = (session: SleepSession) =>
  session.stages.deep + session.stages.light + session.stages.rem;

const formatMinutes = (total: number) => {
  const rounded = Math.round(total);
  const hours = Math.floor(rounded / 60);
  return hours > 0 ? `${hours}h ${rounded % 60}m` : `${rounded}m`;
};

const average = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

export const BedPadActivity = ({ selectedPerson, dateRange }: BedPadActivityProps) => {
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['bed-pad-activity', selectedPerson, dateRange],
    queryFn: async () => {
      const all: Reading[] = [];
      for (let from = 0; ; from += PAGE_SIZE) {
        let query = supabase
          .from('device_data')
          .select('data_type, value, recorded_at, devices!inner(device_type)')
          .eq('devices.device_type', 'bed_pad')
          .in('data_type', DATA_TYPES)
          .gte('recorded_at', dateRange.from.toISOString())
          .lte('recorded_at', dateRange.to.toISOString())
          .order('recorded_at', { ascending: true })
          .order('id', { ascending: true })
          .range(from, from + PAGE_SIZE - 1);

        if (selectedPerson !== 'all') {
          query = query.eq('elderly_person_id', selectedPerson);
        }

        const { data, error } = await query;
        if (error) {
          console.error('Error fetching bed pad data:', error);
          throw error;
        }
        all.push(...((data ?? []) as unknown as Reading[]));
        if (!data || data.length < PAGE_SIZE) return all;
      }
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </CardContent>
      </Card>
    );
  }

  if (!rows.length) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="text-center">
            <Bed className="mx-auto h-12 w-12 text-muted-foreground" />
            <p className="mt-4 text-sm text-muted-foreground">
              No bed pad data available for the selected period
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const sessions = buildSessions(rows);

  const vitals = VITALS.map((vital) => ({
    ...vital,
    readings: rows
      .filter((row) => row.data_type === vital.type)
      .map((row) => ({ at: parseISO(row.recorded_at), value: readNumber(vital.type, row.value) }))
      .filter((r): r is { at: Date; value: number } => r.value !== null),
  }));

  // Hourly points for up to about a day of readings, daily points beyond that.
  const times = vitals.flatMap((v) => v.readings.map((r) => r.at.getTime()));
  const hourly =
    times.length > 0 &&
    times.reduce((a, b) => Math.max(a, b)) - times.reduce((a, b) => Math.min(a, b)) <= 36 * 3600 * 1000;

  const trend = (readings: { at: Date; value: number }[]) => {
    const buckets = new Map<number, number[]>();
    readings.forEach(({ at, value }) => {
      const key = (hourly ? startOfHour(at) : startOfDay(at)).getTime();
      const bucket = buckets.get(key);
      if (bucket) bucket.push(value);
      else buckets.set(key, [value]);
    });
    return [...buckets.entries()].map(([key, values]) => ({
      label: format(key, hourly ? 'HH:00' : 'MMM dd'),
      average: Number(average(values).toFixed(1)),
      min: values.reduce((a, b) => Math.min(a, b)),
      max: values.reduce((a, b) => Math.max(a, b)),
      count: values.length,
    }));
  };

  // One bar per wake-up date, so a night that crosses midnight stays whole.
  const nights = new Map<string, Record<Stage, number>>();
  sessions.forEach((session) => {
    const label = format(session.end, 'MMM dd, yyyy');
    const night = nights.get(label) ?? emptyStages();
    STAGES.forEach(({ key }) => (night[key] += session.stages[key]));
    nights.set(label, night);
  });

  const toHours = (minutes: number) => Number((minutes / 60).toFixed(2));
  const sleepChartData = [...nights.entries()].map(([label, stages]) => ({
    date: label.slice(0, 6),
    fullDate: label,
    deep: toHours(stages.deep),
    light: toHours(stages.light),
    rem: toHours(stages.rem),
    awake: toHours(stages.awake),
    unstaged: toHours(stages.unstaged),
  }));

  const usedStages = STAGES.filter(({ key }) => sessions.some((s) => s.stages[key] > 0));
  const stageTotals = usedStages.map((stage) => ({
    ...stage,
    minutes: sessions.reduce((sum, s) => sum + s.stages[stage.key], 0),
  }));
  const allStageMinutes = stageTotals.reduce((sum, s) => sum + s.minutes, 0);

  const staged = sessions.filter((s) => asleepMinutes(s) + s.stages.awake > 0);
  const stagedInBed = staged.reduce((sum, s) => sum + s.inBedMinutes, 0);
  const efficiency =
    stagedInBed > 0
      ? Math.round((staged.reduce((sum, s) => sum + asleepMinutes(s), 0) / stagedInBed) * 100)
      : null;

  const summary = [
    {
      label: 'Avg Time in Bed',
      icon: Moon,
      value: nights.size
        ? formatMinutes(sessions.reduce((sum, s) => sum + s.inBedMinutes, 0) / nights.size)
        : '—',
      unit: '',
      detail: [
        `${sessions.length} sleep reading${sessions.length === 1 ? '' : 's'}`,
        efficiency === null ? null : `${efficiency}% efficiency`,
      ]
        .filter(Boolean)
        .join(' · '),
    },
    ...vitals.map(({ label, icon, unit, precision, readings }) => {
      const values = readings.map((r) => r.value);
      return {
        label: `Avg ${label}`,
        icon,
        value: values.length ? average(values).toFixed(precision) : '—',
        unit: values.length ? unit : '',
        detail: values.length
          ? `Range ${values.reduce((a, b) => Math.min(a, b)).toFixed(0)}–${values
              .reduce((a, b) => Math.max(a, b))
              .toFixed(0)}`
          : 'Not recorded',
      };
    }),
  ];

  // Vitals sent with a snapshot, or sampled while a session was in progress.
  const recentSessions = sessions
    .slice(-10)
    .reverse()
    .map((session) => {
      const start = session.start ?? new Date(session.end.getTime() - session.inBedMinutes * 60_000);
      return {
        session,
        start,
        vitals: vitals.map((vital) => {
          const values = vital.readings
            .filter((r) =>
              session.snapshot ? takenTogether(r.at, session.end) : r.at >= start && r.at <= session.end,
            )
            .map((r) => r.value);
          return {
            label: vital.label,
            unit: vital.unit,
            text: values.length ? average(values).toFixed(vital.precision) : '—',
          };
        }),
      };
    });

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
        {summary.map(({ label, icon: Icon, value, unit, detail }) => (
          <Card key={label}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{label}</p>
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <p className="mt-2 text-2xl font-bold">
                {value} <span className="text-sm font-normal text-muted-foreground">{unit}</span>
              </p>
              <p className="text-xs text-muted-foreground">{detail}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {sessions.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Sleep Stages per Night</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={sleepChartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" />
                  <YAxis unit="h" />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const night = payload[0].payload;
                      return (
                        <div className="bg-card border rounded-lg p-3 shadow-lg text-sm">
                          <p className="font-semibold mb-2">{night.fullDate}</p>
                          {usedStages.map(({ key, label }) => (
                            <p key={key}>
                              {label}: <span className="font-bold">{formatMinutes(night[key] * 60)}</span>
                            </p>
                          ))}
                        </div>
                      );
                    }}
                  />
                  <Legend />
                  {usedStages.map(({ key, label, color }) => (
                    <Bar
                      key={key}
                      dataKey={key}
                      name={label}
                      stackId="sleep"
                      fill={color}
                      stroke="hsl(var(--card))"
                      strokeWidth={1}
                      maxBarSize={48}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sleep Stage Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {stageTotals.map(({ key, label, color, minutes }) => {
                const share = allStageMinutes > 0 ? (minutes / allStageMinutes) * 100 : 0;
                return (
                  <div key={key}>
                    <div className="flex justify-between text-sm mb-1">
                      <span>{label}</span>
                      <span className="text-muted-foreground">
                        {formatMinutes(minutes)} · {share.toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-muted">
                      <div className="h-2 rounded-full" style={{ width: `${share}%`, backgroundColor: color }} />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Vital trends: separate charts because the four units don't share a scale */}
      <div className="grid gap-6 md:grid-cols-2">
        {vitals.map(({ type, label, unit, readings }) => (
          <Card key={type}>
            <CardHeader>
              <CardTitle>
                {label} <span className="text-sm font-normal text-muted-foreground">({unit})</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {readings.length === 0 ? (
                <p className="h-[220px] flex items-center justify-center text-sm text-muted-foreground">
                  Not recorded in this period
                </p>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={trend(readings)}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" minTickGap={24} />
                    <YAxis domain={['auto', 'auto']} width={40} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const point = payload[0].payload;
                        return (
                          <div className="bg-card border rounded-lg p-3 shadow-lg text-sm">
                            <p className="font-semibold mb-2">{point.label}</p>
                            <p>Average: <span className="font-bold">{point.average} {unit}</span></p>
                            <p>Range: {point.min.toFixed(0)}–{point.max.toFixed(0)}</p>
                            <p>Readings: {point.count}</p>
                          </div>
                        );
                      }}
                    />
                    <Line type="monotone" dataKey="average" stroke="#257de0" strokeWidth={2} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent sessions */}
      {recentSessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Sleep Readings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
              {recentSessions.map(({ session, start, vitals: sessionVitals }) => (
                <div key={session.end.getTime()} className="py-3 border-b last:border-0">
                  <p className="text-sm font-medium">
                    {session.snapshot
                      ? format(session.end, 'MMM dd, yyyy HH:mm')
                      : `${format(start, 'MMM dd, yyyy HH:mm')} – ${format(session.end, 'HH:mm')}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    In bed {formatMinutes(session.inBedMinutes)}
                    {usedStages
                      .filter(({ key }) => session.stages[key] > 0)
                      .map(({ key, label }) => ` · ${label} ${formatMinutes(session.stages[key])}`)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {sessionVitals.map((v) => `${v.label}: ${v.text}${v.text === '—' ? '' : ` ${v.unit}`}`).join(' · ')}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
