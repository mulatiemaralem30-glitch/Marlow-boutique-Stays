import { Link } from 'react-router-dom';
import { formatCurrency } from '../utils/format.js';
import ImageWithFallback from './ImageWithFallback.jsx';

export default function HotelCard({ hotel, searchQuery = '' }) {
  const target = `/hotels/${hotel.slug}${searchQuery ? `?${searchQuery}` : ''}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-xs transition duration-300 hover:-translate-y-0.5 hover:shadow-lg">
      <Link to={target} className="relative block aspect-[16/10] overflow-hidden bg-stone-100">
        <ImageWithFallback
          src={hotel.imageUrl}
          alt={hotel.name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-stone-800 shadow-xs backdrop-blur-xs">
          ★ {hotel.starRating.toFixed(1)}
        </div>
        {hotel.priceFrom != null && (
          <div className="absolute right-3 bottom-3 rounded-xl bg-stone-900/90 px-3 py-1.5 text-xs font-medium text-amber-50 backdrop-blur-xs">
            From <span className="font-semibold text-white">{formatCurrency(hotel.priceFrom)}</span> / night
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-800">
          {hotel.city}, {hotel.country}
        </p>
        <Link to={target} className="mt-1">
          <h3 className="font-display text-2xl font-semibold text-stone-900 transition group-hover:text-amber-800">
            {hotel.name}
          </h3>
        </Link>
        <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-stone-600">
          {hotel.description}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3.5 text-sm">
          <span className="text-xs text-stone-500">
            Check-in {hotel.checkInTime} · Out {hotel.checkOutTime}
          </span>
          <Link
            to={target}
            className="font-semibold text-stone-900 transition hover:text-amber-800"
          >
            View rooms →
          </Link>
        </div>
      </div>
    </article>
  );
}
