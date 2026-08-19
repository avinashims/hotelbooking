import { useEffect, useState } from 'react';
import { api } from '../api';
import HotelCard from '../components/HotelCard';
import { useAuth } from '../context/AuthContext';

export default function Wishlist() {
  const { user, setAuthOpen } = useAuth();
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    api.wishlist().then((res) => setItems(res.data || []));
  }, [user, setAuthOpen]);

  return (
    <div className="container section">
      <h2>Wishlist</h2>
      {items.map((hotel) => <HotelCard key={hotel.id} hotel={hotel} />)}
      {!items.length && <p className="muted">Save hotels while you search.</p>}
    </div>
  );
}
