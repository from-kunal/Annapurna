import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAppSelector } from '../app/hooks'
import { ROLE_HOME } from '../lib/constants'

/**
 * Client-side convenience only — the server enforces roles. If the JWT is
 * missing we bounce to /login; if the role is wrong we send the user to
 * their own dashboard.
 */
export default function ProtectedRoute({ role }) {
  const { token, user } = useAppSelector((state) => state.auth)
  const location = useLocation()

  if (!token || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (role && user.role !== role) {
    return <Navigate to={ROLE_HOME[user.role] || '/'} replace />
  }

  return <Outlet />
}
