import { asDateOnly, asTimestamp, canGuestCancel } from './dates.js';

function amenities(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function mapUser(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    createdAt: asTimestamp(row.created_at),
  };
}

export function mapHotel(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    city: row.city,
    country: row.country,
    address: row.address,
    description: row.description,
    phone: row.phone,
    email: row.email,
    starRating: Number(row.star_rating),
    checkInTime: row.check_in_time,
    checkOutTime: row.check_out_time,
    policies: row.policies,
    imageUrl: row.image_url,
    createdAt: asTimestamp(row.created_at),
    priceFrom: row.price_from == null ? null : Number(row.price_from),
  };
}

export function mapRoom(row) {
  return {
    id: row.id,
    hotelId: row.hotel_id,
    name: row.name,
    description: row.description,
    capacity: Number(row.capacity),
    pricePerNight: Number(row.price_per_night),
    totalUnits: Number(row.total_units),
    amenities: amenities(row.amenities),
    imageUrl: row.image_url,
    unitsLeft: row.units_left == null ? null : Math.max(0, Number(row.units_left)),
  };
}

export function mapBooking(row) {
  const booking = {
    id: row.id,
    reference: row.reference,
    userId: row.user_id,
    hotelId: row.hotel_id,
    roomTypeId: row.room_type_id,
    checkIn: asDateOnly(row.check_in),
    checkOut: asDateOnly(row.check_out),
    guests: Number(row.guests),
    nights: Number(row.nights),
    nightlyRate: Number(row.nightly_rate),
    serviceFee: Number(row.service_fee),
    totalPrice: Number(row.total_price),
    status: row.status,
    paymentStatus: row.payment_status,
    guestName: row.guest_name,
    guestPhone: row.guest_phone,
    specialRequests: row.special_requests,
    createdAt: asTimestamp(row.created_at),
    hotelName: row.hotel_name,
    city: row.city,
    country: row.country,
    slug: row.slug,
    hotelImage: row.hotel_image,
    policies: row.policies,
    roomName: row.room_name,
    roomImage: row.room_image,
    capacity: row.capacity == null ? null : Number(row.capacity),
    guestEmail: row.guest_email || null,
    accountName: row.account_name || null,
  };
  booking.canGuestCancel = canGuestCancel(booking);
  return booking;
}

export function mapPayment(row) {
  return {
    id: row.id,
    amount: Number(row.amount),
    method: row.method,
    status: row.status,
    note: row.note,
    createdAt: asTimestamp(row.created_at),
  };
}

export function bookingActions(booking, user) {
  const open = booking.status === 'pending' || booking.status === 'confirmed';
  const owner = Boolean(user && user.id === booking.userId);
  const admin = user?.role === 'admin';
  return {
    pay: Boolean(owner && open && booking.paymentStatus === 'unpaid'),
    cancel: Boolean(owner && booking.canGuestCancel),
    confirm: Boolean(admin && booking.status === 'pending'),
    reject: Boolean(admin && booking.status === 'pending'),
    adminCancel: Boolean(admin && open),
  };
}
