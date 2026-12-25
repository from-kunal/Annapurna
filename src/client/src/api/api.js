import axios from 'axios'

/**
 * The ONLY HTTP client in the app.
 *
 * VITE_API_URL must include the /api prefix, because every call below is
 * written as a resource path (`/listings`, `/auth/login`, …) exactly like
 * the spec's Redux example. So:
 *   VITE_API_URL=/api                                  (mock backend)
 *   VITE_API_URL=https://annapurna-api.onrender.com/api (real backend)
 */
export const api = axios.create({
  baseURL: import.meta.env?.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
})

// Attach the JWT to every request. This is the only place a token is read
// for network purposes.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Expired/invalid session -> clear local state and bounce to /login.
// Auth endpoints are excluded so a bad password shows a form error instead.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const url = error?.config?.url || ''
    if (status === 401 && !url.startsWith('/auth/')) {
      try {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
      } catch {
        /* ignore */
      }
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login')
      }
    }
    return Promise.reject(error)
  },
)

/** Backend error shape is `{ message: string }` — read it, fall back safely. */
export function apiMessage(error, fallback = 'Something went wrong. Please try again.') {
  return error?.response?.data?.message || error?.message || fallback
}
