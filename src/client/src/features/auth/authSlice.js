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
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not create your account.'))
    }
  },
)

export const verifyEmail = createAsyncThunk(
  'auth/verifyEmail',
  async ({ email, code }, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/verify-email', { email, code })
      saveSession(data.token, data.user)
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not verify your email.'))
    }
  },
)

export const resendVerification = createAsyncThunk(
  'auth/resendVerification',
  async (email, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/resend-verification', { email })
      return data
    } catch (error) {
      return rejectWithValue(apiMessage(error, 'Could not resend the verification code.'))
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
      .addCase(register.fulfilled, (state) => {
        state.status = 'succeeded'
        state.error = null
      })
      .addCase(register.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || 'Could not create your account.'
      })
      .addCase(verifyEmail.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(verifyEmail.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.user = action.payload.user
        state.token = action.payload.token
      })
      .addCase(verifyEmail.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || 'Could not verify your email.'
      })
      .addCase(resendVerification.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(resendVerification.fulfilled, (state) => {
        state.status = 'succeeded'
      })
      .addCase(resendVerification.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || 'Could not resend the verification code.'
      })
  },
})

export const { logout, clearAuthError } = authSlice.actions
export default authSlice.reducer
