import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { tomorrow, today } from '../dates';

export default function SearchBar({ initial = {} }) {
  const navigate = useNavigate();
  const [q, setQ] = useState(initial.city || '');
  const [checkIn, setCheckIn] = useState(initial.checkIn || today());
  const [checkOut, setCheckOut] = useState(initial.checkOut || tomorrow());
  const [guests, setGuests] = useState(initial.guests || 1);
  const [rooms, setRooms] = useState(initial.rooms || 1);
  const [hints, setHints] = useState(null);

  useEffect(() => {
    if (!q || q.length < 2) {
      setHints(null);
      return;
    }
    const t = setTimeout(() => {
      api.suggest(q).then((res) => setHints(res.data)).catch(() => setHints(null));
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  function go(city = q) {
    const params = new URLSearchParams({
      city,
      checkIn,
      checkOut,
      guests,
      rooms,
    });
    navigate(`/search?${params}`);
  }

  return (
    <div style={{ position: 'relative' }}>
      <div className="search-box">
        <div className="search-field">
          <label>Location</label>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by city, hotel, or locality" />
        </div>
        <div className="search-field">
          <label>Check in</label>
          <input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
        </div>
        <div className="search-field">
          <label>Check out</label>
          <input type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
        </div>
        <div className="search-field">
          <label>Rooms & guests</label>
          <select value={`${rooms}-${guests}`} onChange={(e) => {
            const [r, g] = e.target.value.split('-');
            setRooms(r);
            setGuests(g);
          }}>
            <option value="1-1">1 Room, 1 Guest</option>
            <option value="1-2">1 Room, 2 Guests</option>
            <option value="2-2">2 Rooms, 2 Guests</option>
            <option value="2-4">2 Rooms, 4 Guests</option>
          </select>
        </div>
        <button className="search-btn" onClick={() => go()}>Search</button>
      </div>
      {hints && (
        <div className="suggest">
          {(hints.cities || []).map((c) => (
            <button key={c.slug} onClick={() => { setQ(c.name); setHints(null); go(c.name); }}>
              {c.name} <small>City</small>
            </button>
          ))}
          {(hints.localities || []).map((l) => (
            <button key={`${l.city}-${l.locality}`} onClick={() => { setQ(l.city); setHints(null); go(l.city); }}>
              {l.locality} <small>{l.city}</small>
            </button>
          ))}
          {(hints.hotels || []).map((h) => (
            <button key={h.id || h._id} onClick={() => navigate(`/hotels/${h.id || h._id}`)}>
              {h.name} <small>{h.city}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
