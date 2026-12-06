import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import request from 'supertest';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'marlow-test-'));
process.env.DATA_DIR = tempDir;
process.env.JWT_SECRET = 'test-secret-marlow-123456';

const { initDb, closeDb } = await import('../src/db.js');
const { seedIfEmpty } = await import('../src/seed.js');
const { addDaysISO, todayISO } = await import('../src/dates.js');
const { createApp } = await import('../src/app.js');

let app;
let guestToken;
let adminToken;

before(async () => {
  await initDb();
  await seedIfEmpty();
  app = createApp();

  const guestLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'guest@marlow.test', password: 'GuestPass123!' });
  assert.equal(guestLogin.status, 200);
  guestToken = guestLogin.body.token;

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@marlow.test', password: 'AdminPass123!' });
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.body.token;
});

after(async () => {
  await closeDb();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('health endpoint reports ok and pglite', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.database, 'pglite');
});

test('register creates guest account and rejects duplicate email', async () => {
  const email = `traveler-${Date.now()}@example.com`;
  const created = await request(app).post('/api/auth/register').send({
    fullName: 'Elena Rostova',
    email,
    password: 'Password123!',
    phone: '+1 212 555 0199',
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.user.role, 'guest');
  assert.ok(created.body.token);

  const dup = await request(app).post('/api/auth/register').send({
    fullName: 'Elena Two',
    email,
    password: 'Password123!',
  });
  assert.equal(dup.status, 409);

  const me = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${created.body.token}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, email);
});

test('hotels list supports pagination, search, and hotel detail availability', async () => {
  const page1 = await request(app).get('/api/hotels?page=1&pageSize=9');
  assert.equal(page1.status, 200);
  assert.equal(page1.body.items.length, 9);
  assert.equal(page1.body.total, 12);
  assert.equal(page1.body.totalPages, 2);

  const search = await request(app).get('/api/hotels?q=Kyoto');
  assert.equal(search.status, 200);
  assert.equal(search.body.items.length, 1);
  assert.equal(search.body.items[0].slug, 'kamo-river-ryokan');

  const today = todayISO();
  const checkIn = addDaysISO(today, 60);
  const checkOut = addDaysISO(today, 63);
  const detail = await request(app).get(
    `/api/hotels/kamo-river-ryokan?checkIn=${checkIn}&checkOut=${checkOut}`,
  );
  assert.equal(detail.status, 200);
  assert.equal(detail.body.hotel.name, 'Kamo River Ryokan');
  assert.equal(detail.body.rooms.length, 2);
  assert.equal(detail.body.rooms[0].pricing.nights, 3);
  assert.equal(detail.body.rooms[0].unitsLeft, detail.body.rooms[0].totalUnits);
});

test('booking lifecycle: capacity guard, inventory exhaustion, pay, and cancel refund', async () => {
  const detail = await request(app).get('/api/hotels/kamo-river-ryokan');
  const suite = detail.body.rooms.find((r) => r.totalUnits === 2);
  assert.ok(suite);

  const today = todayISO();
  const checkIn = addDaysISO(today, 90);
  const checkOut = addDaysISO(today, 92);

  // Exceeds room capacity
  const overCap = await request(app)
    .post('/api/bookings')
    .set('Authorization', `Bearer ${guestToken}`)
    .send({
      roomTypeId: suite.id,
      checkIn,
      checkOut,
      guests: suite.capacity + 1,
      guestName: 'Julian Mercer',
    });
  assert.equal(overCap.status, 400);

  // Book both units
  const first = await request(app)
    .post('/api/bookings')
    .set('Authorization', `Bearer ${guestToken}`)
    .send({
      roomTypeId: suite.id,
      checkIn,
      checkOut,
      guests: 2,
      guestName: 'Julian Mercer',
      specialRequests: 'Early check-in if available.',
    });
  assert.equal(first.status, 201);
  assert.equal(first.body.booking.status, 'pending');
  assert.equal(first.body.booking.paymentStatus, 'unpaid');

  const second = await request(app)
    .post('/api/bookings')
    .set('Authorization', `Bearer ${guestToken}`)
    .send({
      roomTypeId: suite.id,
      checkIn,
      checkOut,
      guests: 2,
      guestName: 'Julian Mercer',
    });
  assert.equal(second.status, 201);

  // Overlapping 3rd booking must be rejected with 409
  const third = await request(app)
    .post('/api/bookings')
    .set('Authorization', `Bearer ${guestToken}`)
    .send({
      roomTypeId: suite.id,
      checkIn: addDaysISO(today, 91),
      checkOut: addDaysISO(today, 93),
      guests: 2,
      guestName: 'Julian Mercer',
    });
  assert.equal(third.status, 409);

  // Pay first booking
  const paid = await request(app)
    .post(`/api/bookings/${first.body.booking.id}/pay`)
    .set('Authorization', `Bearer ${guestToken}`)
    .send({ method: 'card' });
  assert.equal(paid.status, 200);
  assert.equal(paid.body.booking.paymentStatus, 'paid');
  assert.equal(paid.body.payments.length, 1);

  // Guest cancels paid booking (> 2 days before check-in) -> refunded + frees unit
  const cancelled = await request(app)
    .post(`/api/bookings/${first.body.booking.id}/cancel`)
    .set('Authorization', `Bearer ${guestToken}`)
    .send();
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.booking.status, 'cancelled');
  assert.equal(cancelled.body.booking.paymentStatus, 'refunded');
  assert.equal(cancelled.body.payments.length, 2);

  // Now the overlapping booking succeeds again
  const retry = await request(app)
    .post('/api/bookings')
    .set('Authorization', `Bearer ${guestToken}`)
    .send({
      roomTypeId: suite.id,
      checkIn: addDaysISO(today, 91),
      checkOut: addDaysISO(today, 93),
      guests: 2,
      guestName: 'Julian Mercer',
    });
  assert.equal(retry.status, 201);
});

