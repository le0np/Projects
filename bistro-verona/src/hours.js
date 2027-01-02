// Opening hours of Bistro Verona, always evaluated in Europe/Zagreb time.

const h = (hh, mm = 0) => hh * 60 + mm;

// Index = weekday (0 = Sunday).
export const HOURS = [
  { open: h(12), close: h(23) }, // ned
  { open: h(15), close: h(23) }, // pon
  { open: h(8), close: h(23) }, // uto
  { open: h(8), close: h(23) }, // sri
  { open: h(8), close: h(23) }, // čet
  { open: h(8), close: h(23) }, // pet
  { open: h(8), close: h(23) }, // sub
];

// Last online order this many minutes before closing.
export const LAST_ORDER_BEFORE_CLOSE = 30;

const WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Zagreb',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function zagrebParts(date) {
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return { weekday: WEEKDAYS[parts.weekday], minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

export function isOpen(date) {
  const { weekday, minutes } = zagrebParts(date);
  const day = HOURS[weekday];
  return minutes >= day.open && minutes < day.close;
}

export function orderingOpen(date) {
  const { weekday, minutes } = zagrebParts(date);
  const day = HOURS[weekday];
  return minutes >= day.open && minutes < day.close - LAST_ORDER_BEFORE_CLOSE;
}

export const formatTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export function openLabel(date) {
  const { weekday, minutes } = zagrebParts(date);
  const day = HOURS[weekday];
  if (minutes >= day.open && minutes < day.close) return `Otvoreno do ${formatTime(day.close)}`;
  if (minutes < day.open) return `Otvaramo danas u ${formatTime(day.open)}`;
  return `Otvaramo sutra u ${formatTime(HOURS[(weekday + 1) % 7].open)}`;
}
