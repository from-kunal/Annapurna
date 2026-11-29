import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api, apiMessage } from '../../api/api'
import { loadToken, loadUser, saveSession } from '../../lib/storage'

const initialState = {
  user: loadUser(),
  token: loadToken(),
  status: 'idle', // idle | loading | succeeded | failed
  error: null,
}

export const login = createAsyncThunk(
  'auth/login',
  async ({ email, password }, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/login', { email, password })
      saveSession(data.token, data.user)
      return data // { token, user }
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not log in.'))
    }
  },
)

export const register = createAsyncThunk(
  'auth/register',
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/register', payload)
      saveSession(data.token, data.user)
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not create your account.'))
    }
  },
)

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout(state) {
      state.user = null
      state.token = null
      state.status = 'idle'
      state.error = null
    },
    clearAuthError(state) {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(login.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.user = action.payload.user
        state.token = action.payload.token
      })
      .addCase(login.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || 'Could not log in.'
      })
      .addCase(register.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(register.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.user = action.payload.user
        state.token = action.payload.token
      })
      .addCase(register.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || 'Could not create your account.'
      })
  },
})

export const { logout, clearAuthError } = authSlice.actions
export default authSlice.reducer
