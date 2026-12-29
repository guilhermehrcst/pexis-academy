// Calendar arithmetic in the student's local time. Days are compared as calendar days, never as 24h spans,
// so a change of clock (daylight saving) cannot move an activity to another day.

export const DAY_NAMES = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const;

/** 0 = Monday. */
export const weekday = (at: number): number => (new Date(at).getDay() + 6) % 7;

export const isoDay = (at: number): string => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Days since the epoch of the local calendar day. */
export const dayNumber = (at: number): number => {
  const d = new Date(at);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
};

/** The Monday of the week that holds `at`, as YYYY-MM-DD. */
export const weekStart = (at: number): string => {
  const d = new Date(at);
  return isoDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() - weekday(at), 12).getTime());
};
