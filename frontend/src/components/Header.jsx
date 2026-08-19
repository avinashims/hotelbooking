import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthModal from './AuthModal';

export default function Header() {
  const { user, logout, authOpen, setAuthOpen } = useAuth();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [mobile, setMobile] = useState(false);

  const links = (
    <>
      <Link to="/?wizard=1" onClick={() => setMobile(false)}>Become a Member</Link>
      <a href="tel:01246201611">OYO for Business</a>
      <Link to="/partner" onClick={() => setMobile(false)}>List your property</Link>
      {user ? (
        <div>
          <button className="link-btn" onClick={() => setMenu((v) => !v)}>
            {user.name.split(' ')[0]} ▾
          </button>
          {menu && (
            <div className="suggest" style={{ right: 24, left: 'auto', width: 200 }}>
              <button onClick={() => { setMenu(false); setMobile(false); navigate('/bookings'); }}>My bookings</button>
              <button onClick={() => { setMenu(false); setMobile(false); navigate('/wishlist'); }}>Wishlist</button>
              <button onClick={() => { setMenu(false); setMobile(false); logout(); }}>Logout</button>
            </div>
          )}
        </div>
      ) : (
        <button className="login-btn" onClick={() => { setMobile(false); setAuthOpen(true); }}>Login / Signup</button>
      )}
    </>
  );

  return (
    <header className="header">
      <div className="container header-inner">
        <Link to="/" className="logo">OYO</Link>
        <nav className="nav">{links}</nav>
        <button className="menu-toggle" type="button" onClick={() => setMobile((v) => !v)} aria-label="Menu">☰</button>
      </div>
      {mobile && <div className="mobile-nav container">{links}</div>}
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
    </header>
  );
}
