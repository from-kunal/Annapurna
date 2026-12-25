import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api, apiMessage } from '../../api/api.js'

const initialState = {
  feed: [],
  myListings: [],
  city: null,
  category: 'all',
  feedStatus: 'idle',
  myStatus: 'idle',
  actionStatus: 'idle',
  error: null,
}

// GET /api/listings?city=X&category=Y
export const fetchFeed = createAsyncThunk(
  'listings/fetchFeed',
  async ({ city, category } = {}, { rejectWithValue }) => {
    try {
      const params = {}
      if (city) params.city = city
      if (category && category !== 'all') params.category = category
      const { data } = await api.get('/listings', { params })
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not load the live feed.'))
    }
  },
)

// GET /api/listings/mine
export const fetchMyListings = createAsyncThunk(
  'listings/fetchMyListings',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/listings/mine')
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not load your listings.'))
    }
  },
)

// POST /api/listings
export const createListing = createAsyncThunk(
  'listings/createListing',
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/listings', payload)
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not post your listing.'))
    }
  },
)

// POST /api/listings/:id/claim  ->  { listing, claim }
export const claimListing = createAsyncThunk(
  'listings/claimListing',
  async ({ listingId, quantity }, { rejectWithValue }) => {
    try {
      const { data } = await api.post(`/listings/${listingId}/claim`, {
        quantity,
      })
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not claim this listing.'))
    }
  },
)

// PATCH /api/listings/:id/complete  ->  { listing, claim }
export const completeListing = createAsyncThunk(
  'listings/completeListing',
  async ({ listingId, claimId }, { rejectWithValue }) => {
    try {
      const { data } = await api.patch(
        `/listings/${listingId}/complete`,
        claimId ? { claimId } : {},
      )
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not confirm the pickup.'))
    }
  },
)

// DELETE /api/listings/:id  ->  { message, id }
export const cancelListing = createAsyncThunk(
  'listings/cancelListing',
  async (listingId, { rejectWithValue }) => {
    try {
      const { data } = await api.delete(`/listings/${listingId}`)
      return { ...data, id: data.id || listingId }
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not cancel this listing.'))
    }
  },
)

const listingsSlice = createSlice({
  name: 'listings',
  initialState,
  reducers: {
    setCity(state, action) {
      state.city = action.payload
    },
    setCategory(state, action) {
      state.category = action.payload
    },
    clearListingsError(state) {
      state.error = null
    },
    resetListings() {
      return initialState
    },
  },
  extraReducers: (builder) => {
    builder
      // feed
      .addCase(fetchFeed.pending, (state) => {
        state.feedStatus = 'loading'
        state.error = null
      })
      .addCase(fetchFeed.fulfilled, (state, action) => {
        state.feedStatus = 'succeeded'
        state.feed = action.payload
      })
      .addCase(fetchFeed.rejected, (state, action) => {
        state.feedStatus = 'failed'
        state.error = action.payload || 'Could not load the live feed.'
      })
      // my listings
      .addCase(fetchMyListings.pending, (state) => {
        state.myStatus = 'loading'
        state.error = null
      })
      .addCase(fetchMyListings.fulfilled, (state, action) => {
        state.myStatus = 'succeeded'
        state.myListings = action.payload
      })
      .addCase(fetchMyListings.rejected, (state, action) => {
        state.myStatus = 'failed'
        state.error = action.payload || 'Could not load your listings.'
      })
      // create
      .addCase(createListing.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })
      .addCase(createListing.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'
        state.myListings.unshift(action.payload)
      })
      .addCase(createListing.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error = action.payload || 'Could not post your listing.'
      })
      // claim
      .addCase(claimListing.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })
      .addCase(claimListing.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'
        const remaining = Number(
          action.payload.listing.remainingQuantity ??
            action.payload.listing.quantity ??
            0,
        )
        const sale = (action.payload.listing.listingType ||
          action.payload.listing.mode ||
          action.payload.listing.listingMode) === 'sale'
        const stillAvailable = sale &&
          remaining > 0 &&
          action.payload.listing.status === 'available'
        state.feed = stillAvailable
          ? state.feed.map((listing) =>
              listing._id === action.payload.listing._id
                ? {
                    ...listing,
                    remainingQuantity: remaining,
                    status: action.payload.listing.status,
                  }
                : listing,
            )
          : state.feed.filter(
              (listing) => listing._id !== action.payload.listing._id,
            )
      })
      .addCase(claimListing.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error = action.payload || 'Could not claim this listing.'
      })
      // complete pickup
      .addCase(completeListing.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })
      .addCase(completeListing.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'
        const index = state.myListings.findIndex(
          (listing) => listing._id === action.payload.listing._id,
        )
        if (index !== -1) {
          const existing = state.myListings[index]
          const currentClaim = (existing.claims || []).find(
            (claim) => claim._id === action.payload.claim._id,
          )
          const updatedClaim = {
            ...currentClaim,
            ...action.payload.claim,
            ngo: action.payload.claim.ngo && typeof action.payload.claim.ngo === 'object'
              ? action.payload.claim.ngo
              : currentClaim?.ngo,
            customer: action.payload.claim.customer &&
              typeof action.payload.claim.customer === 'object'
              ? action.payload.claim.customer
              : currentClaim?.customer,
          }
          const claims = (existing.claims || []).map((claim) =>
            claim._id === action.payload.claim._id
              ? updatedClaim
              : claim,
          )
          if (!claims.some((claim) => claim._id === action.payload.claim._id)) {
            claims.unshift(updatedClaim)
          }
          state.myListings[index] = {
            ...existing,
            status: action.payload.listing.status,
            updatedAt: action.payload.listing.updatedAt,
            claims,
            claim: claims[0] || updatedClaim,
          }
        }
      })
      .addCase(completeListing.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error = action.payload || 'Could not confirm the pickup.'
      })
      // cancel
      .addCase(cancelListing.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })
      .addCase(cancelListing.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'
        state.myListings = state.myListings.filter(
          (listing) => listing._id !== action.payload.id,
        )
      })
      .addCase(cancelListing.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error = action.payload || 'Could not cancel this listing.'
      })
  },
})

export const { setCity, setCategory, clearListingsError, resetListings } =
  listingsSlice.actions
export default listingsSlice.reducer
