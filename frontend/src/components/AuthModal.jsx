import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function AuthModal({ onClose }) {
  const { login, register } = useAuth();
  const [tab, setTab] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      if (tab === 'login') await login({ email: form.email, password: form.password });
      else await register(form);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Login / Signup</h2>
        <div className="tabs">
          <button className={tab === 'login' ? 'active' : ''} onClick={() => setTab('login')}>Login</button>
          <button className={tab === 'signup' ? 'active' : ''} onClick={() => setTab('signup')}>Signup</button>
        </div>
        <form onSubmit={submit} className="stack">
          {tab === 'signup' && (
            <>
              <label>Name</label>
              <input name="name" value={form.name} onChange={update} required />
              <label>Phone</label>
              <input name="phone" value={form.phone} onChange={update} />
            </>
          )}
          <label>Email</label>
          <input name="email" type="email" value={form.email} onChange={update} required />
          <label>Password</label>
          <input name="password" type="password" value={form.password} onChange={update} required minLength={6} />
          {error && <p className="error">{error}</p>}
          <button className="primary" type="submit">{tab === 'login' ? 'Login' : 'Create account'}</button>
        </form>
      </div>
    </div>
  );
}
