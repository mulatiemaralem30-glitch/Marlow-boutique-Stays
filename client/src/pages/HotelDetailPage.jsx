import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import ImageWithFallback from '../components/ImageWithFallback.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { addDaysISO, formatCurrency, formatDate, todayISO } from '../utils/format.js';

export default function HotelDetailPage() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const today = todayISO();
  const defaultIn = searchParams.get('checkIn') || addDaysISO(today, 7);
  const defaultOut = searchParams.get('checkOut') || addDaysISO(defaultIn, 3);

  const [checkIn, setCheckIn] = useState(defaultIn);
  const [checkOut, setCheckOut] = useState(defaultOut);
  const [guests, setGuests] = useState(Number(searchParams.get('guests') || 2));

  const [hotel, setHotel] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedRoom, setSelectedRoom] = useState(null);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    if (user) {
      setGuestName((prev) => prev || user.fullName || '');
      setGuestPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (!checkIn || !checkOut || checkOut <= checkIn) return;
    let active = true;
    setLoading(true);
    setError('');

    setSearchParams(
      { checkIn, checkOut, guests: String(guests) },
      { replace: true },
    );

    api.hotels
      .detail(slug, { checkIn, checkOut, guests })
      .then((res) => {
        if (!active) return;
        setHotel(res.hotel);
        setRooms(res.rooms);
        setSelectedRoom((prev) => {
          if (!prev) return null;
          return res.rooms.find((r) => r.id === prev.id) || null;
        });
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, checkIn, checkOut, guests, setSearchParams]);

  function openBookingForm(room) {
    if (!user) {
      navigate('/login', {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }
    setBookingError('');
    setSelectedRoom(room);
  }

  async function handleReserve(e) {
    e.preventDefault();
    if (!selectedRoom || !hotel) return;
    setBookingBusy(true);
    setBookingError('');
    try {
      const res = await api.bookings.create({
        hotelId: hotel.id,
        roomTypeId: selectedRoom.id,
        checkIn,
        checkOut,
        guests,
        guestName,
        guestPhone,
        specialRequests,
      });
      navigate(`/bookings/${res.booking.id}`, {
        state: { justCreated: true },
      });
    } catch (err) {
      setBookingError(err.message);
    } finally {
      setBookingBusy(false);
    }
  }

  if (loading && !hotel) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-80 animate-pulse rounded-3xl bg-stone-200" />
      </div>
    );
  }

  if (error && !hotel) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-semibold text-stone-900">Property unavailable</h1>
        <p className="mt-2 text-stone-600">{error}</p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-amber-50"
        >
          Back to all stays
        </Link>
      </div>
    );
  }

  if (!hotel) return null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-20 sm:px-6 lg:px-8">
      <Link to="/" className="inline-flex items-center text-sm font-medium text-stone-600 hover:text-stone-900">
        ← All boutique stays
      </Link>

      <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-3xl border border-stone-200 bg-stone-100 shadow-sm">
            <ImageWithFallback
              src={hotel.imageUrl}
              alt={hotel.name}
              className="aspect-[16/10] w-full object-cover"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-800">
                {hotel.city}, {hotel.country}
              </span>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                ★ {hotel.starRating.toFixed(1)}
              </span>
            </div>

            <h1 className="mt-2 font-display text-4xl font-semibold text-stone-900">
              {hotel.name}
            </h1>
            <p className="mt-1 text-sm text-stone-500">{hotel.address}</p>
            <p className="mt-4 text-sm leading-relaxed text-stone-700">{hotel.description}</p>
          </div>

          <div className="mt-6 space-y-3 border-t border-stone-100 pt-5 text-sm">
            <div className="flex justify-between">
              <span className="text-stone-500">Check-in / Check-out</span>
              <span className="font-medium text-stone-900">
                {hotel.checkInTime} / {hotel.checkOutTime}
              </span>
            </div>
            {(hotel.phone || hotel.email) && (
              <div className="flex justify-between">
                <span className="text-stone-500">Concierge</span>
                <span className="font-medium text-stone-900">
                  {hotel.phone || hotel.email}
                </span>
              </div>
            )}
            <div className="rounded-xl bg-stone-50 p-3.5 text-xs leading-relaxed text-stone-600">
              <span className="font-semibold text-stone-800">House Policies: </span>
              {hotel.policies}
            </div>
          </div>
        </div>
      </div>

      {/* Availability Bar */}
      <div className="mt-10 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-stone-900">
              Live Room Availability
            </h2>
            <p className="text-sm text-stone-500">
              Showing rates and open units for {formatDate(checkIn)} – {formatDate(checkOut)}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Check-in
              </label>
              <input
                type="date"
                value={checkIn}
                min={today}
                onChange={(e) => {
                  const next = e.target.value;
                  setCheckIn(next);
                  if (next && checkOut <= next) setCheckOut(addDaysISO(next, 2));
                }}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Check-out
              </label>
              <input
                type="date"
                value={checkOut}
                min={addDaysISO(checkIn, 1)}
                onChange={(e) => setCheckOut(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Guests
              </label>
              <select
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Guest' : 'Guests'}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
        {error && (
          <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2 text-sm text-rose-700">{error}</p>
        )}
      </div>

      {/* Rooms */}
      <div className="mt-6 space-y-5">
        {rooms.map((room) => {
          const soldOut = room.unitsLeft !== null && room.unitsLeft <= 0;
          const overCapacity = guests > room.capacity;
          const disabled = soldOut || overCapacity;

          return (
            <div
              key={room.id}
              className="grid grid-cols-1 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs md:grid-cols-12"
            >
              <div className="bg-stone-100 md:col-span-4">
                <ImageWithFallback
                  src={room.imageUrl}
                  alt={room.name}
                  className="h-56 w-full object-cover md:h-full"
                />
              </div>

              <div className="flex flex-col justify-between p-6 md:col-span-8">
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-2xl font-semibold text-stone-900">
                        {room.name}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-stone-500">
                        Sleeps up to {room.capacity} guest{room.capacity === 1 ? '' : 's'}
                        {room.unitsLeft !== null && (
                          <span
                            className={`ml-2 font-semibold ${
                              room.unitsLeft === 0 ? 'text-rose-600' : 'text-emerald-700'
                            }`}
                          >
                            · {room.unitsLeft === 0 ? 'Sold out for these dates' : `${room.unitsLeft} left`}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xl font-bold text-stone-900">
                        {formatCurrency(room.pricePerNight)}
                        <span className="text-xs font-normal text-stone-500"> / night</span>
                      </p>
                      {room.pricing && (
                        <p className="text-xs text-stone-500">
                          {formatCurrency(room.pricing.total)} total ({room.pricing.nights} night
                          {room.pricing.nights === 1 ? '' : 's'} + 5% fee)
                        </p>
                      )}
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-stone-600">{room.description}</p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {room.amenities.map((item) => (
                      <span
                        key={item}
                        className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
                  {overCapacity ? (
                    <span className="text-xs font-medium text-amber-800">
                      Reduce guests to {room.capacity} or fewer to book this room.
                    </span>
                  ) : (
                    <span className="text-xs text-stone-500">
                      Pay now or after host confirmation · Free cancellation up to 48h prior
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => openBookingForm(room)}
                    className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
                  >
                    {soldOut ? 'Sold Out' : user ? 'Reserve Room' : 'Sign in to Reserve'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Reservation Drawer / Modal */}
      {selectedRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-amber-800">
                  {hotel.name}
                </p>
                <h3 className="mt-1 font-display text-2xl font-semibold text-stone-900">
                  Confirm Reservation Request
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoom(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 rounded-xl bg-stone-50 p-4 text-sm">
              <p className="font-semibold text-stone-900">{selectedRoom.name}</p>
              <p className="mt-0.5 text-stone-600">
                {formatDate(checkIn)} – {formatDate(checkOut)} · {guests} guest
                {guests === 1 ? '' : 's'}
              </p>
              {selectedRoom.pricing && (
                <div className="mt-3 space-y-1 border-t border-stone-200 pt-2.5 text-xs text-stone-600">
                  <div className="flex justify-between">
                    <span>
                      {formatCurrency(selectedRoom.pricing.nightlyRate)} ×{' '}
                      {selectedRoom.pricing.nights} night
                      {selectedRoom.pricing.nights === 1 ? '' : 's'}
                    </span>
                    <span>{formatCurrency(selectedRoom.pricing.roomSubtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Service fee (5%)</span>
                    <span>{formatCurrency(selectedRoom.pricing.serviceFee)}</span>
                  </div>
                  <div className="flex justify-between pt-1 text-sm font-bold text-stone-900">
                    <span>Total</span>
                    <span>{formatCurrency(selectedRoom.pricing.total)}</span>
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleReserve} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                  Primary Guest Name
                </label>
                <input
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                  Contact Phone (optional)
                </label>
                <input
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="+1 415 555 0188"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                  Special Requests (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Arrival time, dietary notes, high floor preference..."
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-700"
                />
              </div>

              {bookingError && (
                <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                  {bookingError}
                </p>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedRoom(null)}
                  className="flex-1 rounded-xl border border-stone-300 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={bookingBusy}
                  className="flex-1 rounded-xl bg-stone-900 py-2.5 text-sm font-semibold text-amber-50 hover:bg-stone-800 disabled:opacity-60"
                >
                  {bookingBusy ? 'Reserving…' : 'Confirm Reservation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
