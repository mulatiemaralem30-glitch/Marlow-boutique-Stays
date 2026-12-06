import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatCurrency, formatDate } from '../utils/format.js';

const EMPTY_HOTEL = {
  name: '',
  city: '',
  country: '',
  address: '',
  description: '',
  phone: '',
  email: '',
  starRating: 4.6,
  checkInTime: '14:00',
  checkOutTime: '11:00',
  policies: 'Free cancellation up to 48 hours before check-in.',
  imageUrl: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
};

const EMPTY_ROOM = {
  name: '',
  description: '',
  capacity: 2,
  pricePerNight: 220,
  totalUnits: 3,
  amenities: 'Wi-Fi, Breakfast Included, Rain Shower',
  imageUrl: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80',
};

export default function AdminPage() {
  const [tab, setTab] = useState('bookings');
  const [overview, setOverview] = useState(null);

  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [bookingBusyId, setBookingBusyId] = useState('');

  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Hotel Modal State
  const [hotelModal, setHotelModal] = useState(null); // { mode: 'create'|'edit', id?, form }
  const [hotelSaving, setHotelSaving] = useState(false);

  // Room Modal State
  const [roomModal, setRoomModal] = useState(null); // { mode: 'create'|'edit', hotelId, hotelName, id?, form }
  const [roomSaving, setRoomSaving] = useState(false);

  const loadOverviewAndHotels = useCallback(async () => {
    const [ov, ht] = await Promise.all([api.admin.overview(), api.admin.hotels()]);
    setOverview(ov);
    setHotels(ht.items);
  }, []);

  const loadBookings = useCallback(async () => {
    const res = await api.admin.bookings({
      status: statusFilter || undefined,
      q: searchTerm.trim() || undefined,
    });
    setBookings(res.items);
  }, [statusFilter, searchTerm]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([loadOverviewAndHotels(), loadBookings()])
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadOverviewAndHotels, loadBookings]);

  async function runBookingAction(id, action) {
    setBookingBusyId(id);
    setError('');
    try {
      const fn =
        action === 'confirm'
          ? api.admin.confirmBooking
          : action === 'reject'
            ? api.admin.rejectBooking
            : api.admin.cancelBooking;
      await fn(id);
      await Promise.all([loadBookings(), loadOverviewAndHotels()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBookingBusyId('');
    }
  }

  async function saveHotel(e) {
    e.preventDefault();
    if (!hotelModal) return;
    setHotelSaving(true);
    setError('');
    try {
      const payload = {
        ...hotelModal.form,
        starRating: Number(hotelModal.form.starRating),
      };
      if (hotelModal.mode === 'create') {
        await api.admin.createHotel(payload);
      } else {
        await api.admin.updateHotel(hotelModal.id, payload);
      }
      setHotelModal(null);
      await loadOverviewAndHotels();
    } catch (err) {
      setError(err.message);
    } finally {
      setHotelSaving(false);
    }
  }

  async function removeHotel(hotel) {
    if (!window.confirm(`Delete "${hotel.name}" and all its room types?`)) return;
    setError('');
    try {
      await api.admin.deleteHotel(hotel.id);
      await loadOverviewAndHotels();
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveRoom(e) {
    e.preventDefault();
    if (!roomModal) return;
    setRoomSaving(true);
    setError('');
    try {
      const payload = {
        ...roomModal.form,
        capacity: Number(roomModal.form.capacity),
        pricePerNight: Number(roomModal.form.pricePerNight),
        totalUnits: Number(roomModal.form.totalUnits),
      };
      if (roomModal.mode === 'create') {
        await api.admin.createRoom(roomModal.hotelId, payload);
      } else {
        await api.admin.updateRoom(roomModal.id, payload);
      }
      setRoomModal(null);
      await loadOverviewAndHotels();
    } catch (err) {
      setError(err.message);
    } finally {
      setRoomSaving(false);
    }
  }

  async function removeRoom(room) {
    if (!window.confirm(`Delete room type "${room.name}"?`)) return;
    setError('');
    try {
      await api.admin.deleteRoom(room.id);
      await loadOverviewAndHotels();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 pb-20 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-800">
            Host Operations
          </p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-stone-900">
            Admin Console
          </h1>
        </div>

        <div className="flex rounded-xl border border-stone-200 bg-white p-1">
          {[
            { id: 'bookings', label: 'Reservations' },
            { id: 'properties', label: 'Hotels & Rooms' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab === item.id
                  ? 'bg-stone-900 text-amber-50'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {overview && (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: 'Properties', value: overview.totalHotels },
            { label: 'Room Types', value: overview.totalRoomTypes },
            { label: 'Pending Requests', value: overview.pendingBookings },
            { label: 'Confirmed Stays', value: overview.confirmedBookings },
            { label: 'Paid Revenue', value: formatCurrency(overview.paidRevenue) },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
            >
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                {stat.label}
              </p>
              <p className="mt-1.5 font-display text-3xl font-semibold text-stone-900">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {tab === 'bookings' ? (
        <section className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {['', 'pending', 'confirmed', 'rejected', 'cancelled'].map((st) => (
                <button
                  key={st || 'all'}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold capitalize transition ${
                    statusFilter === st
                      ? 'border-stone-900 bg-stone-900 text-white'
                      : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  {st || 'All'}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ref, guest, or hotel..."
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm sm:w-72"
            />
          </div>

          {loading && bookings.length === 0 ? (
            <div className="mt-6 h-56 animate-pulse rounded-2xl bg-stone-200" />
          ) : bookings.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-600">
              No reservations match your filter.
            </div>
          ) : (
            <div className="mt-5 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
                  <thead className="bg-stone-50 text-xs font-semibold uppercase tracking-wider text-stone-500">
                    <tr>
                      <th className="px-4 py-3.5">Ref & Guest</th>
                      <th className="px-4 py-3.5">Property & Room</th>
                      <th className="px-4 py-3.5">Dates</th>
                      <th className="px-4 py-3.5">Total</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {bookings.map((b) => (
                      <tr key={b.id} className="hover:bg-stone-50/60">
                        <td className="px-4 py-4">
                          <p className="font-mono text-xs font-semibold text-stone-500">
                            {b.reference}
                          </p>
                          <p className="font-medium text-stone-900">{b.guestName}</p>
                          <p className="text-xs text-stone-500">{b.guestEmail}</p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-stone-900">{b.hotelName}</p>
                          <p className="text-xs text-stone-500">{b.roomName}</p>
                        </td>
                        <td className="px-4 py-4 text-xs text-stone-700">
                          <p>{formatDate(b.checkIn)}</p>
                          <p className="text-stone-500">to {formatDate(b.checkOut)}</p>
                        </td>
                        <td className="px-4 py-4 font-semibold text-stone-900">
                          {formatCurrency(b.totalPrice)}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge value={b.status} />
                            <StatusBadge value={b.paymentStatus} />
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            {b.actions?.confirm && (
                              <button
                                type="button"
                                disabled={bookingBusyId === b.id}
                                onClick={() => runBookingAction(b.id, 'confirm')}
                                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                              >
                                Confirm
                              </button>
                            )}
                            {b.actions?.reject && (
                              <button
                                type="button"
                                disabled={bookingBusyId === b.id}
                                onClick={() => runBookingAction(b.id, 'reject')}
                                className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                              >
                                Reject
                              </button>
                            )}
                            {!b.actions?.confirm && b.actions?.adminCancel && (
                              <button
                                type="button"
                                disabled={bookingBusyId === b.id}
                                onClick={() => runBookingAction(b.id, 'cancel')}
                                className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-stone-900">
              Portfolio ({hotels.length} properties)
            </h2>
            <button
              type="button"
              onClick={() => setHotelModal({ mode: 'create', form: { ...EMPTY_HOTEL } })}
              className="rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-amber-50 hover:bg-stone-800"
            >
              + Add Property
            </button>
          </div>

          <div className="mt-5 space-y-5">
            {hotels.map((hotel) => (
              <div
                key={hotel.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                      {hotel.city}, {hotel.country} · ★ {hotel.starRating.toFixed(1)}
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-semibold text-stone-900">
                      {hotel.name}
                    </h3>
                    <p className="text-xs text-stone-500">{hotel.address}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setRoomModal({
                          mode: 'create',
                          hotelId: hotel.id,
                          hotelName: hotel.name,
                          form: { ...EMPTY_ROOM },
                        })
                      }
                      className="rounded-xl border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                    >
                      + Add Room
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setHotelModal({
                          mode: 'edit',
                          id: hotel.id,
                          form: {
                            name: hotel.name,
                            city: hotel.city,
                            country: hotel.country,
                            address: hotel.address,
                            description: hotel.description,
                            phone: hotel.phone || '',
                            email: hotel.email || '',
                            starRating: hotel.starRating,
                            checkInTime: hotel.checkInTime,
                            checkOutTime: hotel.checkOutTime,
                            policies: hotel.policies,
                            imageUrl: hotel.imageUrl,
                          },
                        })
                      }
                      className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                    >
                      Edit Hotel
                    </button>
                    <button
                      type="button"
                      onClick={() => removeHotel(hotel)}
                      className="rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {hotel.rooms.length === 0 ? (
                    <p className="text-xs text-stone-500">
                      No room types yet. Add one so guests can book this property.
                    </p>
                  ) : (
                    hotel.rooms.map((room) => (
                      <div
                        key={room.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 px-4 py-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-stone-900">{room.name}</p>
                          <p className="text-xs text-stone-600">
                            {formatCurrency(room.pricePerNight)}/night · Sleeps {room.capacity} ·{' '}
                            {room.totalUnits} unit{room.totalUnits === 1 ? '' : 's'}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setRoomModal({
                                mode: 'edit',
                                hotelId: hotel.id,
                                hotelName: hotel.name,
                                id: room.id,
                                form: {
                                  name: room.name,
                                  description: room.description,
                                  capacity: room.capacity,
                                  pricePerNight: room.pricePerNight,
                                  totalUnits: room.totalUnits,
                                  amenities: room.amenities.join(', '),
                                  imageUrl: room.imageUrl,
                                },
                              })
                            }
                            className="text-xs font-semibold text-stone-700 hover:text-amber-800"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => removeRoom(room)}
                            className="text-xs font-semibold text-rose-700 hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Hotel Create/Edit Modal */}
      {hotelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-stone-900">
                {hotelModal.mode === 'create' ? 'Add New Property' : 'Edit Property'}
              </h3>
              <button
                type="button"
                onClick={() => setHotelModal(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={saveHotel} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold uppercase text-stone-600">Hotel Name</label>
                <input
                  required
                  value={hotelModal.form.name}
                  onChange={(e) =>
                    setHotelModal((m) => ({ ...m, form: { ...m.form, name: e.target.value } }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase text-stone-600">City</label>
                <input
                  required
                  value={hotelModal.form.city}
                  onChange={(e) =>
                    setHotelModal((m) => ({ ...m, form: { ...m.form, city: e.target.value } }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase text-stone-600">Country</label>
                <input
                  required
                  value={hotelModal.form.country}
                  onChange={(e) =>
                    setHotelModal((m) => ({ ...m, form: { ...m.form, country: e.target.value } }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold uppercase text-stone-600">Address</label>
                <input
                  required
                  value={hotelModal.form.address}
                  onChange={(e) =>
                    setHotelModal((m) => ({ ...m, form: { ...m.form, address: e.target.value } }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold uppercase text-stone-600">
                  Description (min 20 chars)
                </label>
                <textarea
                  required
                  minLength={20}
                  rows={3}
                  value={hotelModal.form.description}
                  onChange={(e) =>
                    setHotelModal((m) => ({
                      ...m,
                      form: { ...m.form, description: e.target.value },
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase text-stone-600">Phone</label>
                <input
                  value={hotelModal.form.phone}
                  onChange={(e) =>
                    setHotelModal((m) => ({ ...m, form: { ...m.form, phone: e.target.value } }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase text-stone-600">Email</label>
                <input
                  type="email"
                  value={hotelModal.form.email}
                  onChange={(e) =>
                    setHotelModal((m) => ({ ...m, form: { ...m.form, email: e.target.value } }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase text-stone-600">
                  Star Rating (1–5)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="5"
                  required
                  value={hotelModal.form.starRating}
                  onChange={(e) =>
                    setHotelModal((m) => ({
                      ...m,
                      form: { ...m.form, starRating: e.target.value },
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold uppercase text-stone-600">Check-in</label>
                  <input
                    required
                    value={hotelModal.form.checkInTime}
                    onChange={(e) =>
                      setHotelModal((m) => ({
                        ...m,
                        form: { ...m.form, checkInTime: e.target.value },
                      }))
                    }
                    placeholder="14:00"
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-stone-600">Check-out</label>
                  <input
                    required
                    value={hotelModal.form.checkOutTime}
                    onChange={(e) =>
                      setHotelModal((m) => ({
                        ...m,
                        form: { ...m.form, checkOutTime: e.target.value },
                      }))
                    }
                    placeholder="11:00"
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold uppercase text-stone-600">
                  Photo URL (http/https)
                </label>
                <input
                  type="url"
                  required
                  value={hotelModal.form.imageUrl}
                  onChange={(e) =>
                    setHotelModal((m) => ({ ...m, form: { ...m.form, imageUrl: e.target.value } }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold uppercase text-stone-600">
                  Policies (min 10 chars)
                </label>
                <textarea
                  required
                  minLength={10}
                  rows={2}
                  value={hotelModal.form.policies}
                  onChange={(e) =>
                    setHotelModal((m) => ({ ...m, form: { ...m.form, policies: e.target.value } }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setHotelModal(null)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={hotelSaving}
                  className="rounded-xl bg-stone-900 px-5 py-2 text-sm font-semibold text-amber-50 hover:bg-stone-800 disabled:opacity-60"
                >
                  {hotelSaving ? 'Saving…' : 'Save Property'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Room Create/Edit Modal */}
      {roomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                  {roomModal.hotelName}
                </p>
                <h3 className="font-display text-2xl font-semibold text-stone-900">
                  {roomModal.mode === 'create' ? 'Add Room Type' : 'Edit Room Type'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRoomModal(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={saveRoom} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold uppercase text-stone-600">Room Name</label>
                <input
                  required
                  value={roomModal.form.name}
                  onChange={(e) =>
                    setRoomModal((m) => ({ ...m, form: { ...m.form, name: e.target.value } }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase text-stone-600">
                  Description (min 10 chars)
                </label>
                <textarea
                  required
                  minLength={10}
                  rows={2}
                  value={roomModal.form.description}
                  onChange={(e) =>
                    setRoomModal((m) => ({
                      ...m,
                      form: { ...m.form, description: e.target.value },
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase text-stone-600">Capacity</label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    required
                    value={roomModal.form.capacity}
                    onChange={(e) =>
                      setRoomModal((m) => ({
                        ...m,
                        form: { ...m.form, capacity: e.target.value },
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-stone-600">
                    Price / Night
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="5000000"
                    required
                    value={roomModal.form.pricePerNight}
                    onChange={(e) =>
                      setRoomModal((m) => ({
                        ...m,
                        form: { ...m.form, pricePerNight: e.target.value },
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-stone-600">Units</label>
                  <input
                    type="number"
                    min="1"
                    max="200"
                    required
                    value={roomModal.form.totalUnits}
                    onChange={(e) =>
                      setRoomModal((m) => ({
                        ...m,
                        form: { ...m.form, totalUnits: e.target.value },
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase text-stone-600">
                  Amenities (comma separated)
                </label>
                <input
                  value={roomModal.form.amenities}
                  onChange={(e) =>
                    setRoomModal((m) => ({
                      ...m,
                      form: { ...m.form, amenities: e.target.value },
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase text-stone-600">
                  Photo URL (http/https)
                </label>
                <input
                  type="url"
                  required
                  value={roomModal.form.imageUrl}
                  onChange={(e) =>
                    setRoomModal((m) => ({
                      ...m,
                      form: { ...m.form, imageUrl: e.target.value },
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRoomModal(null)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={roomSaving}
                  className="rounded-xl bg-stone-900 px-5 py-2 text-sm font-semibold text-amber-50 hover:bg-stone-800 disabled:opacity-60"
                >
                  {roomSaving ? 'Saving…' : 'Save Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
