import { Navigate, Route, Routes } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import Home from './pages/Home';
import Search from './pages/Search';
import Hotel from './pages/Hotel';
import Checkout from './pages/Checkout';
import Bookings from './pages/Bookings';
import Wishlist from './pages/Wishlist';
import Partner from './pages/Partner';

export default function App() {
  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/hotels/:id" element={<Hotel />} />
        <Route path="/checkout/:hotelId" element={<Checkout />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/partner" element={<Partner />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Footer />
    </>
  );
}
