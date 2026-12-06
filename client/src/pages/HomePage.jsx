import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import HotelCard from '../components/HotelCard.jsx';
import { addDaysISO, todayISO } from '../utils/format.js';

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const minDate = todayISO();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || '');
  const [guests, setGuests] = useState(searchParams.get('guests') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [page, setPage] = useState(Number(searchParams.get('page') || 1));

  const [data, setData] = useState({ items: [], total: 0, page: 1, totalPages: 1, cities: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const queryParams = useMemo(() => {
    const obj = {};
    if (q.trim()) obj.q = q.trim();
    if (city) obj.city = city;
    if (checkIn && checkOut) {
      obj.checkIn = checkIn;
      obj.checkOut = checkOut;
    }
    if (guests) obj.guests = guests;
    if (maxPrice) obj.maxPrice = maxPrice;
    if (minRating) obj.minRating = minRating;
    if (sort && sort !== 'featured') obj.sort = sort;
    if (page > 1) obj.page = String(page);
    return obj;
  }, [q, city, checkIn, checkOut, guests, maxPrice, minRating, sort, page]);

  const stayQueryString = useMemo(() => {
    const sp = new URLSearchParams();
    if (checkIn && checkOut) {
      sp.set('checkIn', checkIn);
      sp.set('checkOut', checkOut);
    }
    if (guests) sp.set('guests', guests);
    return sp.toString();
  }, [checkIn, checkOut, guests]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSearchParams(queryParams, { replace: true });

    api.hotels
      .list(queryParams)
      .then((res) => {
        if (active) setData(res);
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
  }, [queryParams, setSearchParams]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    if ((checkIn && !checkOut) || (!checkIn && checkOut)) {
      setError('Select both check-in and check-out dates to check availability.');
      return;
    }
    setPage(1);
  }

  function clearFilters() {
    setQ('');
    setCity('');
    setCheckIn('');
    setCheckOut('');
    setGuests('');
    setMaxPrice('');
    setMinRating('');
    setSort('featured');
    setPage(1);
  }

  const hasActiveFilters = Boolean(
    q || city || (checkIn && checkOut) || guests || maxPrice || minRating || sort !== 'featured',
  );

  return (
    <div className="pb-16">
      <section className="relative overflow-hidden border-b border-stone-200/80 bg-gradient-to-b from-[#F4EFE6] to-[#FAF8F5]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-800">
              Handpicked Independent Hotels
            </p>
            <h1 className="mt-3 font-display text-4xl leading-tight font-semibold text-stone-900 sm:text-5xl lg:text-6xl">
              Quiet architecture, local warmth, and rooms worth staying in.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg">
              Search live room inventory across boutique ryokans, coastal villas, and historic townhouses—with transparent pricing and instant reservation tracking.
            </p>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="mt-8 grid grid-cols-1 gap-3 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-md sm:grid-cols-2 lg:grid-cols-12"
          >
            <div className="lg:col-span-4">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Destination or Hotel
              </label>
              <input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Kyoto, Lisbon, Riad..."
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-stone-900 outline-none focus:border-amber-700"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Check-in
              </label>
              <input
                type="date"
                value={checkIn}
                min={minDate}
                onChange={(e) => {
                  const nextIn = e.target.value;
                  setCheckIn(nextIn);
                  if (nextIn && (!checkOut || checkOut <= nextIn)) {
                    setCheckOut(addDaysISO(nextIn, 2));
                  }
                  setPage(1);
                }}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-stone-900 outline-none focus:border-amber-700"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Check-out
              </label>
              <input
                type="date"
                value={checkOut}
                min={checkIn ? addDaysISO(checkIn, 1) : addDaysISO(minDate, 1)}
                onChange={(e) => {
                  setCheckOut(e.target.value);
                  setPage(1);
                }}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-stone-900 outline-none focus:border-amber-700"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Guests
              </label>
              <select
                value={guests}
                onChange={(e) => {
                  setGuests(e.target.value);
                  setPage(1);
                }}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-amber-700"
              >
                <option value="">Any guests</option>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} {n === 1 ? 'Guest' : 'Guests'}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end lg:col-span-2">
              <button
                type="submit"
                className="w-full rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-stone-800"
              >
                Check Stays
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by city"
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 outline-none focus:border-amber-700"
            >
              <option value="">All cities</option>
              {data.cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              aria-label="Maximum nightly rate"
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 outline-none focus:border-amber-700"
            >
              <option value="">Any nightly rate</option>
              <option value="200">Up to $200 / night</option>
              <option value="300">Up to $300 / night</option>
              <option value="450">Up to $450 / night</option>
            </select>

            <select
              value={minRating}
              onChange={(e) => {
                setMinRating(e.target.value);
                setPage(1);
              }}
              aria-label="Minimum rating"
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 outline-none focus:border-amber-700"
            >
              <option value="">Any rating</option>
              <option value="4.5">★ 4.5 & up</option>
              <option value="4.7">★ 4.7 & up</option>
              <option value="4.8">★ 4.8 & up</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-xl px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-sm text-stone-500">
              {loading ? 'Searching…' : `${data.total} propert${data.total === 1 ? 'y' : 'ies'}`}
            </span>
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              aria-label="Sort hotels"
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 outline-none focus:border-amber-700"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating_desc">Highest Rated</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-96 animate-pulse rounded-2xl border border-stone-200 bg-stone-100"
              />
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-stone-200 bg-white p-10 text-center">
            <h2 className="font-display text-3xl font-semibold text-stone-900">
              No stays match those filters
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              Try broadening your destination, price ceiling, or travel dates.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-amber-50 hover:bg-stone-800"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {data.items.map((hotel) => (
                <HotelCard key={hotel.id} hotel={hotel} searchQuery={stayQueryString} />
              ))}
            </div>

            {data.totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={data.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                >
                  ← Previous
                </button>
                <span className="text-sm text-stone-600">
                  Page {data.page} of {data.totalPages}
                </span>
                <button
                  type="button"
                  disabled={data.page >= data.totalPages}
                  onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                >
                  Next →
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
