import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import { logout } from '../features/auth/authSlice'
import { resetClaims } from '../features/claims/claimsSlice'
import { resetListings } from '../features/listings/listingsSlice'
import { resetStats } from '../features/stats/statsSlice'
import { resetLeaderboard } from '../features/leaderboard/leaderboardSlice'
import { ROLE_HOME } from '../lib/constants'
import { initials } from '../lib/format'
import { clearSession } from '../lib/storage'
import Brand from './Brand'

const LINKS = {
  donor: [
    ['/my-listings', 'My Listings'],
    ['/add-food', '+ Add Food'],
    ['/leaderboard', 'Donor Rankings'],
  ],
  ngo: [
    ['/feed', 'Live Feed'],
    ['/my-claims', 'My Claims'],
    ['/leaderboard', 'Donor Rankings'],
  ],
  admin: [
    ['/admin', 'Overview'],
    ['/leaderboard', 'Donor Rankings'],
  ],
  customer: [
    ['/customer/dashboard', 'Marketplace'],
    ['/customer/claims', 'My Claims'],
  ],
  supermarket: [
    ['/supermarket/dashboard', 'My Products'],
    ['/add-product', '+ Add Product'],
  ],
}

const ROLE_LABEL = { donor: 'Donor', ngo: 'NGO', admin: 'Admin', customer: 'Customer', supermarket: 'Supermarket' }

/**
 * Two shapes:
 *  - variant="public"  → marketing nav (Landing, Login, Register)
 *  - variant="app"     → role-aware dashboard nav
 */
export default function Navbar({ variant = 'app', landingLinks = false, cityControl }) {
  const { user } = useAppSelector((state) => state.auth)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()

  function handleLogout() {
    clearSession()
    dispatch(logout())
    dispatch(resetListings())
    dispatch(resetClaims())
    dispatch(resetStats())
    dispatch(resetLeaderboard())
    navigate('/')
  }

  if (variant === 'public') {
    return (
      <nav className="appbar">
        <Brand subtitle="अन्नसेतु · Food Bridge" />
        {landingLinks ? (
          <ul className="hidden items-center gap-7 text-[13.5px] font-semibold text-[#4a4a40] lg:flex">
            <li>
              <a className="nav-link" href="#how">
                How it works
              </a>
            </li>
            <li>
              <a className="nav-link" href="#impact">
                Impact
              </a>
            </li>
            <li>
              <Link className="nav-link" to="/leaderboard">
                Donor Rankings
              </Link>
            </li>
            <li>
              <Link className="nav-link" to="/register?role=donor">
                For Donors
              </Link>
            </li>
            <li>
              <Link className="nav-link" to="/register?role=ngo">
                For NGOs
              </Link>
            </li>
            <li>
              <Link className="nav-link" to="/register?role=customer">
                For Customers
              </Link>
            </li>
          </ul>
        ) : null}
        <div className="flex items-center gap-2.5">
          {user ? (
            <Link className="btn btn-forest btn-sm" to={ROLE_HOME[user.role] || '/'}>
              Go to dashboard
            </Link>
          ) : (
            <>
              <Link className="btn btn-ghost btn-sm" to="/login">
                Log in
              </Link>
              <Link className="btn btn-forest btn-sm" to="/register">
                Get Started
              </Link>
            </>
          )}
        </div>
      </nav>
    )
  }

  const links = LINKS[user?.role] || []

  return (
    <nav className="appbar">
      <Brand
        subtitle={`${user?.orgName || user?.name || 'Guest'} · ${ROLE_LABEL[user?.role] || ''}`}
        to={ROLE_HOME[user?.role] || '/'}
      />

      <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {links.map(([to, label]) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-3">
        {cityControl || (
          <span className="city-pill hidden sm:inline-flex">
            📍 {user?.city || 'Dhangadhi'}
          </span>
        )}
        <span className="bell" title="Notifications">
          🔔
        </span>
        <div className="avatar" title={user?.orgName || user?.name}>
          {initials(user?.orgName || user?.name || 'AS')}
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="nav-link cursor-pointer border-0 bg-transparent"
        >
          <span className="hidden md:inline">Log out</span>
          <span className="md:hidden" aria-label="Log out">↪</span>
        </button>
      </div>
    </nav>
  )
}
