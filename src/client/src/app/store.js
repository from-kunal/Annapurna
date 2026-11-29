import { configureStore } from '@reduxjs/toolkit'
import authReducer from '../features/auth/authSlice'
import listingsReducer from '../features/listings/listingsSlice'
import claimsReducer from '../features/claims/claimsSlice'
import statsReducer from '../features/stats/statsSlice'
import leaderboardReducer from '../features/leaderboard/leaderboardSlice'
import uiReducer from '../features/ui/uiSlice'

// Mirrors the spec's store shape exactly.
export const store = configureStore({
  reducer: {
    auth: authReducer, // { user, token, status, error }
    listings: listingsReducer, // { feed, myListings, city, category, … }
    claims: claimsReducer, // { myClaims, status, error }
    stats: statsReducer, // { data, status, error }
    leaderboard: leaderboardReducer, // { data, mine, status, mineStatus, … }
    ui: uiReducer, // { toasts }
  },
})
