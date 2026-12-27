import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api from '../api/axios';

const savedToken = localStorage.getItem('annapurna_token');

export const register = createAsyncThunk('auth/register', async (data, { rejectWithValue }) => {
  try {
    const response = await api.post('/auth/register', data);
    return response.data;
  } catch (error) {
    const data = error.response?.data;
    if (data?.verificationPending && data.email) {
      return rejectWithValue({
        message: data.message || 'Could not send verification email',
        email: data.email,
        verificationPending: true
      });
    }
    return rejectWithValue(error.response?.data?.message || 'Registration failed');
  }
});

export const login = createAsyncThunk('auth/login', async (data, { rejectWithValue }) => {
  try {
    const response = await api.post('/auth/login', data);
    return response.data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.message || 'Login failed');
  }
});

export const verifyEmail = createAsyncThunk('auth/verifyEmail', async (data, { rejectWithValue }) => {
  try {
    const response = await api.post('/auth/verify-email', data);
    return response.data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.message || 'Verification failed');
  }
});

export const resendCode = createAsyncThunk('auth/resendCode', async (email, { rejectWithValue }) => {
  try {
    const response = await api.post('/auth/resend-code', { email });
    return response.data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.message || 'Could not resend code');
  }
});

export const getProfile = createAsyncThunk('auth/getProfile', async (_, { rejectWithValue }) => {
  try {
    const response = await api.get('/auth/me');
    return response.data;
  } catch (error) {
    localStorage.removeItem('annapurna_token');
    return rejectWithValue(error.response?.data?.message || 'Session expired');
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    token: savedToken,
    pendingEmail: localStorage.getItem('annapurna_pending_email') || '',
    status: 'idle',
    error: null,
    message: ''
  },
  reducers: {
    clearAuthMessage(state) {
      state.error = null;
      state.message = '';
    },
    setPendingEmail(state, email) {
      state.pendingEmail = email;
      localStorage.setItem('annapurna_pending_email', email);
    },
    logout(state) {
      state.user = null;
      state.token = null;
      state.pendingEmail = '';
      localStorage.removeItem('annapurna_token');
      localStorage.removeItem('annapurna_pending_email');
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(register.pending, (state) => { state.status = 'loading'; state.error = null; })
      .addCase(register.fulfilled, (state, action) => {
        state.status = 'idle';
        state.message = action.payload.message;
        state.pendingEmail = action.payload.email;
        localStorage.setItem('annapurna_pending_email', action.payload.email);
      })
      .addCase(register.rejected, (state, action) => {
        state.status = 'idle';
        state.error = action.payload?.message || action.payload;
        if (action.payload?.verificationPending && action.payload.email) {
          state.pendingEmail = action.payload.email;
          localStorage.setItem('annapurna_pending_email', action.payload.email);
        }
      })
      .addCase(login.pending, (state) => { state.status = 'loading'; state.error = null; })
      .addCase(login.fulfilled, (state, action) => {
        state.status = 'idle';
        state.token = action.payload.token;
        state.user = action.payload.user;
        localStorage.setItem('annapurna_token', action.payload.token);
      })
      .addCase(login.rejected, (state, action) => { state.status = 'idle'; state.error = action.payload; })
      .addCase(verifyEmail.pending, (state) => { state.status = 'loading'; state.error = null; })
      .addCase(verifyEmail.fulfilled, (state, action) => {
        state.status = 'idle';
        state.token = action.payload.token;
        state.user = action.payload.user;
        state.pendingEmail = '';
        state.message = action.payload.message;
        localStorage.setItem('annapurna_token', action.payload.token);
        localStorage.removeItem('annapurna_pending_email');
      })
      .addCase(verifyEmail.rejected, (state, action) => { state.status = 'idle'; state.error = action.payload; })
      .addCase(resendCode.pending, (state) => { state.status = 'loading'; state.error = null; state.message = ''; })
      .addCase(resendCode.fulfilled, (state, action) => { state.status = 'idle'; state.message = action.payload.message; })
      .addCase(resendCode.rejected, (state, action) => { state.status = 'idle'; state.error = action.payload; })
      .addCase(getProfile.fulfilled, (state, action) => { state.user = action.payload.user; })
      .addCase(getProfile.rejected, (state) => { state.token = null; state.user = null; });
  }
});

export const { clearAuthMessage, setPendingEmail, logout } = authSlice.actions;
export default authSlice.reducer;
