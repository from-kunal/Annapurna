export default function ClaimedDonationCard({ listing }) {
  const formatDate = (value) => new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(value));

  return (
    <article className="food-card">
      <div className="food-card-top">
        <span className="listing-tag donation">Claimed</span>
        <span className="category-tag">{listing.category}</span>
      </div>
      <h3>{listing.name}</h3>
      <p className="quantity-line">{listing.quantity} {listing.unit}</p>
      <p className="listing-meta">Claimed {formatDate(listing.claimedAt)}</p>
      <p className="expiry-line">Use by {formatDate(listing.expiryDate)}</p>
      {listing.description && <p className="listing-description">{listing.description}</p>}
      <div className="seller-line">
        <strong>{listing.shopName}</strong>
        <a href={`tel:${listing.sellerPhone}`}>{listing.sellerPhone}</a>
        {listing.sellerAddress && <span>{listing.sellerAddress}</span>}
      </div>
    </article>
  );
}
