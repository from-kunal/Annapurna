import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import AddFoodForm from '../components/AddFoodForm'
import EmptyState from '../components/EmptyState'
import Navbar from '../components/Navbar'
import {
  cancelListing,
  completeListing,
  fetchMyListings,
} from '../features/listings/listingsSlice'
import { fetchMyLeaderboard } from '../features/leaderboard/leaderboardSlice'
import { CATEGORY_MAP, LISTING_STATUS } from '../lib/constants'
import { fmtTime, fmtWindow, quantityLabel, timeAgo } from '../lib/format'
import { useToast } from '../lib/useToast'

export default function MyListings() {
  const dispatch = useAppDispatch()
  const toast = useToast()
  const { myListings, myStatus, error } = useAppSelector((state) => state.listings)
  const { user } = useAppSelector((state) => state.auth)
  const { mine: ranking, mineStatus, mineError } = useAppSelector(
    (state) => state.leaderboard,
  )
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    dispatch(fetchMyListings())
    if (user?.role === 'donor') dispatch(fetchMyLeaderboard())
  }, [dispatch, user?.role])

  const stats = useMemo(() => {
    const available = myListings.filter((l) => l.status === 'available').length
    const awaiting = myListings.reduce((count, listing) => {
      const claims = listing.claims || (listing.claim ? [listing.claim] : [])
      return count + claims.filter((claim) => claim.status === 'pending').length
    }, 0)
    const meals = myListings
      .filter((l) => l.status === 'picked_up')
      .reduce((sum, l) => sum + Number(l.quantity || 0), 0)
    const finished = myListings.filter(
      (l) => l.status === 'picked_up' || l.status === 'expired',
    ).length
    const picked = myListings.filter((l) => l.status === 'picked_up').length
    return {
      available,
      awaiting,
      meals,
      picked,
      rate: finished ? Math.round((picked / finished) * 100) : 0,
    }
  }, [myListings])

  async function handleConfirm(listing, claim = null) {
    setBusyId(listing._id)
    try {
      const result = await dispatch(
        completeListing({ listingId: listing._id, claimId: claim?._id }),
      ).unwrap()
      if (result.claim.status === 'completed') {
        const quantity = claim?.quantity ?? listing.quantity
        toast(`Pickup confirmed. +${quantityLabel(quantity, listing.unit)} added to your impact 🎉`)
      } else {
        toast('Your confirmation was saved. Waiting for the customer to confirm pickup.')
      }
    } catch (message) {
      toast(message || 'Could not confirm the pickup.', 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function handleCancel(listing) {
    const sale =
      (listing.listingType || listing.mode || listing.listingMode) === 'sale'
    const audience = sale ? 'shopper' : 'NGO'
    if (!window.confirm(`Cancel "${listing.title}"? This removes it from the ${audience} feed.`)) {
      return
    }
    setBusyId(listing._id)
    try {
      await dispatch(cancelListing(listing._id)).unwrap()
      toast('Listing cancelled.')
    } catch (message) {
      toast(message || 'Could not cancel this listing.', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const loading = myStatus === 'loading' && myListings.length === 0

  return (
    <div className="min-h-screen">
      <Navbar />

      <div className="page">
        <h2 className="page-title">
          My <span className="saffron-text">Listings</span>
        </h2>
        <p className="page-sub">
          {user?.role === 'supermarket'
            ? 'Track every donation or sale from posted → claimed → confirmed.'
            : 'Track every donation from posted → claimed → picked up.'}
        </p>

        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-[14px] border border-line bg-white px-4 py-3.5">
            <b className="block font-display text-2xl font-semibold text-forest">
              {stats.available}
            </b>
            <span className="text-[11px] font-semibold text-muted">AVAILABLE NOW</span>
          </div>
          <div className="rounded-[14px] border border-line bg-white px-4 py-3.5">
            <b className="block font-display text-2xl font-semibold text-forest">
              {stats.awaiting}
            </b>
            <span className="text-[11px] font-semibold text-muted">AWAITING PICKUP</span>
          </div>
          <div className="rounded-[14px] border border-line bg-white px-4 py-3.5">
            <b className="block font-display text-2xl font-semibold text-forest">
              {user?.role === 'supermarket' ? stats.picked : stats.meals}
            </b>
            <span className="text-[11px] font-semibold text-muted">
              {user?.role === 'supermarket' ? 'LISTINGS COMPLETED' : 'MEALS DONATED'}
            </span>
          </div>
          <div className="rounded-[14px] border border-line bg-white px-4 py-3.5">
            <b className="block font-display text-2xl font-semibold text-forest">
              {stats.rate}%
            </b>
            <span className="text-[11px] font-semibold text-muted">PICKUP RATE</span>
          </div>
        </div>

        {user?.role === 'donor' ? (
        <section className="mb-5 rounded-2xl border border-line bg-white p-4 md:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-forest">
                Your donor ranking
              </h3>
              <p className="text-[11.5px] text-muted">
                All-time meal portions · out of {ranking?.donorCount ?? '—'} donors
              </p>
            </div>
            <Link className="nav-link" to="/leaderboard">
              View public rankings →
            </Link>
          </div>
          {mineError ? (
            <div className="flex items-center justify-between gap-3 text-[12px] text-[#b03a2e]">
              <span>{mineError}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => dispatch(fetchMyLeaderboard())}
              >
                Retry
              </button>
            </div>
          ) : mineStatus === 'loading' && !ranking ? (
            <div className="skeleton h-12" />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Posted', ranking?.posted],
                ['Rescued', ranking?.rescued],
              ].map(([label, row]) => (
                <div key={label} className="rounded-xl bg-cream px-4 py-3">
                  <span className="text-[10px] font-extrabold tracking-[0.12em] text-muted uppercase">
                    Portions {label.toLowerCase()}
                  </span>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <b className="font-display text-xl text-forest">
                      {row?.portions ?? 0}
                    </b>
                    <span className="text-[12px] font-semibold text-muted">
                      {row?.rank ? `Rank #${row.rank}` : 'Not ranked yet'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        ) : null}

        <div className="grid items-start gap-[22px] md:grid-cols-[1.9fr_1fr]">
          <div>
            {error && myListings.length === 0 ? (
              <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#f3c9c3] bg-[#fdeceb] px-4 py-3 text-[12.5px] font-semibold text-[#b03a2e]">
                <span>{error}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => dispatch(fetchMyListings())}
                >
                  Retry
                </button>
              </div>
            ) : null}

            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="lrow">
                    <div className="lrow-bar bar-grey" />
                    <div className="flex-1 p-4">
                      <div className="skeleton h-5 w-1/2" />
                      <div className="skeleton mt-2 h-4 w-2/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : myListings.length === 0 ? (
              <EmptyState
                emoji="🍽️"
                title="You haven't posted anything yet"
                action={
                  <Link className="btn btn-forest" to="/add-food">
                    Post your first surplus food
                  </Link>
                }
              >
                It takes about 30 seconds. The listing goes live on the NGO feed
                immediately — even if you only have surplus once.
              </EmptyState>
            ) : (
              <div>
                {myListings.map((listing) => {
              const meta = LISTING_STATUS[listing.status] || LISTING_STATUS.available
              const category = CATEGORY_MAP[listing.category] || {
                emoji: '🍽️',
                label: '',
              }
              const busy = busyId === listing._id
              const isSale =
                (listing.listingType || listing.mode || listing.listingMode) === 'sale'
              const claims = listing.claims || (listing.claim ? [listing.claim] : [])
              const pendingClaims = claims.filter((claim) => claim.status === 'pending')

              return (
                <div
                  key={listing._id}
                  className={`lrow ${listing.status === 'expired' ? 'opacity-65' : ''}`}
                >
                  <div className={`lrow-bar ${meta.bar}`} />
                  <div className="flex-1 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="text-[15.5px] font-semibold text-ink">
                        {listing.title}
                      </h4>
                      <span className={`status ${meta.className}`}>{meta.label}</span>
                    </div>

                    <div className="mt-1 text-[11.5px] text-muted">
                      Posted {timeAgo(listing.createdAt)} · Pickup{' '}
                      {fmtWindow(listing.pickupFrom, listing.pickupUntil)} ·{' '}
                      {quantityLabel(listing.quantity, listing.unit)} · {category.emoji}{' '}
                      {category.label}
                      {(listing.listingType || listing.mode || listing.listingMode) === 'sale'
                        ? ` · Sale Rs ${listing.salePrice ?? 0} (MRP Rs ${listing.mrp ?? 0})`
                        : ' · Donation'}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      {isSale && claims.length > 0 ? (
                        <div className="w-full space-y-2">
                          <span className="text-[11.5px] font-semibold text-muted">
                            Customer reservations
                          </span>
                          {claims.map((claim) => (
                            <div
                              key={claim._id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-cream px-3 py-2"
                            >
                              <span className="text-[11.5px] text-ink">
                                {claim.customer?.orgName || claim.customer?.name || 'Shopper'}
                                {claim.customer?.phone ? ` · ${claim.customer.phone}` : ''}
                                {' · '}
                                {quantityLabel(claim.quantity, listing.unit)}
                              </span>
                              {claim.status === 'completed' ? (
                                <span className="text-[11px] font-semibold text-forest">
                                  Picked up
                                </span>
                              ) : claim.status === 'cancelled' ? (
                                <span className="text-[11px] text-muted">Cancelled</span>
                              ) : claim.sellerConfirmed ? (
                                <span className="text-[11px] text-muted">
                                  Waiting for customer confirmation
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-saffron btn-sm"
                                  onClick={() => handleConfirm(listing, claim)}
                                  disabled={busy}
                                >
                                  {busy ? 'Confirming…' : '✓ Confirm this pickup'}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {!isSale && listing.status === 'claimed' ? (
                        <>
                          <span className="match-note">
                            🤝 {listing.claim?.customer?.orgName || listing.claim?.ngo?.orgName || 'Claimant'}{' '}
                            {(listing.claim?.customer?.phone || listing.claim?.ngo?.phone)
                              ? `· ${listing.claim.customer?.phone || listing.claim.ngo?.phone}`
                              : ''}
                          </span>
                          <button
                            type="button"
                            className="btn btn-saffron btn-sm"
                            onClick={() => handleConfirm(listing)}
                            disabled={busy}
                          >
                            {busy ? 'Confirming…' : '✓ Confirm Pickup'}
                          </button>
                        </>
                      ) : null}

                      {listing.status === 'available' ? (
                        <>
                          <span className="text-[11.5px] text-muted">
                            {isSale
                              ? `Visible to shoppers in ${listing.city} right now`
                              : `Visible to NGOs across ${listing.city} right now`}
                          </span>
                          {pendingClaims.length === 0 ? (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => handleCancel(listing)}
                              disabled={busy}
                            >
                              {busy ? 'Cancelling…' : 'Cancel listing'}
                            </button>
                          ) : null}
                        </>
                      ) : null}

                      {listing.status === 'picked_up' && isSale ? (
                        <span className="text-[11.5px] text-muted">
                          ✅ All sale reservations have been picked up
                        </span>
                      ) : null}

                      {listing.status === 'picked_up' && !isSale ? (
                        <span className="text-[11.5px] text-muted">
                          ✅ +{quantityLabel(listing.quantity, listing.unit)} added to your
                          impact total
                          {listing.claim?.pickedUpAt
                            ? ` · confirmed ${fmtTime(listing.claim.pickedUpAt)}`
                            : ''}
                          {listing.claim?.ngo?.orgName
                            ? ` · ${listing.claim.ngo.orgName}`
                            : ''}
                        </span>
                      ) : null}

                      {listing.status === 'expired' ? (
                        <span className="text-[11.5px] text-muted">
                          Window closed without a claim
                          {listing.pickupUntil
                            ? ` · auto-expired ${fmtTime(listing.pickupUntil)}`
                            : ''}
                        </span>
                      ) : null}

                      {listing.status === 'cancelled' ? (
                        <span className="text-[11.5px] text-muted">
                          Remaining stock cancelled; reservation history is retained
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              )
            })}
              </div>
            )}
          </div>

          <AddFoodForm variant="compact" />
        </div>
      </div>
    </div>
  )
}
