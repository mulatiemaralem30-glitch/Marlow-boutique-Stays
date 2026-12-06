import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import ImageWithFallback from '../components/ImageWithFallback.jsx';
import PaymentModal from '../components/PaymentModal.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatCurrency, formatDate } from '../utils/format.js';

export default function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [payingBooking, setPayingBooking] = useState(null);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.bookings.list();
      setBookings(res.items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handlePay(id, payload) {
    const res = await api.bookings.pay(id, payload);
    setBookings((prev) => prev.map((b) => (b.id === id ? res.booking : b)));
  }

  async function handleCancel(booking) {
    if (!window.confirm(`Cancel reservation ${booking.reference} at ${booking.hotelName}?`)) {
      return;
    }
    setBusyId(booking.id);
    setError('');
    try {
      const res = await api.bookings.cancel(booking.id);
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? res.booking : b)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 pb-20 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-800">
            Guest Portal
          </p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-stone-900">
            My Bookings
          </h1>
        </div>
        <Link
          to="/"
          className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50"
        >
          + Book another stay
        </Link>
      </div>

      {error && (
        <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-2xl bg-stone-200" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-stone-200 bg-white p-12 text-center">
          <h2 className="font-display text-3xl font-semibold text-stone-900">
            No reservations yet
          </h2>
          <p className="mt-2 text-sm text-stone-600">
            Browse our boutique properties to plan your next getaway.
          </p>
          <Link
            to="/"
            className="mt-6 inline-block rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-amber-50 hover:bg-stone-800"
          >
            Explore stays
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {bookings.map((booking) => (
            <article
              key={booking.id}
              className="grid grid-cols-1 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs sm:grid-cols-12"
            >
              <Link
                to={`/hotels/${booking.slug}`}
                className="block bg-stone-100 sm:col-span-4"
              >
                <ImageWithFallback
                  src={booking.roomImage || booking.hotelImage}
                  alt={booking.hotelName}
                  className="h-48 w-full object-cover sm:h-full"
                />
              </Link>

              <div className="flex flex-col justify-between p-5 sm:col-span-8 sm:p-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-stone-500">
                      {booking.reference}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <StatusBadge value={booking.status} />
                      <StatusBadge value={booking.paymentStatus} />
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
                    <div>
                      <h2 className="font-display text-2xl font-semibold text-stone-900">
                        {booking.hotelName}
                      </h2>
                      <p className="text-sm text-stone-600">
                        {booking.roomName} · {booking.city}, {booking.country}
                      </p>
                    </div>
                    <p className="text-xl font-bold text-stone-900">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                  </div>

                  <p className="mt-3 text-sm text-stone-700">
                    {formatDate(booking.checkIn)} – {formatDate(booking.checkOut)} ·{' '}
                    {booking.nights} night{booking.nights === 1 ? '' : 's'} · {booking.guests} guest
                    {booking.guests === 1 ? '' : 's'}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
                  <Link
                    to={`/bookings/${booking.id}`}
                    className="text-sm font-semibold text-stone-900 hover:text-amber-800"
                  >
                    View itinerary & receipt →
                  </Link>

                  <div className="flex flex-wrap gap-2">
                    {booking.actions?.pay && (
                      <button
                        type="button"
                        onClick={() => setPayingBooking(booking)}
                        className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-amber-50 hover:bg-stone-800"
                      >
                        Pay Now
                      </button>
                    )}

                    {booking.actions?.cancel && (
                      <button
                        type="button"
                        disabled={busyId === booking.id}
                        onClick={() => handleCancel(booking)}
                        className="rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        {busyId === booking.id ? 'Cancelling…' : 'Cancel Stay'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <PaymentModal
        booking={payingBooking}
        onClose={() => setPayingBooking(null)}
        onConfirm={handlePay}
      />
    </div>
  );
}
