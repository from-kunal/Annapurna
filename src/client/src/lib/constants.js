// Shared vocabulary. These values MUST stay in sync with the backend enums.
// Source of truth: API.md § Enums.

export const ROLES = ['donor', 'ngo', 'admin', 'customer', 'supermarket']

export const ROLE_HOME = {
  donor: '/my-listings',
  ngo: '/feed',
  admin: '/admin',
  customer: '/customer/dashboard',
  supermarket: '/supermarket/dashboard',
}

// `listings.category` enum — exactly what listingSchema allows.
export const CATEGORIES = [
  { value: 'cooked', label: 'Cooked', emoji: '🍛' },
  { value: 'bakery', label: 'Bakery', emoji: '🥐' },
  { value: 'packaged', label: 'Packaged', emoji: '🥫' },
  { value: 'dairy', label: 'Dairy', emoji: '🥛' },
  { value: 'raw', label: 'Raw', emoji: '🥬' },
]

export const CATEGORY_MAP = Object.fromEntries(
  CATEGORIES.map((c) => [c.value, c]),
)

// `listings.unit` — free string in the schema, these are the UI options.
export const UNITS = ['meals', 'kg', 'packs', 'pieces', 'litres']

// `listings.status` enum.
export const LISTING_STATUS = {
  available: { label: 'Available', className: 'st-available', bar: 'bar-green' },
  claimed: { label: 'Claimed', className: 'st-claimed', bar: 'bar-amber' },
  picked_up: { label: 'Picked Up', className: 'st-picked_up', bar: 'bar-grey' },
  expired: { label: 'Expired', className: 'st-expired', bar: 'bar-red' },
  cancelled: { label: 'Cancelled', className: 'st-cancelled', bar: 'bar-grey' },
}

// `claims.status` enum.
export const CLAIM_STATUS = {
  pending: { label: 'Pending pickup', className: 'st-pending' },
  completed: { label: 'Completed', className: 'st-completed' },
  cancelled: { label: 'Cancelled', className: 'st-cancelled' },
}

// Dhangadhi, Sudurpashchim — the only city this build serves. Every listing,
// donor and NGO lives here, so the city filter collapses to a static pill.
export const CITIES = ['Dhangadhi']

export const PROVINCE = 'Sudurpashchim'
export const COUNTRY = 'Nepal'

// Static marketing copy on the landing page; the public impact dashboard
// uses the aggregated stats endpoint instead (see API.md § 6.10).
export const LANDING_IMPACT = [
  { value: '1,248', label: 'Meals saved' },
  { value: '86', label: 'Donor partners' },
  { value: '12', label: 'NGO partners' },
  { value: '214', label: 'Pickups completed' },
]
