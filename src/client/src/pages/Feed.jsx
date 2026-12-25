import { useEffect, useMemo, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import EmptyState from '../components/EmptyState'
import ListingCard from '../components/ListingCard'
import Navbar from '../components/Navbar'
import { claimListing, fetchFeed, setCategory, setCity } from '../features/listings/listingsSlice'
import { CATEGORIES, CITIES } from '../lib/constants'
import { useToast } from '../lib/useToast'

const SORTS = {
  soonest: (a, b) => new Date(a.pickupUntil) - new Date(b.pickupUntil),
  largest: (a, b) => b.quantity - a.quantity,
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
}

export default function Feed() {
  const dispatch = useAppDispatch()
  const toast = useToast()
  const { user } = useAppSelector((state) => state.auth)
  const { feed, city, category, feedStatus, error } = useAppSelector(
    (state) => state.listings,
  )

  const [sort, setSort] = useState('soonest')
  const [search, setSearch] = useState('')
  const [claimingId, setClaimingId] = useState(null)

  const effectiveCity = city || user?.city || CITIES[0]
  const cityOptions = CITIES.includes(effectiveCity)
    ? CITIES
    : [effectiveCity, ...CITIES]

  // One request per city. Category chips filter locally so the counts stay
  // exact (a server-filtered response can't tell us the other categories).
  useEffect(() => {
    dispatch(fetchFeed({ city: effectiveCity }))
  }, [dispatch, effectiveCity])

  const counts = useMemo(() => {
    const result = { all: feed.length }
    for (const item of CATEGORIES) result[item.value] = 0
    for (const listing of feed) {
      result[listing.category] = (result[listing.category] || 0) + 1
    }
    return result
  }, [feed])

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    return feed
      .filter((listing) => category === 'all' || listing.category === category)
      .filter((listing) => {
        if (!query) return true
        const haystack = [
          listing.title,
          listing.description,
          listing.pickupAddress,
          listing.city,
          listing.donor?.orgName,
          listing.donor?.name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return haystack.includes(query)
      })
      .sort(SORTS[sort] || SORTS.soonest)
  }, [feed, category, search, sort])

  async function handleClaim(listing, quantity) {
    setClaimingId(listing._id)
    try {
      await dispatch(claimListing({ listingId: listing._id, quantity })).unwrap()
      const isSale =
        (listing.listingType || listing.mode || listing.listingMode) === 'sale'
      toast(
        isSale
          ? `Reserved ${quantity} ${listing.unit || 'items'} of ${listing.title}. Check My Claims for contact details.`
          : `Claimed ${quantity} ${listing.unit || 'items'} of ${listing.title}! See it under My Claims 🚚`,
      )
    } catch (message) {
      toast(message || 'Could not claim this listing.', 'error')
    } finally {
      setClaimingId(null)
    }
  }

  const loading = feedStatus === 'loading' && feed.length === 0

  return (
    <div className="min-h-screen">
      <Navbar
        cityControl={
          cityOptions.length > 1 ? (
            <select
              className="city-pill hidden cursor-pointer appearance-none sm:inline-block"
              value={effectiveCity}
              onChange={(event) => dispatch(setCity(event.target.value))}
              aria-label="City"
            >
              {cityOptions.map((option) => (
                <option key={option} value={option}>
                  📍 {option}
                </option>
              ))}
            </select>
          ) : (
            <span className="city-pill hidden sm:inline-flex">
              📍 {effectiveCity}
            </span>
          )
        }
      />

      <div className="page">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="page-title">
              Live in <span className="saffron-text">{effectiveCity}</span>
              <span className="live-pill">
                <span className="live-dot" />
                LIVE
              </span>
            </h2>
            <p className="page-sub">
              {feed.length} surplus {feed.length === 1 ? 'pickup' : 'pickups'} near
              you — claim fast, food waits for no one.
            </p>
          </div>

          <div className="feed-sort flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <select
              className="field-input w-full py-2.5 text-[13px] font-semibold sm:w-auto"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              aria-label="Sort"
            >
              <option value="soonest">Sort: Pickup time (soonest)</option>
              <option value="largest">Sort: Quantity (largest)</option>
              <option value="newest">Sort: Newest first</option>
            </select>
          </div>
        </div>

        <div className="feed-filters mb-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={`chip ${category === 'all' ? 'chip-active' : ''}`}
            onClick={() => dispatch(setCategory('all'))}
          >
            All · {counts.all}
          </button>
          {CATEGORIES.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`chip ${category === item.value ? 'chip-active' : ''}`}
              onClick={() => dispatch(setCategory(item.value))}
            >
              {item.emoji} {item.label} · {counts[item.value] || 0}
            </button>
          ))}
          <input
            className="field-input ml-auto w-full py-2.5 text-[12.5px] sm:w-[220px]"
            placeholder="🔍 Search dishes, donors…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        {error && feed.length === 0 ? (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#f3c9c3] bg-[#fdeceb] px-4 py-3 text-[12.5px] font-semibold text-[#b03a2e]">
            <span>{error}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => dispatch(fetchFeed({ city: effectiveCity }))}
            >
              Retry
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="grid gap-[18px] sm:grid-cols-2 md:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="lcard">
                <div className="skeleton h-5 w-24" />
                <div className="skeleton mt-4 h-6 w-3/4" />
                <div className="skeleton mt-2 h-4 w-1/2" />
                <div className="skeleton mt-4 h-16 w-full" />
                <div className="skeleton mt-4 h-10 w-full" />
              </div>
            ))}
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            emoji="🌾"
            title={search ? 'Nothing matches that search' : 'No live pickups here yet'}
            action={
              search ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSearch('')}
                >
                  Clear search
                </button>
              ) : null
            }
          >
            {search
              ? 'Try a different dish, donor or area — or clear the filters.'
              : `Nothing is available in ${effectiveCity} right now. Come back in a few minutes.`}
          </EmptyState>
        ) : (
          <div className="grid gap-[18px] sm:grid-cols-2 md:grid-cols-3">
            {visible.map((listing) => (
              <ListingCard
                key={listing._id}
                listing={listing}
                onClaim={handleClaim}
                busy={claimingId === listing._id}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
