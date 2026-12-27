import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../api/axios';
import ClaimedDonationCard from '../components/ClaimedDonationCard';

export default function ClaimsPage() {
  const { user } = useSelector((state) => state.auth);
  const [listings, setListings] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  const trimmedSearch = search.trim().toLowerCase();
  const visibleListings = useMemo(() => {
    if (!trimmedSearch) return listings;
    return listings.filter((listing) => (
      [listing.name, listing.category, listing.description, listing.shopName, listing.sellerAddress]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(trimmedSearch))
    ));
  }, [listings, trimmedSearch]);

  useEffect(() => {
    if (user?.role !== 'ngo') return;

    const loadClaims = async () => {
      setStatus('loading');
      setError('');
      try {
        const response = await api.get('/listings/claimed');
        setListings(response.data.listings || []);
        setStatus('idle');
      } catch (requestError) {
        setError(requestError.response?.data?.message || 'Could not load your claims');
        setStatus('idle');
      }
    };

    loadClaims();
  }, [user?.role]);

  if (user && user.role !== 'ngo') return <Navigate to="/dashboard" replace />;

  return (
    <main className="dashboard">
      <section className="dashboard-header">
        <div>
          <span className="eyebrow">Your donation history</span>
          <h1>All claimed food</h1>
        </div>
        <Link className="button button-ghost" to="/dashboard">Back to dashboard</Link>
      </section>

      {error && <div className="alert alert-error marketplace-alert">{error}</div>}
      <div className="search-bar" role="search">
        <span className="search-icon" aria-hidden="true">⌕</span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search claimed food by name, category, or donor..."
          aria-label="Search claimed donations"
        />
        {search && (
          <button type="button" className="search-clear" onClick={() => setSearch('')} aria-label="Clear search">×</button>
        )}
      </div>
      {status === 'loading' ? (
        <p className="empty-state">Loading your claims...</p>
      ) : listings.length === 0 ? (
        <p className="empty-state">Your claimed donations will appear here.</p>
      ) : visibleListings.length === 0 ? (
        <p className="empty-state">No claimed donations match “{search.trim()}”. Try a different search or clear it.</p>
      ) : (
        <div className="food-grid">
          {visibleListings.map((listing) => (
            <ClaimedDonationCard key={listing._id} listing={listing} />
          ))}
        </div>
      )}
    </main>
  );
}
