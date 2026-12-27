import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useTheme } from '../context/ThemeContext';
import { logout } from '../store/authSlice';
import api from '../api/axios';

const roleLabels = {
  customer: 'Customer',
  shopkeeper: 'Shopkeeper',
  grocery_store: 'Grocery store',
  hotel: 'Hotel',
  restaurant: 'Restaurant',
  party_venue: 'Wedding / party venue',
  ngo: 'NGO'
};

export default function Navbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, token } = useSelector((state) => state.auth);
  const { theme, toggleTheme } = useTheme();
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutAllStatus, setLogoutAllStatus] = useState('idle');
  const [logoutAllError, setLogoutAllError] = useState('');
  const profileRef = useRef(null);

  useEffect(() => {
    if (!profileOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!profileRef.current?.contains(event.target)) setProfileOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setProfileOpen(false);
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [profileOpen]);

  const handleLogout = () => {
    setProfileOpen(false);
    dispatch(logout());
    navigate('/');
  };

  const handleLogoutAll = async () => {
    if (!window.confirm('Log out of Annapurna on all devices, including this one?')) return;
    setLogoutAllStatus('loading');
    setLogoutAllError('');
    try {
      await api.post('/auth/logout-all');
      handleLogout();
    } catch (error) {
      setLogoutAllError(error.response?.data?.message || 'Could not log out all devices. Please try again.');
      setLogoutAllStatus('idle');
    }
  };

  return (
    <header className="navbar">
      <Link className="brand" to="/" aria-label="Annapurna home">
        <span className="brand-mark">A</span>
        <span>Annapurna</span>
      </Link>
      <nav className="nav-links" aria-label="Main navigation">
        <NavLink to="/">Home</NavLink>
        {token && <NavLink to="/dashboard">Dashboard</NavLink>}
      </nav>
      <div className="nav-actions">
        <button className="icon-button" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === 'light' ? '☾' : '☀'}
        </button>
        {token ? (
          <>
            <div className="profile-menu" ref={profileRef}>
              <button
                className="profile-trigger"
                type="button"
                aria-expanded={profileOpen}
                aria-controls="profile-details"
                onClick={() => setProfileOpen((open) => !open)}
              >
                <span className="nav-user">{user?.name?.charAt(0)?.toUpperCase() || 'A'}</span>
                <span className="profile-trigger-name">{user?.name || 'My profile'}</span>
              </button>
              {profileOpen && (
                <section className="profile-popover" id="profile-details" aria-label="Your profile details">
                  <div className="profile-popover-heading">
                    <span className="eyebrow">Account details</span>
                    <strong>{user?.name || 'Profile'}</strong>
                  </div>
                  {user ? (
                    <dl className="profile-details">
                      <div><dt>Full name</dt><dd>{user.name || 'Not provided'}</dd></div>
                      <div><dt>Email</dt><dd>{user.email || 'Not provided'}</dd></div>
                      <div><dt>Account type</dt><dd>{roleLabels[user.role] || user.role || 'Not provided'}</dd></div>
                      <div><dt>Organization / shop</dt><dd>{user.organizationName || 'Not provided'}</dd></div>
                      <div><dt>Phone</dt><dd>{user.phone || 'Not provided'}</dd></div>
                      <div><dt>Address</dt><dd>{user.address || 'Not provided'}</dd></div>
                    </dl>
                  ) : (
                    <p className="profile-loading">Loading your profile details...</p>
                  )}
                  {logoutAllError && <p className="profile-action-error" role="alert">{logoutAllError}</p>}
                  <button
                    className="button button-full button-ghost profile-logout-current"
                    type="button"
                    onClick={handleLogout}
                  >
                    Log out this device
                  </button>
                  <button
                    className="button button-full button-ghost profile-logout-all"
                    type="button"
                    onClick={handleLogoutAll}
                    disabled={logoutAllStatus === 'loading'}
                  >
                    {logoutAllStatus === 'loading' ? 'Logging out everywhere...' : 'Log out of all devices'}
                  </button>
                  <button className="button button-full profile-close" type="button" onClick={() => setProfileOpen(false)}>Close</button>
                </section>
              )}
            </div>
            <button className="button button-small button-ghost" onClick={handleLogout}>Log out this device</button>
          </>
        ) : (
          <>
            <Link className="button button-small button-ghost" to="/login">Log in</Link>
            <Link className="button button-small" to="/register">Get started</Link>
          </>
        )}
      </div>
    </header>
  );
}