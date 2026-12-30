/**
 * Preferred (healthy) ranges for older adults, shown next to readings. General guidance
 * only, not a clinical target. Temperature is given in °F because the UI displays it so.
 */
export interface PreferredRange {
  min: number;
  max: number;
  label: string;
}

const RANGES: Record<string, PreferredRange> = {
  heart_rate: { min: 60, max: 100, label: '60–100 bpm' },
  resting_heart_rate: { min: 60, max: 100, label: '60–100 bpm' },
  blood_pressure: { min: 90, max: 130, label: '90–130 / 60–80 mmHg' },
  oxygen_saturation: { min: 95, max: 100, label: '95–100%' },
  respiratory_rate: { min: 12, max: 20, label: '12–20 breaths/min' },
  temperature: { min: 97, max: 99, label: '97–99 °F' },
  blood_sugar: { min: 70, max: 140, label: '70–140 mg/dL' },
  steps: { min: 3000, max: 8000, label: '3,000–8,000 steps/day' },
  sleep: { min: 7, max: 8, label: '7–8 h/night' },
  humidity: { min: 30, max: 60, label: '30–60%' },
  bmi: { min: 23, max: 30, label: '23–30' },
};

const ALIASES: Record<string, string> = {
  blood_oxygen: 'oxygen_saturation',
  oxygen_level: 'oxygen_saturation',
  spo2: 'oxygen_saturation',
  body_temperature: 'temperature',
  glucose: 'blood_sugar',
};

export const getPreferredRange = (dataType: string): PreferredRange | null =>
  RANGES[ALIASES[dataType] ?? dataType] ?? null;
