import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api, apiMessage } from '../../api/api'

const initialState = {
  data: null,
  status: 'idle',
  error: null,
}

// GET /api/stats — public aggregated impact summary.
export const fetchStats = createAsyncThunk(
  'stats/fetchStats',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/stats')
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not load the impact data.'))
    }
  },
)

const statsSlice = createSlice({
  name: 'stats',
  initialState,
  reducers: {
    resetStats() {
      return initialState
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStats.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchStats.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.data = action.payload
      })
      .addCase(fetchStats.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || 'Could not load the impact data.'
      })
  },
})

export const { resetStats } = statsSlice.actions
export default statsSlice.reducer