test('guest cannot cancel within 48 hours of check-in', async () => {
  const detail = await request(app).get('/api/hotels/casa-da-calcada');
  const room = detail.body.rooms[0];
  const today = todayISO();

  const booking = await request(app)
    .post('/api/bookings')
    .set('Authorization', `Bearer ${guestToken}`)
    .send({
      roomTypeId: room.id,
      checkIn: addDaysISO(today, 1),
      checkOut: addDaysISO(today, 3),
      guests: 1,
      guestName: 'Julian Mercer',
    });
  assert.equal(booking.status, 201);
  assert.equal(booking.body.booking.canGuestCancel, false);

  const cancelAttempt = await request(app)
    .post(`/api/bookings/${booking.body.booking.id}/cancel`)
    .set('Authorization', `Bearer ${guestToken}`);
  assert.equal(cancelAttempt.status, 400);
});

test('admin manages hotels, rooms, and booking confirmations', async () => {
  // Non-admin blocked
  const forbidden = await request(app)
    .get('/api/admin/overview')
    .set('Authorization', `Bearer ${guestToken}`);
  assert.equal(forbidden.status, 403);

  const overview = await request(app)
    .get('/api/admin/overview')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(overview.status, 200);
  assert.ok(overview.body.totalHotels >= 12);

  // Create hotel & room
  const createdHotel = await request(app)
    .post('/api/admin/hotels')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      name: 'Villa Solis',
      city: 'Mallorca',
      country: 'Spain',
      address: 'Camino de Deià 12, Mallorca',
      description: 'Sun-bleached limestone finca surrounded by olive groves and sea breezes.',
      phone: '+34 971 555 0112',
      email: 'hola@villasolis.example',
      starRating: 4.8,
      checkInTime: '15:00',
      checkOutTime: '11:00',
      policies: 'Free cancellation up to 48 hours prior to arrival.',
      imageUrl: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
    });
  assert.equal(createdHotel.status, 201);
  const hotelId = createdHotel.body.hotel.id;

  const createdRoom = await request(app)
    .post(`/api/admin/hotels/${hotelId}/rooms`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      name: 'Olive Terrace Suite',
      description: 'Private stone terrace overlooking terraced olive groves.',
      capacity: 2,
      pricePerNight: 280,
      totalUnits: 3,
      amenities: ['Terrace', 'Pool Access', 'Wi-Fi'],
      imageUrl: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80',
    });
  assert.equal(createdRoom.status, 201);

  // Delete room and hotel when no bookings exist
  const delRoom = await request(app)
    .delete(`/api/admin/rooms/${createdRoom.body.room.id}`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(delRoom.status, 200);

  const delHotel = await request(app)
    .delete(`/api/admin/hotels/${hotelId}`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(delHotel.status, 200);

  // Admin confirms a pending booking
  const list = await request(app)
    .get('/api/admin/bookings?status=pending')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(list.status, 200);
  assert.ok(list.body.items.length >= 1);

  const pendingId = list.body.items[0].id;
  const confirmed = await request(app)
    .post(`/api/admin/bookings/${pendingId}/confirm`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.body.booking.status, 'confirmed');
});
