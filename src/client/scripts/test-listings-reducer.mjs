import assert from 'node:assert/strict'
import listingsReducer from '../src/features/listings/listingsSlice.js'

const initialState = listingsReducer(undefined, { type: 'test/init' })
const donation = {
  _id: 'donation-1',
  listingType: 'donation',
  status: 'claimed',
  quantity: 5,
  remainingQuantity: 5,
}
const afterDonationClaim = listingsReducer(
  { ...initialState, feed: [donation] },
  { type: 'listings/claimListing/fulfilled', payload: { listing: donation } },
)
assert.equal(afterDonationClaim.feed.length, 0)
console.log('ok   claimed donation is removed from the client feed')

const sale = {
  _id: 'sale-1',
  listingType: 'sale',
  status: 'available',
  quantity: 5,
  remainingQuantity: 3,
}
const afterPartialSaleClaim = listingsReducer(
  { ...initialState, feed: [{ ...sale, remainingQuantity: 5 }] },
  { type: 'listings/claimListing/fulfilled', payload: { listing: sale } },
)
assert.equal(afterPartialSaleClaim.feed.length, 1)
assert.equal(afterPartialSaleClaim.feed[0].remainingQuantity, 3)
console.log('ok   partial sale keeps the card and updates remaining stock')
