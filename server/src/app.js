import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import {
  checkPassword,
  hashPassword,
  requireAdmin,
  requireAuth,
  signToken,
} from './auth.js';
import {
  assertStayDates,
  canGuestCancel,
  priceStay,
} from './dates.js';
import { databaseKind, initDb, query, withTransaction } from './db.js';
import { seedIfEmpty } from './seed.js';
import {
  HttpError,
  asyncHandler,
  isForeignKeyViolation,
  isUniqueViolation,
} from './http.js';
import {
  bookingActions,
  mapBooking,
  mapHotel,
  mapPayment,
  mapRoom,
  mapUser,
} from './mappers.js';
import {
  emailAddress,
  hotelInput,
  integer,
  likeTerm,
  optionalInteger,
  optionalText,
  pageQuery,
  passwordValue,
  phoneValue,
  ratingValue,
  roomInput,
  text,
} from './validate.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_PAYMENT_METHODS = new Set(['card', 'bank_transfer', 'wallet']);
const VALID_BOOKING_STATUSES = new Set(['pending', 'confirmed', 'rejected', 'cancelled']);

const BOOKING_SELECT = `
  SELECT
    b.*,
    h.name AS hotel_name,
    h.city,
    h.country,
    h.slug,
    h.image_url AS hotel_image,
    h.policies,
    rt.name AS room_name,
    rt.image_url AS room_image,
    rt.capacity,
    u.email AS guest_email,
    u.full_name AS account_name
  FROM bookings b
  JOIN hotels h ON h.id = b.hotel_id
  JOIN room_types rt ON rt.id = b.room_type_id
  JOIN users u ON u.id = b.user_id
`;

function assertUuid(id, label = 'Resource') {
  if (!UUID_RE.test(String(id || ''))) {
    throw new HttpError(404, `${label} not found.`);
  }
}

function hydrateBooking(row, user) {
  const mapped = mapBooking(row);
  return {
    ...mapped,
    actions: bookingActions(mapped, user),
  };
}

async function fetchBookingById(id, tx = { query }) {
  assertUuid(id, 'Booking');
  const rows = await tx.query(`${BOOKING_SELECT} WHERE b.id = $1`, [id]);
  return rows[0] || null;
}

async function fetchBookingPayments(bookingId, tx = { query }) {
  const rows = await tx.query(
    'SELECT * FROM payments WHERE booking_id = $1 ORDER BY created_at ASC',
    [bookingId],
  );
  return rows.map(mapPayment);
}

function slugify(name) {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || 'hotel';
}

