import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import SearchBar from '../components/SearchBar';
import { hotelImg } from '../dates';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const [data, setData] = useState(null);
  const [params] = useSearchParams();
  const { user, setUser, setAuthOpen } = useAuth();

  useEffect(() => {
    api.home().then((res) => setData(res.data)).catch(() => setData({}));
  }, []);

  useEffect(() => {
    if (params.get('wizard') && user && !user.wizardMember && !user.wizardActive) {
      api.wizard().then((res) => setUser(res.data)).catch(() => {});
    }
  }, [params, user, setUser]);

  const cities = data?.cities || [];
  const collections = data?.collections || [];
  const offers = data?.offers || [];
  const featured = data?.featured || [];

  return (
    <>
      <section className="hero">
        <div className="container">
          <h1>Over 174,000+ hotels and homes across 35+ countries</h1>
          <p>Save more with Wizard membership, pay at hotel, and free cancellation.</p>
          <SearchBar />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2>Popular cities</h2>
          <div className="grid-6">
            {cities.map((c) => (
              <Link key={c.slug} className="city-card" to={`/search?city=${encodeURIComponent(c.name)}`}>
                <img src={c.image || `https://picsum.photos/seed/${c.slug}/400/240`} alt={c.name} />
                <span>{c.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2>OYO collections</h2>
          <div className="grid-4">
            {collections.map((c) => (
              <Link key={c.id} className={`collection-card ${c.id}`} to={`/search?collection=${c.id}`}>
                <b>{c.name}</b>
                <small>{c.tagline}</small>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2>Offers for you</h2>
          <div className="grid-4">
            {offers.map((o) => (
              <div key={o.id || o.title} className="offer-card">
                <h3>{o.title}</h3>
                <p className="muted">{o.subtitle}</p>
                {o.code && <div className="discount">Use {o.code}</div>}
              </div>
            ))}
            <div className="offer-card">
              <h3>Wizard membership</h3>
              <p className="muted">Additional 10% off on stays + wallet cashback</p>
              <button className="primary" onClick={() => (user ? api.wizard().then((r) => setUser(r.data)) : setAuthOpen(true))}>
                Become a Member
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2>Featured stays</h2>
          <div className="grid-4">
            {featured.map((h) => (
              <Link key={h.id} to={`/hotels/${h.id}`} className="hotel-mini">
                <img src={hotelImg(h)} alt={h.name} />
                <div>
                  {h.name}
                  <div className="muted">{h.city}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
