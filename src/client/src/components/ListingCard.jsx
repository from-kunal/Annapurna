import { CATEGORY_MAP } from '../lib/constants'
import { bestBefore, fmtWindowCompact } from '../lib/format'
import { useNow } from '../lib/useNow'
import { useState } from 'react'

/**
 * One card in the NGO live feed.
 * Reads only the fields in `listingSchema` (+ populated `donor`).
 * There is intentionally no rating or distance — the schema has neither.
 */
export default function ListingCard({ listing, onClaim, busy }) {
  const now = useNow(20000)
  const [claimQuantity, setClaimQuantity] = useState(
    String(Math.min(1, Number(listing.remainingQuantity ?? listing.quantity) || 1)),
  )
  const category = CATEGORY_MAP[listing.category] || {
    label: listing.category,
    emoji: '🍽️',
  }
  const mode = listing.listingType || listing.mode || listing.listingMode || 'donation'
  const deadline = mode === 'sale'
    ? listing.expiresAt || listing.expiry
    : listing.pickupUntil
  const minutesLeft = deadline
    ? Math.round((new Date(deadline).getTime() - now) / 60000)
    : -1
  const hot = mode === 'sale' ? minutesLeft <= 1440 : minutesLeft <= 45
  const donorName = listing.donor?.orgName || listing.donor?.name || 'Donor'
  const remaining = Number(listing.remainingQuantity ?? listing.quantity) || 0
  const mrp = Number(listing.mrp)
  const salePrice = Number(listing.salePrice)
  const discount =
    mode === 'sale' && mrp > 0
      ? Math.round(((mrp - salePrice) / mrp) * 100)
      : 0

  const expiryClass =
    minutesLeft <= 0 ? 'expiry-dead' : hot ? 'expiry-hot' : 'expiry-ok'
  const expiryText = mode === 'sale'
    ? minutesLeft <= 0
      ? 'Expired'
      : minutesLeft < 60
        ? `Expires in ${minutesLeft}m`
        : minutesLeft < 1440
          ? `Expires in ${Math.floor(minutesLeft / 60)}h`
          : `Expires ${bestBefore(deadline)}`
    : minutesLeft <= 0
      ? 'Pickup closed'
      : minutesLeft < 60
        ? `Pickup in ${minutesLeft}m`
        : `Pickup in ${Math.floor(minutesLeft / 60)}h`

  return (
    <article className={`lcard ${mode === 'sale' ? 'lcard-sale' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`cat cat-${listing.category}`}>
            {category.emoji} {category.label}
          </span>
          <span className="truncate text-[11px] font-semibold text-muted">
            {donorName}
          </span>
        </div>
        <span className={`expiry ${expiryClass}`}>{expiryText}</span>
      </div>

      <h3 className="mt-4 mb-1 text-[19px] leading-tight">{listing.title}</h3>

      {mode === 'sale' ? (
        <>
          <div className="mt-2 flex items-end justify-between gap-3 rounded-xl bg-[#f3f6ef] px-4 py-3">
            <div>
              <span className="block text-[9px] font-extrabold tracking-[0.12em] text-muted uppercase">
                Special price
              </span>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                <strong className="font-display text-[27px] leading-none text-forest">
                  Rs {salePrice}
                </strong>
                {mrp > 0 ? (
                  <span className="text-[12px] font-medium text-muted line-through">
                    Rs {mrp}
                  </span>
                ) : null}
              </div>
            </div>
            {discount > 0 ? (
              <span className="rounded-full bg-forest px-2.5 py-1 text-[10px] font-extrabold text-white">
                {discount}% off
              </span>
            ) : null}
          </div>

          <div className="mt-3 flex items-center justify-between text-[12px]">
            <span className="font-bold text-ink">
              {remaining} {listing.unit || 'items'} available
            </span>
            <span className="text-muted">
              {listing.expiresAt || listing.expiry
                ? `Best before ${bestBefore(listing.expiresAt || listing.expiry)}`
                : 'No expiry date'}
            </span>
          </div>
        </>
      ) : (
        <div className="meta">
          <div>
            <b>{remaining}</b>
            <span>{listing.unit === 'meals' ? 'Serves' : listing.unit}</span>
          </div>
          <div>
            <b className="meta-time">{fmtWindowCompact(listing.pickupFrom, listing.pickupUntil)}</b>
            <span>Pickup window</span>
          </div>
        </div>
      )}

      <div className="mt-auto pt-4">
        <div className="mb-3 truncate text-[11.5px] text-[#57534a]" title={listing.pickupAddress}>
          <span aria-hidden>📍 </span>{listing.pickupAddress}
        </div>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor={`claim-${listing._id}`}>
            Quantity to {mode === 'sale' ? 'reserve' : 'claim'}
          </label>
          <input
            id={`claim-${listing._id}`}
            type="number"
            min="1"
            max={remaining}
            step="any"
            value={claimQuantity}
            onChange={(event) => setClaimQuantity(event.target.value)}
            className="field-input w-[82px] px-2 py-2 text-center"
            aria-label={`Quantity to ${mode === 'sale' ? 'reserve' : 'claim'}`}
          />
          <button
            type="button"
            className="claim-btn flex-1"
            onClick={() => onClaim(listing, Number(claimQuantity))}
            disabled={
              busy ||
              minutesLeft <= 0 ||
              remaining <= 0 ||
              !Number.isFinite(Number(claimQuantity)) ||
              Number(claimQuantity) <= 0 ||
              Number(claimQuantity) > remaining
            }
          >
            {busy
              ? 'Processing…'
              : mode === 'sale'
                ? 'Reserve items'
                : 'Claim donation'}
          </button>
        </div>
      </div>
    </article>
  )
}
