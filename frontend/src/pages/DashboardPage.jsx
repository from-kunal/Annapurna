import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import ClaimedDonationCard from '../components/ClaimedDonationCard';

const retailSellerRoles = ['shopkeeper', 'grocery_store'];
const eventDonorRoles = ['hotel', 'restaurant', 'party_venue'];

export default function DashboardPage() {
  const { user } = useSelector((state) => state.auth);
  const [listings, setListings] = useState([]);
  const [claimedListings, setClaimedListings] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: '',
    category: 'Packaged food',
    quantity: 1,
    unit: 'pack',
    expiryDate: '',
    preparedAt: '',
    storageNotes: '',
    isUnserved: false,
    listingType: 'sale',
    mrp: '',
    description: ''
  });

  const isRetailSeller = retailSellerRoles.includes(user?.role);
  const isEventDonor = eventDonorRoles.includes(user?.role);
  const isSeller = isRetailSeller || isEventDonor;
  const isNgo = user?.role === 'ngo';

  const trimmedSearch = search.trim().toLowerCase();
  const visibleListings = useMemo(() => {
    if (!trimmedSearch) return listings;
    return listings.filter((listing) => (
      [listing.name, listing.category, listing.description, listing.shopName, listing.sellerAddress]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(trimmedSearch))
    ));
  }, [listings, trimmedSearch]);

  const loadListings = async () => {
    setStatus('loading');
    setError('');
    try {
      const endpoint = isSeller ? '/listings/mine' : isNgo ? '/listings/donations' : '/listings/sales';
      const [response, claimsResponse] = await Promise.all([
        api.get(endpoint),
        ...(isNgo ? [api.get('/listings/claimed')] : [])
      ]);
      setListings(response.data.listings || []);
      if (isNgo) setClaimedListings(claimsResponse.data.listings || []);
      setStatus('idle');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load listings');
      setStatus('idle');
    }
  };

  useEffect(() => {
    if (user?.role) loadListings();
  }, [user?.role]);

  const submitListing = async (event) => {
    event.preventDefault();
    setStatus('loading');
    setError('');
    setNotice(null);
    try {
      const payload = {
        ...form,
        listingType: isEventDonor ? 'donation' : form.listingType
      };
      const response = await api.post('/listings', payload);
      const { notification } = response.data;
      if (notification?.status === 'failed') {
        setNotice({ type: 'error', text: notification.message });
      } else if (notification?.status === 'no_recipients') {
        setNotice({ type: 'error', text: 'Donation posted, but there are no verified NGO accounts to email yet.' });
      } else if (notification?.status === 'sent') {
        setNotice({ type: 'success', text: `Donation posted and emailed to ${notification.recipientCount} verified NGOs.` });
      }
      setShowForm(false);
      setForm({
        name: '',
        category: 'Packaged food',
        quantity: 1,
        unit: 'pack',
        expiryDate: '',
        preparedAt: '',
        storageNotes: '',
        isUnserved: false,
        listingType: isEventDonor ? 'donation' : 'sale',
        mrp: '',
        description: ''
      });
      await loadListings();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not add food listing');
      setStatus('idle');
    }
  };

  const claimDonation = async (listing) => {
    setStatus('loading');
    setError('');
    setNotice(null);
    try {
      await api.post(`/listings/${listing._id}/claim`);
      setNotice({ type: 'success', text: `You claimed all ${listing.quantity} ${listing.unit} of ${listing.name}. Contact the donor to arrange pickup.` });
      await loadListings();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not claim this donation');
      setStatus('idle');
    }
  };

  const retryNotifications = async (listing) => {
    setStatus('loading');
    setError('');
    setNotice(null);
    try {
      const response = await api.post(`/listings/${listing._id}/notify-ngos`);
      setNotice({
        type: response.data.notification.status === 'sent' ? 'success' : 'error',
        text: response.data.notification.status === 'sent'
          ? `Email alert sent to ${response.data.notification.recipientCount} verified NGOs.`
          : 'No verified NGO email addresses are registered yet.'
      });
      await loadListings();
    } catch (requestError) {
      setError(requestError.response?.data?.notification?.message || requestError.response?.data?.message || 'Could not email NGOs');
      setStatus('idle');
    }
  };

  const roleLabel = isNgo
    ? 'NGO food hub'
    : isEventDonor
      ? 'Food donation partner'
      : isSeller
        ? 'Seller dashboard'
        : 'Customer marketplace';

  const formatDate = (value, includeTime = false) => new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: 'numeric', minute: '2-digit' } : {})
  }).format(new Date(value));

  return (
    <main className="dashboard">
      <section className="dashboard-header">
        <div>
          <span className="eyebrow">{roleLabel}</span>
          <h1>{isNgo ? 'Help reach every plate.' : isEventDonor ? 'Share safe, unserved food.' : isSeller ? 'Turn excess into impact.' : 'Save good food.'}</h1>
        </div>
        {isSeller && (
          <button className="button" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Close form' : isEventDonor ? 'Donate event food' : 'Add food listing'}
          </button>
        )}
      </section>

      {error && <div className="alert alert-error marketplace-alert">{error}</div>}
      {notice && <div className={`alert ${notice.type === 'success' ? 'alert-success' : 'alert-error'} marketplace-alert`}>{notice.text}</div>}

      {isSeller && showForm && (
        <form className="listing-form" onSubmit={submitListing}>
          <div className="form-heading">
            <div>
              <span className="eyebrow">{isEventDonor ? 'Donation for NGOs only' : 'New listing'}</span>
              <h2>{isEventDonor ? 'Event food details' : 'Food details'}</h2>
            </div>
          </div>
          <div className="listing-form-grid">
            <label>Food name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Rice, prepared meals, bread..." /></label>
            <label>Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option>Packaged food</option><option>Prepared meals</option><option>Fresh produce</option><option>Dairy</option><option>Beverages</option><option>Bakery</option><option>Grains</option></select></label>
            <label>Quantity<input required type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></label>
            <label>Unit<select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}><option value="pack">Pack</option><option value="piece">Piece</option><option value="kg">Kg</option><option value="litre">Litre</option><option value="box">Box</option><option value="serving">Serving</option><option value="tray">Tray</option></select></label>
            {isEventDonor ? (
              <>
                <label>Prepared on<input required type="datetime-local" value={form.preparedAt} onChange={(e) => setForm({ ...form, preparedAt: e.target.value })} /></label>
                <label>Use by<input required type="datetime-local" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></label>
                <label className="full-field">Storage / handling details<textarea required maxLength="300" rows="2" value={form.storageNotes} onChange={(e) => setForm({ ...form, storageNotes: e.target.value })} placeholder="How the food has been stored and how it should be handled" /></label>
                <label className="check-field full-field">
                  <input type="checkbox" required checked={form.isUnserved} onChange={(e) => setForm({ ...form, isUnserved: e.target.checked })} />
                  This food has not been served to guests and has been stored safely.
                </label>
                <div className="donation-only full-field">Donation only — this listing is visible to NGOs, not customers.</div>
              </>
            ) : (
              <>
                <label>Expiry date<input required type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></label>
                <label>Listing type<select value={form.listingType} onChange={(e) => setForm({ ...form, listingType: e.target.value })}><option value="sale">Sell to customers</option><option value="donation">Donate to NGO</option></select></label>
                {form.listingType === 'sale' && (
                  <label>MRP (₹)<input required type="number" min="1" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} /></label>
                )}
              </>
            )}
            <label className="full-field">Additional details<textarea rows="3" maxLength="500" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Ingredients, allergens, packaging, event or pickup notes" /></label>
          </div>
          {!isEventDonor && form.listingType === 'sale' && form.mrp && (
            <p className="discount-note">Annapurna customer price: <strong>₹{(Number(form.mrp) * 0.5).toFixed(2)}</strong> (50% off)</p>
          )}
          {isRetailSeller && <p className="expiry-rule">Food listings require at least 2 months remaining before expiry.</p>}
          {isEventDonor && <p className="expiry-rule">Event food must still be safe to consume at pickup. NGOs receive the use-by time and storage details.</p>}
          <button className="button" disabled={status === 'loading'}>
            {status === 'loading' ? 'Publishing...' : isEventDonor || form.listingType === 'donation' ? 'Publish donation' : 'Publish listing'}
          </button>
        </form>
      )}

      {isNgo && (
        <section className="marketplace">
          <div className="marketplace-heading">
            <div>
              <span className="eyebrow">Your donation history</span>
              <h2>Claimed food</h2>
            </div>
            <Link className="button button-small button-ghost" to="/dashboard/claim">View all claims</Link>
          </div>
          {status === 'loading' ? (
            <p className="empty-state">Loading your claims...</p>
          ) : claimedListings.length === 0 ? (
            <p className="empty-state">Your claimed donations will appear here.</p>
          ) : (
            <div className="food-grid">
              {claimedListings.slice(0, 4).map((listing) => (
                <ClaimedDonationCard key={listing._id} listing={listing} />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="marketplace">
        <div className="marketplace-heading">
          <div>
            <span className="eyebrow">{isSeller ? 'Your inventory' : isNgo ? 'Available donations' : 'Available near-expiry offers'}</span>
            <h2>
              {isSeller
                ? 'Your listings'
                : trimmedSearch
                  ? `${visibleListings.length} of ${listings.length} food ${listings.length === 1 ? 'listing' : 'listings'} found`
                  : `${listings.length} food ${listings.length === 1 ? 'listing' : 'listings'} found`}
            </h2>
          </div>
          {!isSeller && <button className="icon-button" onClick={loadListings} aria-label="Refresh listings">↻</button>}
        </div>
        <div className="search-bar" role="search">
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isSeller ? 'Search your listings by food, category, or shop...' : 'Search by food, category, shop, or address...'}
            aria-label="Search listings"
          />
          {search && (
            <button type="button" className="search-clear" onClick={() => setSearch('')} aria-label="Clear search">×</button>
          )}
        </div>
        {status === 'loading' ? (
          <p className="empty-state">Loading listings...</p>
        ) : listings.length === 0 ? (
          <p className="empty-state">{isSeller ? 'No listings yet. Add the first one above.' : 'No available listings right now.'}</p>
        ) : visibleListings.length === 0 ? (
          <p className="empty-state">No listings match “{search.trim()}”. Try a different search or clear it.</p>
        ) : (
          <div className="food-grid">
            {visibleListings.map((listing) => (
              <article className="food-card" key={listing._id}>
                <div className="food-card-top">
                  <span className={`listing-tag ${listing.listingType}`}>{listing.status === 'claimed' ? 'Claimed by NGO' : listing.listingType === 'donation' ? 'Free donation' : '50% off'}</span>
                  <span className="category-tag">{listing.category}</span>
                </div>
                <h3>{listing.name}</h3>
                <p className="quantity-line">{listing.quantity} {listing.unit}</p>
                {listing.listingType === 'sale' ? (
                  <div className="price-line"><del>₹{listing.mrp}</del><strong>₹{listing.salePrice}</strong></div>
                ) : (
                  <div className="free-line">Free for NGO</div>
                )}
                <p className="expiry-line">Use by {formatDate(listing.expiryDate, isEventDonor)}</p>
                {listing.preparedAt && <p className="listing-meta">Prepared {formatDate(listing.preparedAt, true)}</p>}
                {listing.storageNotes && <p className="listing-meta">Storage: {listing.storageNotes}</p>}
                {listing.description && <p className="listing-description">{listing.description}</p>}
                <div className="seller-line">
                  <strong>{listing.shopName}</strong>
                  <a href={`tel:${listing.sellerPhone}`}>{listing.sellerPhone}</a>
                  {listing.sellerAddress && <span>{listing.sellerAddress}</span>}
                </div>
                {isNgo && listing.listingType === 'donation' && (
                  <button className="button claim-button" onClick={() => claimDonation(listing)} disabled={status === 'loading'}>
                    Claim all {listing.quantity} {listing.unit}
                  </button>
                )}
                {isSeller && listing.claimedBy && (
                  <div className="claimed-detail">
                    <strong>Claimed by {listing.claimedBy.organizationName || listing.claimedBy.name}</strong>
                    <span>Contact: {listing.claimedBy.name}</span>
                    {listing.claimedBy.phone && <a href={`tel:${listing.claimedBy.phone}`}>{listing.claimedBy.phone}</a>}
                    {listing.claimedBy.address && <span>{listing.claimedBy.address}</span>}
                    {listing.claimedAt && <span>Claimed {formatDate(listing.claimedAt, true)}</span>}
                  </div>
                )}
                {isSeller && listing.listingType === 'donation' && ['failed', 'no_recipients'].includes(listing.ngoNotificationStatus) && (
                  <div className="notification-retry">
                    <p>{listing.ngoNotificationStatus === 'failed' ? 'NGO email alerts failed.' : 'No verified NGOs were available when this was posted.'}</p>
                    <button className="button button-small button-ghost" onClick={() => retryNotifications(listing)} disabled={status === 'loading'}>Retry NGO email alert</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
