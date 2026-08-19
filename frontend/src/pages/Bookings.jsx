import { useEffect, useState } from 'react';
import { api } from '../api';
import { inr } from '../dates';
import { useAuth } from '../context/AuthContext';

export default function Bookings() {
  const { user, setAuthOpen } = useAuth();
  const [tab, setTab] = useState('upcoming');
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    api.myBookings(tab).then((res) => setItems(res.data || []));
  }, [tab, user, setAuthOpen]);

  async function cancel(id) {
    await api.cancelBooking(id);
    const res = await api.myBookings(tab);
    setItems(res.data || []);
  }

  return (
    <div className="container section">
      <h2>My bookings</h2>
      <div className="tabs" style={{ maxWidth: 420 }}>
        {['upcoming', 'completed', 'cancelled'].map((t) => (
          <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>
      {items.map((b) => (
        <div className="booking-row" key={b.id}>
          <div>
            <b>{b.hotel?.name}</b>
            <div className="muted">{b.room?.name} · {b.confirmationCode}</div>
            <div className="muted">{new Date(b.checkIn).toDateString()} → {new Date(b.checkOut).toDateString()}</div>
            <div className="tag" style={{ marginTop: 8 }}>{b.status} · {b.paymentMethod?.replaceAll('_', ' ')}</div>
          </div>
          <div>
            <div className="price">{inr(b.totalPrice)}</div>
            {['pending', 'confirmed'].includes(b.status) && (
              <button className="primary ghost" onClick={() => cancel(b.id)}>Cancel</button>
            )}
          </div>
        </div>
      ))}
      {!items.length && <p className="muted">No bookings in this tab.</p>}
    </div>
  );
}
