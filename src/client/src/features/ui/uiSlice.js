import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  toasts: [], // { id, message, tone }
}

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    pushToast: {
      prepare(message, tone = 'success') {
        return {
          payload: {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            message,
            tone,
          },
        }
      },
      reducer(state, action) {
        state.toasts.push(action.payload)
      },
    },
    dismissToast(state, action) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload)
    },
  },
})

export const { pushToast, dismissToast } = uiSlice.actions
export default uiSlice.reducer
