import { HttpError } from './http.js';

export const SERVICE_FEE_RATE = 0.05;

export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return todayISO(date);
}

export function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function diffDays(start, end) {
  const ms = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
  return Math.round(ms / 86400000);
}

export function asDateOnly(value) {
  if (!value) return value;
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(value).slice(0, 10);
}

export function asTimestamp(value) {
  if (!value) return value;
  if (value instanceof Date) return value.toISOString();
  return value;
}

export function priceStay(pricePerNight, checkIn, checkOut) {
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) {
    throw new HttpError(400, 'Use dates in YYYY-MM-DD form.');
  }
  const nights = diffDays(checkIn, checkOut);
  if (nights <= 0) throw new HttpError(400, 'Check-out must be after check-in.');
  if (nights > 30) throw new HttpError(400, 'Online booking covers stays of up to 30 nights.');
  const nightlyRate = Number(pricePerNight);
  const roomSubtotal = nights * nightlyRate;
  const serviceFee = Math.round(roomSubtotal * SERVICE_FEE_RATE);
  return {
    nights,
    nightlyRate,
    roomSubtotal,
    serviceFee,
    serviceFeeRate: SERVICE_FEE_RATE,
    total: roomSubtotal + serviceFee,
  };
}

export function assertStayDates(checkIn, checkOut, now = new Date()) {
  const priced = priceStay(0, checkIn, checkOut);
  if (checkIn < todayISO(now)) throw new HttpError(400, 'Check-in cannot be in the past.');
  return priced.nights;
}

export function canGuestCancel(booking, now = new Date()) {
  if (!booking || !['pending', 'confirmed'].includes(booking.status)) return false;
  const checkIn = booking.checkIn || asDateOnly(booking.check_in);
  return diffDays(todayISO(now), checkIn) >= 2;
}
