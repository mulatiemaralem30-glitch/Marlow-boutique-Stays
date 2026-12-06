import { useState } from 'react';
import { formatCurrency, formatDate } from '../utils/format.js';

export default function PaymentModal({ booking, onClose, onConfirm }) {
  const [method, setMethod] = useState('card');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!booking) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onConfirm(booking.id, { method, note: note.trim() || undefined });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-800">
              Booking {booking.reference}
            </p>
            <h3 className="mt-1 font-display text-2xl font-semibold text-stone-900">
              Complete Stay Payment
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            aria-label="Close payment modal"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-stone-50 p-4 text-sm">
          <p className="font-semibold text-stone-900">{booking.hotelName}</p>
          <p className="text-stone-600">
            {booking.roomName} · {formatDate(booking.checkIn)} – {formatDate(booking.checkOut)}
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-stone-200 pt-2.5">
            <span className="text-stone-600">
              {booking.nights} night{booking.nights === 1 ? '' : 's'} + 5% service fee
            </span>
            <span className="text-lg font-bold text-stone-900">
              {formatCurrency(booking.totalPrice)}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              Payment Method
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[
                { id: 'card', label: 'Card' },
                { id: 'bank_transfer', label: 'Bank' },
                { id: 'wallet', label: 'Wallet' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMethod(opt.id)}
                  className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                    method === opt.id
                      ? 'border-stone-900 bg-stone-900 text-white'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              Payment Reference / Note (optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={method === 'card' ? 'e.g. Visa ending 4242' : 'Optional note'}
              maxLength={160}
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-700"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">{error}</p>
          )}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-stone-300 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-stone-900 py-2.5 text-sm font-semibold text-amber-50 hover:bg-stone-800 disabled:opacity-60"
            >
              {submitting ? 'Processing…' : `Pay ${formatCurrency(booking.totalPrice)}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
