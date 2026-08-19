import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import SearchBar from '../components/SearchBar';
import HotelCard from '../components/HotelCard';

const AMENITIES = ['wifi', 'ac', 'breakfast', 'parking', 'gym', 'pool'];

export default function Search() {
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const search = useMemo(() => Object.fromEntries(params.entries()), [params]);

  useEffect(() => {
    setLoading(true);
    api.search(search)
      .then((res) => setResult(res))
      .catch(() => setResult({ items: [], total: 0 }))
      .finally(() => setLoading(false));
  }, [params]);

  function patch(next) {
    const merged = { ...search, ...next };
    Object.keys(merged).forEach((k) => {
      if (!merged[k] || merged[k] === 'false') delete merged[k];
    });
    setParams(merged);
  }

  return (
    <div className="container">
      <div style={{ margin: '18px 0' }}><SearchBar initial={search} /></div>
      <div className="layout">
        <aside className="filters">
          <h3>Filters</h3>
          <label>Sort</label>
          <select value={search.sort || 'popularity'} onChange={(e) => patch({ sort: e.target.value })}>
            <option value="popularity">Popularity</option>
            <option value="price_asc">Price low to high</option>
            <option value="price_desc">Price high to low</option>
            <option value="rating">Guest rating</option>
          </select>
          <label><input type="checkbox" checked={search.coupleFriendly === 'true'} onChange={(e) => patch({ coupleFriendly: e.target.checked })} /> Couple Friendly</label>
          <label><input type="checkbox" checked={search.payAtHotel === 'true'} onChange={(e) => patch({ payAtHotel: e.target.checked })} /> Pay at Hotel</label>
          <label><input type="checkbox" checked={search.freeCancellation === 'true'} onChange={(e) => patch({ freeCancellation: e.target.checked })} /> Free Cancellation</label>
          <p><b>Amenities</b></p>
          {AMENITIES.map((a) => (
            <label key={a}>
              <input
                type="checkbox"
                checked={(search.amenities || '').split(',').includes(a)}
                onChange={(e) => {
                  const set = new Set((search.amenities || '').split(',').filter(Boolean));
                  e.target.checked ? set.add(a) : set.delete(a);
                  patch({ amenities: [...set].join(',') });
                }}
              />
              {a.replaceAll('_', ' ')}
            </label>
          ))}
        </aside>
        <div>
          <h2>{search.city || 'All cities'} · {result.total || 0} properties</h2>
          {loading && <p className="muted">Finding the best stays…</p>}
          {(result.items || []).map((hotel) => (
            <HotelCard key={hotel.id} hotel={hotel} search={search} />
          ))}
          {!loading && !result.items?.length && <p>No hotels found. Try another city or filter.</p>}
        </div>
      </div>
    </div>
  );
}
