import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export default function Partner() {
  const { user, setAuthOpen, registerPartner } = useAuth();
  const [form, setForm] = useState({
    name: '',
    city: '',
    locality: '',
    address: '',
    collection: 'flagship',
    starRating: 3,
  });
  const [partnerForm, setPartnerForm] = useState({ name: '', email: '', password: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const canList = user && (user.role === 'partner' || user.role === 'admin');

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function createPartner(e) {
    e.preventDefault();
    setError('');
    try {
      await registerPartner(partnerForm);
    } catch (err) {
      setError(err.message);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      if (!user) {
        setAuthOpen(true);
        return;
      }
      const res = await api.listProperty(form);
      setMsg(res.message || 'Property listed');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container">
      <div className="panel">
        <h2>List your property</h2>
        <p className="muted">Start earning in 30 minutes. Join the OYO network.</p>

        {!canList && (
          <>
            <p>Use a partner account to list hotels. Seeded login: <b>partner@hotelbooking.dev</b> / <b>partner123</b></p>
            <p>
              <button className="primary" type="button" onClick={() => setAuthOpen(true)}>Login</button>
            </p>
            <h3>Or create a partner account</h3>
            <form onSubmit={createPartner} className="stack">
              <label>Name</label>
              <input name="name" value={partnerForm.name} onChange={(e) => setPartnerForm({ ...partnerForm, name: e.target.value })} required />
              <label>Email</label>
              <input name="email" type="email" value={partnerForm.email} onChange={(e) => setPartnerForm({ ...partnerForm, email: e.target.value })} required />
              <label>Password</label>
              <input name="password" type="password" value={partnerForm.password} onChange={(e) => setPartnerForm({ ...partnerForm, password: e.target.value })} required minLength={6} />
              {error && <p className="error">{error}</p>}
              <button className="primary" type="submit">Create partner account</button>
            </form>
          </>
        )}

        {canList && (
          <form onSubmit={submit} className="stack">
            <label>Property name</label>
            <input name="name" value={form.name} onChange={update} required />
            <div className="form-grid">
              <div>
                <label>City</label>
                <input name="city" value={form.city} onChange={update} required />
              </div>
              <div>
                <label>Locality</label>
                <input name="locality" value={form.locality} onChange={update} />
              </div>
            </div>
            <label>Address</label>
            <input name="address" value={form.address} onChange={update} required />
            <label>Collection</label>
            <select name="collection" value={form.collection} onChange={update}>
              <option value="flagship">Flagship</option>
              <option value="spot_on">SPOT ON</option>
              <option value="capital_o">Capital O</option>
              <option value="townhouse">Townhouse</option>
              <option value="home">OYO Home</option>
              <option value="silverkey">SilverKey</option>
            </select>
            {error && <p className="error">{error}</p>}
            {msg && <p className="discount">{msg}</p>}
            <button className="primary" type="submit">Submit property</button>
          </form>
        )}
      </div>
    </div>
  );
}
