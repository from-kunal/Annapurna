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
  const windowEnd = mode === 'sale' ? listing.expiresAt : listing.pickupUntil
  const minutesLeft = windowEnd
    ? Math.round((new Date(windowEnd).getTime() - now) / 60000)
    : -1
  const hot = minutesLeft <= 45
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
  const expiryText =
    minutesLeft <= 0
      ? 'Window closed'
      : minutesLeft < 60
        ? `⏳ ${minutesLeft} min left`
        : `⏳ ${Math.floor(minutesLeft / 60)} h ${minutesLeft % 60} min left`

  return (
    <article className="lcard">
      <div className="flex items-center justify-between gap-2">
        <span className={`cat cat-${listing.category}`}>
          {category.emoji} {category.label}
        </span>
        <span className={`expiry ${expiryClass}`}>{expiryText}</span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className={`chip py-1 ${mode === 'sale' ? 'chip-active' : ''}`}>
          {mode === 'sale' ? 'For sale' : 'Donation'}
        </span>
        {mode === 'sale' && mrp > 0 ? (
          <span className="text-[11px] font-bold text-saffron-dk">
            MRP Rs {mrp} · Rs {salePrice}
            {discount === 50 ? ' · 50% off' : ` · ${discount}% off`}
          </span>
        ) : null}
      </div>

      <h3 className="mt-3 mb-1 text-[18.5px] leading-tight">{listing.title}</h3>
      <p className="text-xs text-muted">
        <b className="text-ink">{donorName}</b>
      </p>

      <div className="meta">
        <div>
          <b>{remaining}</b>
          <span>{listing.unit === 'meals' ? 'Serves' : listing.unit}</span>
        </div>
        <div>
          <b className="meta-time">{fmtWindowCompact(listing.pickupFrom, listing.pickupUntil)}</b>
          <span>Pickup</span>
        </div>
        <div>
          <b>{bestBefore(listing.pickupUntil)}</b>
          <span>Best before</span>
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2">
        <span className="max-w-[58%] truncate text-[11.5px] text-[#57534a]" title={listing.pickupAddress}>
          📍 {listing.pickupAddress}
        </span>
        <div className="flex shrink-0 items-center gap-2">
          <input
            type="number"
            min="1"
            max={remaining}
            value={claimQuantity}
            onChange={(event) => setClaimQuantity(event.target.value)}
            className="field-input w-16 px-2 py-2 text-center"
            aria-label="Claim quantity"
          />
          <button
            type="button"
            className="claim-btn"
            onClick={() => onClaim(listing, Number(claimQuantity))}
            disabled={busy || minutesLeft <= 0 || remaining <= 0}
          >
            {busy ? 'Claiming…' : 'Claim →'}
          </button>
        </div>
      </div>
    </article>
  )
}
