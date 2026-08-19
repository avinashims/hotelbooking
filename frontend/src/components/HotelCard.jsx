import { Link } from 'react-router-dom';
import { amenityLabel, hotelImg, inr } from '../dates';

export default function HotelCard({ hotel, search }) {
  const id = hotel.id || hotel._id;
  const qs = search ? `?${new URLSearchParams(search)}` : '';
  const price = hotel.pricing;

  return (
    <article className="hotel-card">
      <img src={hotelImg(hotel)} alt={hotel.name} />
      <div className="hotel-body">
        <div className="muted">{(hotel.collection || '').replaceAll('_', ' ').toUpperCase()}</div>
        <h3>{hotel.name}</h3>
        <div className="muted">{[hotel.locality, hotel.city].filter(Boolean).join(', ')}</div>
        <p>
          <span className="rating">{hotel.ratingAvg?.toFixed?.(1) || hotel.ratingAvg || 'NEW'}</span>
          <span className="muted"> ({hotel.reviewCount || 0} ratings)</span>
        </p>
        <div className="tags">
          {(hotel.amenities || []).slice(0, 4).map((a) => <span key={a} className="tag">{amenityLabel(a)}</span>)}
          {hotel.coupleFriendly && <span className="tag">Couple Friendly</span>}
          {hotel.freeCancellation && <span className="tag">Free Cancellation</span>}
          {hotel.payAtHotel && <span className="tag">Pay at Hotel</span>}
        </div>
      </div>
      <div className="price-col">
        {price?.originalPrice > price?.sellingPrice && <div className="strike">{inr(price.originalPrice)}</div>}
        <div className="price">{inr(price?.sellingPrice || price?.total || 0)}</div>
        {price?.discountPercent > 0 && <div className="discount">{price.discountPercent}% off</div>}
        <div className="muted">+ taxes {inr(price?.taxes || 0)}</div>
        <Link className="book-btn" style={{ display: 'inline-block', marginTop: 10 }} to={`/hotels/${id}${qs}`}>
          View details
        </Link>
      </div>
    </article>
  );
}
