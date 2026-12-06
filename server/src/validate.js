import { HttpError } from './http.js';

export function text(value, { label, min = 1, max = 200, required = true } = {}) {
  const cleaned = typeof value === 'string' ? value.trim() : '';
  if (!cleaned && !required) return null;
  if (cleaned.length < min || cleaned.length > max) {
    throw new HttpError(400, `${label} must be between ${min} and ${max} characters.`);
  }
  return cleaned;
}

export function optionalText(value, options) {
  if (value == null || value === '') return null;
  return text(value, { ...options, required: true });
}

export function emailAddress(value) {
  const email = text(value, { label: 'Email', max: 160 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  return email;
}

export function passwordValue(value) {
  const password = typeof value === 'string' ? value : '';
  if (password.length < 8 || password.length > 72) {
    throw new HttpError(400, 'Use a password between 8 and 72 characters.');
  }
  return password;
}

export function phoneValue(value) {
  if (value == null || String(value).trim() === '') return null;
  const phone = String(value).trim();
  if (phone.length > 30 || !/^[0-9+()\-.\s]+$/.test(phone)) {
    throw new HttpError(400, 'Enter a phone number using digits and + ( ) - only.');
  }
  return phone;
}

export function httpUrl(value, label) {
  const raw = text(value, { label, max: 500 });
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new HttpError(400, `${label} must be a full http or https URL.`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new HttpError(400, `${label} must be a full http or https URL.`);
  }
  return url.toString();
}

export function integer(value, { label, min, max }) {
  const number = typeof value === 'number' ? value : Number(String(value ?? '').trim());
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new HttpError(400, `${label} must be a whole number from ${min} to ${max}.`);
  }
  return number;
}

export function optionalInteger(value, options) {
  if (value == null || value === '') return null;
  return integer(value, options);
}

export function ratingValue(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 1 || number > 5) {
    throw new HttpError(400, 'Rating must be between 1 and 5.');
  }
  return Math.round(number * 10) / 10;
}

export function clockTime(value, label) {
  const time = text(value, { label, min: 5, max: 5 });
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new HttpError(400, `${label} must use HH:MM, for example 14:00.`);
  }
  return time;
}

export function amenitiesValue(value) {
  const list = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : [];
  return list
    .map((item) => String(item).trim())
    .filter(Boolean)
    .slice(0, 12)
    .map((item) => item.slice(0, 40));
}

export function likeTerm(value) {
  if (value == null) return null;
  const cleaned = String(value).replace(/[%_]/g, '').trim();
  if (!cleaned) return null;
  return cleaned.slice(0, 80);
}

export function hotelInput(body) {
  return {
    name: text(body.name, { label: 'Hotel name', min: 2, max: 120 }),
    city: text(body.city, { label: 'City', min: 2, max: 80 }),
    country: text(body.country, { label: 'Country', min: 2, max: 80 }),
    address: text(body.address, { label: 'Address', min: 4, max: 200 }),
    description: text(body.description, { label: 'Description', min: 20, max: 2000 }),
    phone: phoneValue(body.phone),
    email: body.email ? emailAddress(body.email) : null,
    starRating: ratingValue(body.starRating),
    checkInTime: clockTime(body.checkInTime, 'Check-in time'),
    checkOutTime: clockTime(body.checkOutTime, 'Check-out time'),
    policies: text(body.policies, { label: 'Policies', min: 10, max: 2000 }),
    imageUrl: httpUrl(body.imageUrl, 'Hotel photograph'),
  };
}

export function roomInput(body) {
  return {
    name: text(body.name, { label: 'Room name', min: 2, max: 80 }),
    description: text(body.description, { label: 'Room description', min: 10, max: 1000 }),
    capacity: integer(body.capacity, { label: 'Capacity', min: 1, max: 12 }),
    pricePerNight: integer(body.pricePerNight, { label: 'Price per night', min: 1, max: 5000000 }),
    totalUnits: integer(body.totalUnits, { label: 'Number of rooms', min: 1, max: 200 }),
    amenities: amenitiesValue(body.amenities),
    imageUrl: httpUrl(body.imageUrl, 'Room photograph'),
  };
}

export function pageQuery(query) {
  const page = optionalInteger(query.page, { label: 'Page', min: 1, max: 1000 }) || 1;
  const pageSize = optionalInteger(query.pageSize, { label: 'Page size', min: 1, max: 24 }) || 9;
  return { page, pageSize };
}
