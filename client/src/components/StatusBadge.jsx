const STATUS_STYLES = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  confirmed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  cancelled: 'bg-stone-100 text-stone-600 border-stone-200',
  paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  unpaid: 'bg-orange-50 text-orange-800 border-orange-200',
  refunded: 'bg-sky-50 text-sky-800 border-sky-200',
  failed: 'bg-rose-50 text-rose-800 border-rose-200',
};

const LABELS = {
  pending: 'Pending Confirmation',
  confirmed: 'Confirmed',
  rejected: 'Declined',
  cancelled: 'Cancelled',
  paid: 'Paid',
  unpaid: 'Payment Due',
  refunded: 'Refunded',
  failed: 'Failed',
};

export default function StatusBadge({ value }) {
  const style = STATUS_STYLES[value] || 'bg-stone-100 text-stone-700 border-stone-200';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide ${style}`}
    >
      {LABELS[value] || value}
    </span>
  );
}
