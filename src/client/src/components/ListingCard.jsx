import { CATEGORY_MAP } from '../lib/constants'
import { bestBefore, fmtWindowCompact } from '../lib/format'
import { useNow } from '../lib/useNow'

/**
 * One card in the NGO live feed.
 * Reads only the fields in `listingSchema` (+ populated `donor`).
 * There is intentionally no rating or distance — the schema has neither.
 */
export default function ListingCard({ listing, onClaim, busy }) {
  const now = useNow(20000)
  const category = CATEGORY_MAP[listing.category] || {
    label: listing.category,
    emoji: '🍽️',
  }
  const minutesLeft = Math.round(
    (new Date(listing.pickupUntil).getTime() - now) / 60000,
  )
  const hot = minutesLeft <= 45
  const donorName = listing.donor?.orgName || listing.donor?.name || 'Donor'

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

      <h3 className="mt-3 mb-1 text-[18.5px] leading-tight">{listing.title}</h3>
      <p className="text-xs text-muted">
        <b className="text-ink">{donorName}</b>
      </p>

      <div className="meta">
        <div>
          <b>{listing.quantity}</b>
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
        <button
          type="button"
          className="claim-btn"
          onClick={() => onClaim(listing)}
          disabled={busy || minutesLeft <= 0}
        >
          {busy ? 'Claiming…' : 'Claim →'}
        </button>
      </div>
    </article>
  )
}
