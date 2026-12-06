import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api.js';
import ImageWithFallback from '../components/ImageWithFallback.jsx';
import PaymentModal from '../components/PaymentModal.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatCurrency, formatDate } from '../utils/format.js';

export default function BookingDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const [booking, setBooking] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.bookings.detail(id);
      setBooking(res.booking);
      setPayments(res.payments);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handlePay(bookingId, payload) {
    const res = await api.bookings.pay(bookingId, payload);
    setBooking(res.booking);
    setPayments(res.payments);
  }

  async function handleCancel() {
    if (!booking) return;
    if (!window.confirm(`Cancel reservation ${booking.reference}?`)) return;
    setCancelling(true);
    setError('');
    try {
      const res = await api.bookings.cancel(booking.id);
      setBooking(res.booking);
      setPayments(res.payments);
    } catch (err) {
      setError(err.message);
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-80 animate-pulse rounded-3xl bg-stone-200" />
      </div>
    );
  }

  if (error && !booking) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-semibold text-stone-900">Booking not found</h1>
        <p className="mt-2 text-sm text-stone-600">{error}</p>
        <Link
          to="/bookings"
          className="mt-6 inline-block rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-amber-50"
        >
          Back to My Bookings
        </Link>
      </div>
    );
  }

  if (!booking) return null;

  const roomSubtotal = booking.nights * booking.nightlyRate;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 pb-20 sm:px-6 lg:px-8">
      <Link to="/bookings" className="text-sm font-medium text-stone-600 hover:text-stone-900">
        ← Back to My Bookings
      </Link>

      {location.state?.justCreated && (
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
          Reservation request <span className="font-semibold">{booking.reference}</span> created!
          You can complete payment now or wait for the host to confirm.
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="mt-5 overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="bg-stone-100 md:col-span-5">
            <ImageWithFallback
              src={booking.roomImage || booking.hotelImage}
              alt={booking.hotelName}
              className="h-60 w-full object-cover md:h-full"
            />
          </div>

          <div className="p-6 sm:p-8 md:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-stone-500">
                Ref {booking.reference}
              </span>
              <div className="flex gap-2">
                <StatusBadge value={booking.status} />
                <StatusBadge value={booking.paymentStatus} />
              </div>
            </div>

            <Link to={`/hotels/${booking.slug}`} className="mt-2 block">
              <h1 className="font-display text-3xl font-semibold text-stone-900 hover:text-amber-800">
                {booking.hotelName}
              </h1>
            </Link>
            <p className="text-sm text-stone-600">
              {booking.roomName} · {booking.city}, {booking.country}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-4 rounded-2xl bg-stone-50 p-4 text-sm">
              <div>
                <p className="text-xs uppercase tracking-wider text-stone-500">Check-in</p>
                <p className="mt-0.5 font-semibold text-stone-900">{formatDate(booking.checkIn)}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-stone-500">Check-out</p>
                <p className="mt-0.5 font-semibold text-stone-900">{formatDate(booking.checkOut)}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-stone-500">Guest</p>
                <p className="mt-0.5 font-medium text-stone-900">{booking.guestName}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-stone-500">Party</p>
                <p className="mt-0.5 font-medium text-stone-900">
                  {booking.guests} guest{booking.guests === 1 ? '' : 's'} · {booking.nights} night
                  {booking.nights === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            {booking.specialRequests && (
              <p className="mt-4 text-xs leading-relaxed text-stone-600">
                <span className="font-semibold text-stone-800">Special Requests: </span>
                {booking.specialRequests}
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              {booking.actions?.pay && (
                <button
                  type="button"
                  onClick={() => setPaying(true)}
                  className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-amber-50 hover:bg-stone-800"
                >
                  Complete Payment ({formatCurrency(booking.totalPrice)})
                </button>
              )}
              {booking.actions?.cancel && (
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleCancel}
                  className="rounded-xl border border-rose-300 bg-white px-5 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  {cancelling ? 'Cancelling…' : 'Cancel Reservation'}
                </button>
              )}
            </div>
            {(booking.status === 'pending' || booking.status === 'confirmed') &&
              !booking.canGuestCancel && (
                <p className="mt-3 text-xs text-stone-500">
                  Self-service cancellation closes 48 hours prior to check-in.
                </p>
              )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 border-t border-stone-200 bg-stone-50/70 p-6 sm:grid-cols-2 sm:p-8">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Price Breakdown
            </h2>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between text-stone-700">
                <span>
                  {formatCurrency(booking.nightlyRate)} × {booking.nights} night
                  {booking.nights === 1 ? '' : 's'}
                </span>
                <span>{formatCurrency(roomSubtotal)}</span>
              </div>
              <div className="flex justify-between text-stone-700">
                <span>Service fee (5%)</span>
                <span>{formatCurrency(booking.serviceFee)}</span>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-bold text-stone-900">
                <span>Total</span>
                <span>{formatCurrency(booking.totalPrice)}</span>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Payment Ledger
            </h2>
            {payments.length === 0 ? (
              <p className="mt-3 text-sm text-stone-500">No payments recorded yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-stone-800 capitalize">
                        {p.method.replace('_', ' ')} · {p.status}
                      </p>
                      {p.note && <p className="text-stone-500">{p.note}</p>}
                    </div>
                    <span className="font-semibold text-stone-900">
                      {p.status === 'refunded' ? '-' : ''}
                      {formatCurrency(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <PaymentModal
        booking={paying ? booking : null}
        onClose={() => setPaying(false)}
        onConfirm={handlePay}
      />
    </div>
  );
}
