import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import EmptyState from '../components/EmptyState'
import Navbar from '../components/Navbar'
import { fetchMyClaims } from '../features/claims/claimsSlice'
import { CATEGORY_MAP, CLAIM_STATUS } from '../lib/constants'
import { fmtTime, fmtWindow, quantityLabel, timeAgo } from '../lib/format'

const BAR = { pending: 'bar-amber', completed: 'bar-green', cancelled: 'bar-grey' }

export default function MyClaims() {
  const dispatch = useAppDispatch()
  const { myClaims, status, error } = useAppSelector((state) => state.claims)

  useEffect(() => {
    dispatch(fetchMyClaims())
  }, [dispatch])

  const summary = useMemo(() => {
    const pending = myClaims.filter((c) => c.status === 'pending').length
    const completed = myClaims.filter((c) => c.status === 'completed').length
    const meals = myClaims
      .filter((c) => c.status === 'completed')
      .reduce((sum, c) => sum + Number(c.listing?.quantity || 0), 0)
    return { pending, completed, meals }
  }, [myClaims])

  const loading = status === 'loading' && myClaims.length === 0

  return (
    <div className="min-h-screen">
      <Navbar />

      <div className="page">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="page-title">
              My <span className="saffron-text">Claims</span>
            </h2>
            <p className="page-sub">
              Every pickup you have claimed — pending, completed or cancelled.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => dispatch(fetchMyClaims())}
          >
            ↻ Refresh
          </button>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-3">
          <div className="ministat rounded-[14px] border border-line bg-white px-4 py-3.5">
            <b className="block font-display text-2xl font-semibold text-forest">
              {summary.pending}
            </b>
            <span className="text-[11px] font-semibold text-muted">AWAITING PICKUP</span>
          </div>
          <div className="ministat rounded-[14px] border border-line bg-white px-4 py-3.5">
            <b className="block font-display text-2xl font-semibold text-forest">
              {summary.completed}
            </b>
            <span className="text-[11px] font-semibold text-muted">COMPLETED</span>
          </div>
          <div className="ministat rounded-[14px] border border-line bg-white px-4 py-3.5">
            <b className="block font-display text-2xl font-semibold text-forest">
              {summary.meals}
            </b>
            <span className="text-[11px] font-semibold text-muted">MEALS COLLECTED</span>
          </div>
        </div>

        {error && myClaims.length === 0 ? (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#f3c9c3] bg-[#fdeceb] px-4 py-3 text-[12.5px] font-semibold text-[#b03a2e]">
            <span>{error}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => dispatch(fetchMyClaims())}
            >
              Retry
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="lrow">
                <div className="lrow-bar bar-grey" />
                <div className="flex-1 p-4">
                  <div className="skeleton h-5 w-1/2" />
                  <div className="skeleton mt-2 h-4 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : myClaims.length === 0 ? (
          <EmptyState
            emoji="🚚"
            title="No claims yet"
            action={
              <Link className="btn btn-forest" to="/feed">
                Browse the live feed
              </Link>
            }
          >
            When you claim a surplus pickup it shows up here with the donor&apos;s
            contact and the pickup window.
          </EmptyState>
        ) : (
          <div>
            {myClaims.map((claim) => {
              const listing = claim.listing
              const category = CATEGORY_MAP[listing?.category] || { emoji: '🍽️', label: '' }
              const statusMeta = CLAIM_STATUS[claim.status] || CLAIM_STATUS.pending

              return (
                <div key={claim._id} className="lrow">
                  <div className={`lrow-bar ${BAR[claim.status] || 'bar-grey'}`} />
                  <div className="flex-1 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="text-[15.5px] font-semibold text-ink">
                          {listing?.title || 'Listing no longer available'}
                        </h4>
                        <div className="mt-1 text-[11.5px] text-muted">
                          {listing ? (
                            <>
                              <b className="text-ink">
                                {listing.donor?.orgName || listing.donor?.name}
                              </b>{' '}
                              · 📍 {listing.city} · {quantityLabel(listing.quantity, listing.unit)} ·{' '}
                              {category.emoji} {category.label}
                            </>
                          ) : (
                            'The donor cancelled or removed this listing.'
                          )}
                        </div>
                      </div>
                      <span className={`status ${statusMeta.className}`}>
                        {statusMeta.label}
                      </span>
                    </div>

                    {listing ? (
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11.5px] text-muted">
                        <span>
                          Pickup window:{' '}
                          <b className="text-ink">
                            {fmtWindow(listing.pickupFrom, listing.pickupUntil)}
                          </b>
                        </span>
                        <span>
                          Address:{' '}
                          <b className="text-ink">{listing.pickupAddress}</b>
                        </span>
                        <span>
                          Claimed <b className="text-ink">{timeAgo(claim.createdAt)}</b>
                        </span>
                        {claim.status === 'completed' && claim.pickedUpAt ? (
                          <span>
                            Collected at{' '}
                            <b className="text-ink">{fmtTime(claim.pickedUpAt)}</b>
                          </span>
                        ) : null}
                        {listing.donor?.phone ? (
                          <span>
                            Contact: <b className="text-ink">{listing.donor.phone}</b>
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
