import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { amenityLabel, hotelImg, inr, today, tomorrow } from '../dates';
import { useAuth } from '../context/AuthContext';

export default function Hotel() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, setAuthOpen } = useAuth();
  const [hotel, setHotel] = useState(null);
  const [saved, setSaved] = useState(false);
  const search = {
    checkIn: params.get('checkIn') || today(),
    checkOut: params.get('checkOut') || tomorrow(),
    guests: params.get('guests') || 1,
    rooms: params.get('rooms') || 1,
  };

  useEffect(() => {
    api.hotel(id, search).then((res) => {
      setHotel(res.data);
      setSaved(Boolean(res.data.wishlisted));
    });
  }, [id, params]);

  async function wish() {
    if (!user) return setAuthOpen(true);
    const res = await api.toggleWishlist(id);
    setSaved(res.wishlisted);
  }

  if (!hotel) return <div className="container section">Loading hotel…</div>;

  return (
    <div className="container">
      <div className="hotel-hero">
        <img src={hotelImg(hotel)} alt={hotel.name} />
        <div>
          <img src={hotel.images?.[1] || hotelImg(hotel)} alt="" style={{ height: 136, marginBottom: 8 }} />
          <img src={hotel.images?.[2] || hotelImg({ id: `${hotel.id}-2` })} alt="" style={{ height: 136 }} />
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
        <div>
          <div className="muted">{(hotel.collection || '').replaceAll('_', ' ').toUpperCase()}</div>
          <h1>{hotel.name}</h1>
          <p className="muted">{hotel.address}, {hotel.locality}, {hotel.city}</p>
          <p><span className="rating">{hotel.ratingAvg}</span> · {hotel.reviewCount} ratings · {hotel.starRating} star</p>
          <div className="tags">
            {(hotel.amenities || []).map((a) => <span className="tag" key={a}>{amenityLabel(a)}</span>)}
            {hotel.coupleFriendly && <span className="tag">Couple Friendly</span>}
            {hotel.freeCancellation && <span className="tag">Free Cancellation</span>}
            {hotel.payAtHotel && <span className="tag">Pay at Hotel</span>}
          </div>
        </div>
        <button className="primary ghost" onClick={wish}>{saved ? 'Wishlisted' : 'Save'}</button>
      </div>

      <h2>Choose your room</h2>
      <div className="rooms">
        {(hotel.rooms || []).map((room) => (
          <div className="room-card" key={room.id}>
            <div>
              <h3>{room.name}</h3>
              <p className="muted">{room.type} · max {room.maxGuests} guests · {room.mealPlan?.toUpperCase()}</p>
              {room.availability && <p className="muted">{room.availability.remaining} rooms left</p>}
              <div className="price">{inr(room.pricing?.sellingPrice || room.pricePerNight)}</div>
              <div className="muted">Total {inr(room.pricing?.total)} incl. taxes</div>
            </div>
            <button
              className="book-btn"
              onClick={() => {
                if (!user) return setAuthOpen(true);
                const qs = new URLSearchParams({ ...search, roomId: room.id });
                navigate(`/checkout/${hotel.id}?${qs}`);
              }}
            >
              Book now
            </button>
          </div>
        ))}
      </div>

      <div className="panel">
        <h3>Hotel policies</h3>
        <p>Check-in {hotel.checkInTime} · Check-out {hotel.checkOutTime}</p>
        <p>{hotel.policies?.guest}</p>
        <p>{hotel.policies?.child}</p>
        {hotel.idProofRequired && <p>Government ID required at check-in.</p>}
      </div>

      {hotel.similar?.length > 0 && (
        <>
          <h2>Similar stays</h2>
          <div className="grid-4">
            {hotel.similar.map((h) => (
              <Link key={h.id} to={`/hotels/${h.id}`} className="hotel-mini">
                <img src={hotelImg(h)} alt={h.name} />
                <div>{h.name}<div className="muted">{h.city}</div></div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