async function uniqueHotelSlug(name, excludeId = null) {
  const base = slugify(name);
  let candidate = base;
  for (let i = 0; i < 10; i += 1) {
    const rows = excludeId
      ? await query('SELECT id FROM hotels WHERE slug = $1 AND id <> $2', [candidate, excludeId])
      : await query('SELECT id FROM hotels WHERE slug = $1', [candidate]);
    if (!rows[0]) return candidate;
    candidate = `${base}-${crypto.randomBytes(2).toString('hex')}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

function makeReference() {
  return `MRW-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export function createApp() {
  const app = express();
  const originEnv = process.env.CLIENT_ORIGIN?.trim();
  const corsOptions = originEnv
    ? { origin: originEnv.split(',').map((o) => o.trim()).filter(Boolean) }
    : { origin: true };

  let readyPromise = null;
  const ensureReady = asyncHandler(async (_req, _res, next) => {
    if (!readyPromise) {
      readyPromise = (async () => {
        await initDb();
        await seedIfEmpty();
      })().catch((error) => {
        readyPromise = null;
        throw error;
      });
    }
    await readyPromise;
    next();
  });

  app.use(cors(corsOptions));
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', ensureReady);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, database: databaseKind() });
  });

  // ── Auth ──────────────────────────────────────────────────────────────
  app.post(
    '/api/auth/register',
    asyncHandler(async (req, res) => {
      const fullName = text(req.body.fullName, { label: 'Full name', min: 2, max: 120 });
      const email = emailAddress(req.body.email);
      const password = passwordValue(req.body.password);
      const phone = phoneValue(req.body.phone);

      const id = crypto.randomUUID();
      const passwordHash = await hashPassword(password);

      try {
        const rows = await query(
          `INSERT INTO users (id, full_name, email, password_hash, phone, role)
           VALUES ($1, $2, $3, $4, $5, 'guest')
           RETURNING id, full_name, email, phone, role, created_at`,
          [id, fullName, email, passwordHash, phone],
        );
        const user = mapUser(rows[0]);
        const token = signToken(user);
        res.status(201).json({ token, user });
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new HttpError(409, 'An account with that email already exists.');
        }
        throw error;
      }
    }),
  );

  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      const email = emailAddress(req.body.email);
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      if (!password) throw new HttpError(400, 'Enter your password.');

      const rows = await query(
        'SELECT id, full_name, email, password_hash, phone, role, created_at FROM users WHERE email = $1',
        [email],
      );
      const row = rows[0];
      if (!row || !(await checkPassword(password, row.password_hash))) {
        throw new HttpError(401, 'Invalid email or password.');
      }

      const user = mapUser(row);
      const token = signToken(user);
      res.json({ token, user });
    }),
  );

  app.get(
    '/api/auth/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json({ user: req.user });
    }),
  );

  // ── Public Hotels & Availability ──────────────────────────────────────
  app.get(
    '/api/hotels',
    asyncHandler(async (req, res) => {
      const q = likeTerm(req.query.q ?? req.query.search);
      const city = likeTerm(req.query.city);
      const guests = optionalInteger(req.query.guests, { label: 'Guests', min: 1, max: 12 });
      const minPrice = optionalInteger(req.query.minPrice, { label: 'Min price', min: 1, max: 5000000 });
      const maxPrice = optionalInteger(req.query.maxPrice, { label: 'Max price', min: 1, max: 5000000 });
      const minRating = req.query.minRating != null && req.query.minRating !== ''
        ? ratingValue(req.query.minRating)
        : null;
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
      const { page, pageSize } = pageQuery(req.query);

      const rawCheckIn = typeof req.query.checkIn === 'string' ? req.query.checkIn.trim() : '';
      const rawCheckOut = typeof req.query.checkOut === 'string' ? req.query.checkOut.trim() : '';
      const hasDates = Boolean(rawCheckIn || rawCheckOut);
      if (hasDates) {
        if (!rawCheckIn || !rawCheckOut) {
          throw new HttpError(400, 'Select both check-in and check-out dates.');
        }
        assertStayDates(rawCheckIn, rawCheckOut);
      }

      const params = [];
      const roomConds = ['rt.hotel_id = h.id'];

      if (guests) {
        params.push(guests);
        roomConds.push(`rt.capacity >= $${params.length}`);
      }

      if (hasDates) {
        params.push(rawCheckOut, rawCheckIn);
        const outIdx = params.length - 1;
        const inIdx = params.length;
        roomConds.push(`
          rt.total_units > COALESCE((
            SELECT COUNT(*)::int
            FROM bookings b
            WHERE b.room_type_id = rt.id
              AND b.status IN ('pending', 'confirmed')
              AND b.check_in < $${outIdx}::date
              AND b.check_out > $${inIdx}::date
          ), 0)
        `);
      }

      const hotelConds = [];
      if (q) {
        params.push(`%${q}%`);
        const idx = params.length;
        hotelConds.push(`(h.name ILIKE $${idx} OR h.city ILIKE $${idx} OR h.country ILIKE $${idx})`);
      }
      if (city) {
        params.push(city);
        hotelConds.push(`LOWER(h.city) = LOWER($${params.length})`);
      }
      if (minRating != null) {
        params.push(minRating);
        hotelConds.push(`h.star_rating >= $${params.length}`);
      }

      const priceExpr = `(SELECT MIN(rt.price_per_night) FROM room_types rt WHERE ${roomConds.join(' AND ')})`;
      hotelConds.push(`${priceExpr} IS NOT NULL`);

      if (minPrice != null) {
        params.push(minPrice);
        hotelConds.push(`${priceExpr} >= $${params.length}`);
      }
      if (maxPrice != null) {
        params.push(maxPrice);
        hotelConds.push(`${priceExpr} <= $${params.length}`);
      }

      const whereSql = hotelConds.length ? `WHERE ${hotelConds.join(' AND ')}` : '';
      const orderBy =
        sort === 'price_asc'
          ? 'price_from ASC, h.star_rating DESC, h.name ASC'
          : sort === 'price_desc'
            ? 'price_from DESC, h.star_rating DESC, h.name ASC'
            : sort === 'rating_desc'
              ? 'h.star_rating DESC, price_from ASC, h.name ASC'
              : 'h.star_rating DESC, h.created_at ASC, h.name ASC';

      const countRows = await query(
        `SELECT COUNT(*)::int AS total FROM hotels h ${whereSql}`,
        params,
      );
      const total = Number(countRows[0]?.total || 0);
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const offset = (page - 1) * pageSize;

      const listParams = [...params, pageSize, offset];
      const rows = await query(
        `SELECT h.*, ${priceExpr} AS price_from
         FROM hotels h
         ${whereSql}
         ORDER BY ${orderBy}
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      );

      const cityRows = await query('SELECT DISTINCT city FROM hotels ORDER BY city ASC');

      res.json({
        items: rows.map(mapHotel),
        total,
        page,
        pageSize,
        totalPages,
        cities: cityRows.map((r) => r.city),
      });
    }),
  );

  app.get(
    '/api/hotels/:slugOrId',
    asyncHandler(async (req, res) => {
      const key = String(req.params.slugOrId || '').trim();
      const rawCheckIn = typeof req.query.checkIn === 'string' ? req.query.checkIn.trim() : '';
      const rawCheckOut = typeof req.query.checkOut === 'string' ? req.query.checkOut.trim() : '';
      const hasDates = Boolean(rawCheckIn || rawCheckOut);
      if (hasDates) {
        if (!rawCheckIn || !rawCheckOut) {
          throw new HttpError(400, 'Select both check-in and check-out dates.');
        }
        assertStayDates(rawCheckIn, rawCheckOut);
      }

      const hotelRows = await query(
        UUID_RE.test(key)
          ? `SELECT h.*, (SELECT MIN(price_per_night) FROM room_types WHERE hotel_id = h.id) AS price_from
             FROM hotels h WHERE h.id = $1`
          : `SELECT h.*, (SELECT MIN(price_per_night) FROM room_types WHERE hotel_id = h.id) AS price_from
             FROM hotels h WHERE h.slug = $1`,
        [key],
      );
      const hotelRow = hotelRows[0];
      if (!hotelRow) throw new HttpError(404, 'Hotel not found.');

      const roomRows = hasDates
        ? await query(
            `SELECT rt.*,
              (rt.total_units - COALESCE((
                SELECT COUNT(*)::int
                FROM bookings b
                WHERE b.room_type_id = rt.id
                  AND b.status IN ('pending', 'confirmed')
                  AND b.check_in < $2::date
                  AND b.check_out > $3::date
              ), 0)) AS units_left
             FROM room_types rt
             WHERE rt.hotel_id = $1
             ORDER BY rt.price_per_night ASC, rt.name ASC`,
            [hotelRow.id, rawCheckOut, rawCheckIn],
          )
        : await query(
            `SELECT rt.*, NULL::int AS units_left
             FROM room_types rt
             WHERE rt.hotel_id = $1
             ORDER BY rt.price_per_night ASC, rt.name ASC`,
            [hotelRow.id],
          );

      const rooms = roomRows.map((row) => {
        const mapped = mapRoom(row);
        return {
          ...mapped,
          pricing: hasDates ? priceStay(mapped.pricePerNight, rawCheckIn, rawCheckOut) : null,
        };
      });

      res.json({
        hotel: mapHotel(hotelRow),
        rooms,
      });
    }),
  );

  // ── Guest Bookings & Payments ─────────────────────────────────────────
  app.post(
    '/api/bookings',
    requireAuth,
    asyncHandler(async (req, res) => {
      const roomTypeId = String(req.body.roomTypeId || '').trim();
      assertUuid(roomTypeId, 'Room type');

      const hotelId = req.body.hotelId ? String(req.body.hotelId).trim() : null;
      if (hotelId) assertUuid(hotelId, 'Hotel');

      const checkIn = String(req.body.checkIn || '').trim();
      const checkOut = String(req.body.checkOut || '').trim();
      assertStayDates(checkIn, checkOut);

      const guests = integer(req.body.guests, { label: 'Guests', min: 1, max: 12 });
      const guestName = text(req.body.guestName ?? req.user.fullName, {
        label: 'Guest name',
        min: 2,
        max: 120,
      });
      const guestPhone = phoneValue(req.body.guestPhone ?? req.user.phone);
      const specialRequests = optionalText(req.body.specialRequests, {
        label: 'Special requests',
        min: 1,
        max: 500,
      });

      const createdId = await withTransaction(async (tx) => {
        const roomRows = await tx.query(
          'SELECT * FROM room_types WHERE id = $1 FOR UPDATE',
          [roomTypeId],
        );
        const room = roomRows[0];
        if (!room) throw new HttpError(404, 'Room type not found.');
        if (hotelId && room.hotel_id !== hotelId) {
          throw new HttpError(400, 'Selected room does not belong to that hotel.');
        }
        if (guests > Number(room.capacity)) {
          throw new HttpError(
            400,
            `${room.name} accommodates up to ${room.capacity} guest${room.capacity === 1 ? '' : 's'}.`,
          );
        }

        const countRows = await tx.query(
          `SELECT COUNT(*)::int AS booked
           FROM bookings
           WHERE room_type_id = $1
             AND status IN ('pending', 'confirmed')
             AND check_in < $2::date
             AND check_out > $3::date`,
          [room.id, checkOut, checkIn],
        );
        const booked = Number(countRows[0]?.booked || 0);
        if (booked >= Number(room.total_units)) {
          throw new HttpError(409, 'No rooms of this type are available for the selected dates.');
        }

        const pricing = priceStay(room.price_per_night, checkIn, checkOut);
        const bookingId = crypto.randomUUID();
        const reference = makeReference();

        await tx.query(
          `INSERT INTO bookings (
            id, reference, user_id, hotel_id, room_type_id,
            check_in, check_out, guests, nights, nightly_rate, service_fee, total_price,
            status, payment_status, guest_name, guest_phone, special_requests
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'pending','unpaid',$13,$14,$15)`,
          [
            bookingId,
            reference,
            req.user.id,
            room.hotel_id,
            room.id,
            checkIn,
            checkOut,
            guests,
            pricing.nights,
            pricing.nightlyRate,
            pricing.serviceFee,
            pricing.total,
            guestName,
            guestPhone,
            specialRequests,
          ],
        );

        return bookingId;
      });

      const bookingRow = await fetchBookingById(createdId);
      res.status(201).json({
        booking: hydrateBooking(bookingRow, req.user),
      });
    }),
  );

  app.get(
    '/api/bookings',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rows = await query(
        `${BOOKING_SELECT}
         WHERE b.user_id = $1
         ORDER BY b.created_at DESC`,
        [req.user.id],
      );
      res.json({
        items: rows.map((row) => hydrateBooking(row, req.user)),
      });
    }),
  );

  app.get(
    '/api/bookings/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const row = await fetchBookingById(req.params.id);
      if (!row) throw new HttpError(404, 'Booking not found.');
      if (row.user_id !== req.user.id && req.user.role !== 'admin') {
        throw new HttpError(403, 'You do not have access to this booking.');
      }
      const payments = await fetchBookingPayments(row.id);
      res.json({
        booking: hydrateBooking(row, req.user),
        payments,
      });
    }),
  );

  app.post(
    '/api/bookings/:id/pay',
    requireAuth,
    asyncHandler(async (req, res) => {
      assertUuid(req.params.id, 'Booking');
      const method = typeof req.body.method === 'string' && VALID_PAYMENT_METHODS.has(req.body.method)
        ? req.body.method
        : 'card';
      const note = optionalText(req.body.note, { label: 'Payment note', min: 1, max: 160 }) ||
        (method === 'card' ? 'Card ending in 4242' : method === 'bank_transfer' ? 'Instant bank transfer' : 'Digital wallet');

      await withTransaction(async (tx) => {
        const rows = await tx.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [req.params.id]);
        const booking = rows[0];
        if (!booking) throw new HttpError(404, 'Booking not found.');
        if (booking.user_id !== req.user.id) {
          throw new HttpError(403, 'Only the booking guest can submit payment.');
        }
        if (booking.status !== 'pending' && booking.status !== 'confirmed') {
          throw new HttpError(400, 'Closed bookings cannot be paid.');
        }
        if (booking.payment_status !== 'unpaid') {
          throw new HttpError(400, 'This booking has already been paid.');
        }

        await tx.query(
          `INSERT INTO payments (id, booking_id, amount, method, status, note)
           VALUES ($1, $2, $3, $4, 'paid', $5)`,
          [crypto.randomUUID(), booking.id, booking.total_price, method, note],
        );
        await tx.query(
          "UPDATE bookings SET payment_status = 'paid' WHERE id = $1",
          [booking.id],
        );
      });

      const updated = await fetchBookingById(req.params.id);
      const payments = await fetchBookingPayments(req.params.id);
      res.json({
        booking: hydrateBooking(updated, req.user),
        payments,
      });
    }),
  );

  app.post(
    '/api/bookings/:id/cancel',
    requireAuth,
    asyncHandler(async (req, res) => {
      assertUuid(req.params.id, 'Booking');

      await withTransaction(async (tx) => {
        const rows = await tx.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [req.params.id]);
        const booking = rows[0];
        if (!booking) throw new HttpError(404, 'Booking not found.');
        if (booking.user_id !== req.user.id) {
          throw new HttpError(403, 'Only the booking guest can cancel this stay.');
        }
        if (booking.status !== 'pending' && booking.status !== 'confirmed') {
          throw new HttpError(400, 'This booking is already closed.');
        }
        if (!canGuestCancel(booking)) {
          throw new HttpError(
            400,
            'Self-service cancellation is available up to 2 days before check-in. Contact the hotel directly for last-minute changes.',
          );
        }

        const nextPaymentStatus = booking.payment_status === 'paid' ? 'refunded' : booking.payment_status;
        await tx.query(
          'UPDATE bookings SET status = $1, payment_status = $2 WHERE id = $3',
          ['cancelled', nextPaymentStatus, booking.id],
        );

        if (booking.payment_status === 'paid') {
          await tx.query(
            `INSERT INTO payments (id, booking_id, amount, method, status, note)
             VALUES ($1, $2, $3, $4, 'refunded', $5)`,
            [
              crypto.randomUUID(),
              booking.id,
              booking.total_price,
              'card',
              'Full refund issued upon guest cancellation',
            ],
          );
        }
      });

      const updated = await fetchBookingById(req.params.id);
      const payments = await fetchBookingPayments(req.params.id);
      res.json({
        booking: hydrateBooking(updated, req.user),
        payments,
      });
    }),
  );

  // ── Admin Console ─────────────────────────────────────────────────────
  app.get(
    '/api/admin/overview',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const [statsRow] = await query(`
        SELECT
          (SELECT COUNT(*)::int FROM hotels) AS total_hotels,
          (SELECT COUNT(*)::int FROM room_types) AS total_room_types,
          (SELECT COALESCE(SUM(total_units), 0)::int FROM room_types) AS total_units,
          (SELECT COUNT(*)::int FROM bookings WHERE status = 'pending') AS pending_bookings,
          (SELECT COUNT(*)::int FROM bookings WHERE status = 'confirmed') AS confirmed_bookings,
          (SELECT COALESCE(SUM(total_price), 0)::int FROM bookings WHERE payment_status = 'paid') AS paid_revenue
      `);

      res.json({
        totalHotels: Number(statsRow.total_hotels),
        totalRoomTypes: Number(statsRow.total_room_types),
        totalUnits: Number(statsRow.total_units),
        pendingBookings: Number(statsRow.pending_bookings),
        confirmedBookings: Number(statsRow.confirmed_bookings),
        paidRevenue: Number(statsRow.paid_revenue),
      });
    }),
  );

  app.get(
    '/api/admin/bookings',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const q = likeTerm(req.query.q);
      const { page, pageSize } = pageQuery({ ...req.query, pageSize: req.query.pageSize || 12 });

      const conds = [];
      const params = [];

      if (status) {
        if (!VALID_BOOKING_STATUSES.has(status)) {
          throw new HttpError(400, 'Invalid booking status filter.');
        }
        params.push(status);
        conds.push(`b.status = $${params.length}`);
      }

      if (q) {
        params.push(`%${q}%`);
        const idx = params.length;
        conds.push(`(b.reference ILIKE $${idx} OR b.guest_name ILIKE $${idx} OR h.name ILIKE $${idx} OR u.email ILIKE $${idx})`);
      }

      const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
      const countRows = await query(
        `SELECT COUNT(*)::int AS total
         FROM bookings b
         JOIN hotels h ON h.id = b.hotel_id
         JOIN users u ON u.id = b.user_id
         ${whereSql}`,
        params,
      );
      const total = Number(countRows[0]?.total || 0);
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const offset = (page - 1) * pageSize;

      const listParams = [...params, pageSize, offset];
      const rows = await query(
        `${BOOKING_SELECT}
         ${whereSql}
         ORDER BY
           CASE b.status WHEN 'pending' THEN 0 WHEN 'confirmed' THEN 1 ELSE 2 END,
           b.created_at DESC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      );

      res.json({
        items: rows.map((row) => hydrateBooking(row, req.user)),
        total,
        page,
        pageSize,
        totalPages,
      });
    }),
  );

  app.post(
    '/api/admin/bookings/:id/confirm',
    requireAdmin,
    asyncHandler(async (req, res) => {
      assertUuid(req.params.id, 'Booking');
      await withTransaction(async (tx) => {
        const rows = await tx.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [req.params.id]);
        const booking = rows[0];
        if (!booking) throw new HttpError(404, 'Booking not found.');
        if (booking.status !== 'pending') {
          throw new HttpError(400, 'Only pending bookings can be confirmed.');
        }
        await tx.query("UPDATE bookings SET status = 'confirmed' WHERE id = $1", [booking.id]);
      });

      const updated = await fetchBookingById(req.params.id);
      res.json({ booking: hydrateBooking(updated, req.user) });
    }),
  );

  async function adminCloseBooking(req, targetStatus, refundNote) {
    assertUuid(req.params.id, 'Booking');
    await withTransaction(async (tx) => {
      const rows = await tx.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [req.params.id]);
      const booking = rows[0];
      if (!booking) throw new HttpError(404, 'Booking not found.');

      if (targetStatus === 'rejected' && booking.status !== 'pending') {
        throw new HttpError(400, 'Only pending bookings can be rejected.');
      }
      if (targetStatus === 'cancelled' && booking.status !== 'pending' && booking.status !== 'confirmed') {
        throw new HttpError(400, 'This booking is already closed.');
      }

      const nextPaymentStatus = booking.payment_status === 'paid' ? 'refunded' : booking.payment_status;
      await tx.query(
        'UPDATE bookings SET status = $1, payment_status = $2 WHERE id = $3',
        [targetStatus, nextPaymentStatus, booking.id],
      );

      if (booking.payment_status === 'paid') {
        await tx.query(
          `INSERT INTO payments (id, booking_id, amount, method, status, note)
           VALUES ($1, $2, $3, $4, 'refunded', $5)`,
          [crypto.randomUUID(), booking.id, booking.total_price, 'card', refundNote],
        );
      }
    });

    const updated = await fetchBookingById(req.params.id);
    return hydrateBooking(updated, req.user);
  }

  app.post(
    '/api/admin/bookings/:id/reject',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const booking = await adminCloseBooking(req, 'rejected', 'Full refund issued after booking decline');
      res.json({ booking });
    }),
  );

  app.post(
    '/api/admin/bookings/:id/cancel',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const booking = await adminCloseBooking(req, 'cancelled', 'Full refund issued by property administrator');
      res.json({ booking });
    }),
  );

  app.get(
    '/api/admin/hotels',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const hotelRows = await query(
        `SELECT h.*, (SELECT MIN(price_per_night) FROM room_types WHERE hotel_id = h.id) AS price_from
         FROM hotels h
         ORDER BY h.created_at DESC, h.name ASC`,
      );
      const roomRows = await query(
        'SELECT * FROM room_types ORDER BY price_per_night ASC, name ASC',
      );
      const roomsByHotel = new Map();
      for (const row of roomRows) {
        const list = roomsByHotel.get(row.hotel_id) || [];
        list.push(mapRoom(row));
        roomsByHotel.set(row.hotel_id, list);
      }
      res.json({
        items: hotelRows.map((h) => ({
          ...mapHotel(h),
          rooms: roomsByHotel.get(h.id) || [],
        })),
      });
    }),
  );

  app.post(
    '/api/admin/hotels',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const input = hotelInput(req.body);
      const id = crypto.randomUUID();
      const slug = await uniqueHotelSlug(input.name);

      const rows = await query(
        `INSERT INTO hotels (
          id, name, slug, city, country, address, description,
          phone, email, star_rating, check_in_time, check_out_time, policies, image_url
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
        RETURNING *, NULL::int AS price_from`,
        [
          id,
          input.name,
          slug,
          input.city,
          input.country,
          input.address,
          input.description,
          input.phone,
          input.email,
          input.starRating,
          input.checkInTime,
          input.checkOutTime,
          input.policies,
          input.imageUrl,
        ],
      );

      res.status(201).json({ hotel: { ...mapHotel(rows[0]), rooms: [] } });
    }),
  );

  app.put(
    '/api/admin/hotels/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      assertUuid(req.params.id, 'Hotel');
      const input = hotelInput(req.body);
      const slug = await uniqueHotelSlug(input.name, req.params.id);

      const rows = await query(
        `UPDATE hotels
         SET name = $1, slug = $2, city = $3, country = $4, address = $5, description = $6,
             phone = $7, email = $8, star_rating = $9, check_in_time = $10, check_out_time = $11,
             policies = $12, image_url = $13
         WHERE id = $14
         RETURNING *, (SELECT MIN(price_per_night) FROM room_types WHERE hotel_id = hotels.id) AS price_from`,
        [
          input.name,
          slug,
          input.city,
          input.country,
          input.address,
          input.description,
          input.phone,
          input.email,
          input.starRating,
          input.checkInTime,
          input.checkOutTime,
          input.policies,
          input.imageUrl,
          req.params.id,
        ],
      );
      if (!rows[0]) throw new HttpError(404, 'Hotel not found.');
      res.json({ hotel: mapHotel(rows[0]) });
    }),
  );

  app.delete(
    '/api/admin/hotels/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      assertUuid(req.params.id, 'Hotel');
      try {
        const rows = await query('DELETE FROM hotels WHERE id = $1 RETURNING id', [req.params.id]);
        if (!rows[0]) throw new HttpError(404, 'Hotel not found.');
        res.json({ deleted: true, id: req.params.id });
      } catch (error) {
        if (isForeignKeyViolation(error)) {
          throw new HttpError(409, 'Cannot delete a hotel that has existing bookings.');
        }
        throw error;
      }
    }),
  );

  app.post(
    '/api/admin/hotels/:hotelId/rooms',
    requireAdmin,
    asyncHandler(async (req, res) => {
      assertUuid(req.params.hotelId, 'Hotel');
      const hotelRows = await query('SELECT id FROM hotels WHERE id = $1', [req.params.hotelId]);
      if (!hotelRows[0]) throw new HttpError(404, 'Hotel not found.');

      const input = roomInput(req.body);
      const id = crypto.randomUUID();
      const rows = await query(
        `INSERT INTO room_types (
          id, hotel_id, name, description, capacity, price_per_night, total_units, amenities, image_url
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        RETURNING *, NULL::int AS units_left`,
        [
          id,
          req.params.hotelId,
          input.name,
          input.description,
          input.capacity,
          input.pricePerNight,
          input.totalUnits,
          JSON.stringify(input.amenities),
          input.imageUrl,
        ],
      );
      res.status(201).json({ room: mapRoom(rows[0]) });
    }),
  );

  app.put(
    '/api/admin/rooms/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      assertUuid(req.params.id, 'Room type');
      const input = roomInput(req.body);
      const rows = await query(
        `UPDATE room_types
         SET name = $1, description = $2, capacity = $3, price_per_night = $4,
             total_units = $5, amenities = $6, image_url = $7
         WHERE id = $8
         RETURNING *, NULL::int AS units_left`,
        [
          input.name,
          input.description,
          input.capacity,
          input.pricePerNight,
          input.totalUnits,
          JSON.stringify(input.amenities),
          input.imageUrl,
          req.params.id,
        ],
      );
      if (!rows[0]) throw new HttpError(404, 'Room type not found.');
      res.json({ room: mapRoom(rows[0]) });
    }),
  );

  app.delete(
    '/api/admin/rooms/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      assertUuid(req.params.id, 'Room type');
      try {
        const rows = await query('DELETE FROM room_types WHERE id = $1 RETURNING id', [req.params.id]);
        if (!rows[0]) throw new HttpError(404, 'Room type not found.');
        res.json({ deleted: true, id: req.params.id });
      } catch (error) {
        if (isForeignKeyViolation(error)) {
          throw new HttpError(409, 'Cannot delete a room type that has existing bookings.');
        }
        throw error;
      }
    }),
  );

  // Serve built client in standalone local/self-hosted production if present
  if (!process.env.VERCEL) {
    const srcDir = path.dirname(fileURLToPath(import.meta.url));
    const clientDist = path.resolve(srcDir, '../../client/dist');
    if (fs.existsSync(clientDist)) {
      app.use(express.static(clientDist));
      app.get(/^(?!\/api).*/, (_req, res) => {
        res.sendFile(path.join(clientDist, 'index.html'));
      });
    }
  }

  app.use('/api', (_req, _res, next) => {
    next(new HttpError(404, 'API endpoint not found.'));
  });

  app.use((err, _req, res, _next) => {
    const status = err instanceof HttpError ? err.status : 500;
    if (status >= 500) {
      console.error(err);
    }
    res.status(status).json({
      error: status >= 500 ? 'Something went wrong on the server.' : err.message,
    });
  });

  return app;
}
