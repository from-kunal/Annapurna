import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api, apiMessage } from '../../api/api'

const initialState = {
  data: null,
  mine: null,
  status: 'idle',
  mineStatus: 'idle',
  error: null,
  mineError: null,
}

export const fetchLeaderboard = createAsyncThunk(
  'leaderboard/fetchLeaderboard',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/leaderboard')
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not load the donor rankings.'))
    }
  },
)

export const fetchMyLeaderboard = createAsyncThunk(
  'leaderboard/fetchMyLeaderboard',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/leaderboard/mine')
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not load your donor ranking.'))
    }
  },
)

const leaderboardSlice = createSlice({
  name: 'leaderboard',
  initialState,
  reducers: {
    resetLeaderboard() {
      return initialState
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLeaderboard.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchLeaderboard.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.data = action.payload
      })
      .addCase(fetchLeaderboard.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || 'Could not load the donor rankings.'
      })
      .addCase(fetchMyLeaderboard.pending, (state) => {
        state.mineStatus = 'loading'
        state.mineError = null
      })
      .addCase(fetchMyLeaderboard.fulfilled, (state, action) => {
        state.mineStatus = 'succeeded'
        state.mine = action.payload
      })
      .addCase(fetchMyLeaderboard.rejected, (state, action) => {
        state.mineStatus = 'failed'
        state.mineError = action.payload || 'Could not load your donor ranking.'
      })
  },
})

export const { resetLeaderboard } = leaderboardSlice.actions
export default leaderboardSlice.reducer
