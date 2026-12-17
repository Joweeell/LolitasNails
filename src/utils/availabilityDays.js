export const WEEKDAYS = [
  { value: 1, label: 'Lunes' },
  { value: 2, label: 'Martes' },
  { value: 3, label: 'Miércoles' },
  { value: 4, label: 'Jueves' },
  { value: 5, label: 'Viernes' },
  { value: 6, label: 'Sábado' },
  { value: 0, label: 'Domingo' },
];

export const DEFAULT_OPEN_DAYS = WEEKDAYS.map(({ value }) => value);

export function isAvailableDate(dateKey, openDays) {
  if (!dateKey || !Array.isArray(openDays) || openDays.length === 0) return false;
  const date = new Date(`${dateKey}T12:00:00`);
  return !Number.isNaN(date.getTime()) && openDays.includes(date.getDay());
}
