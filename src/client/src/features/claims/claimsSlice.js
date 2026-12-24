import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api, apiMessage } from '../../api/api'

const initialState = {
  myClaims: [],
  status: 'idle',
  error: null,
}

// GET /api/claims/mine
export const fetchMyClaims = createAsyncThunk(
  'claims/fetchMyClaims',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/claims/mine')
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not load your claims.'))
    }
  },
)

export const cancelClaim = createAsyncThunk(
  'claims/cancelClaim',
  async (claimId, { rejectWithValue }) => {
    try {
      const { data } = await api.delete(`/claims/${claimId}`)
      return { ...data, id: data.id || claimId }
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not cancel this claim.'))
    }
  },
)

const claimsSlice = createSlice({
  name: 'claims',
  initialState,
  reducers: {
    resetClaims() {
      return initialState
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyClaims.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchMyClaims.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.myClaims = action.payload
      })
      .addCase(fetchMyClaims.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || 'Could not load your claims.'
      })
      .addCase(cancelClaim.fulfilled, (state, action) => {
        state.myClaims = state.myClaims.filter(
          (claim) => claim._id !== action.payload.id,
        )
      })
  },
})

export const { resetClaims } = claimsSlice.actions
export default claimsSlice.reducer
