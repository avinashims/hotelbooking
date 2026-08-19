import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { inr, today, tomorrow } from '../dates';
import { useAuth } from '../context/AuthContext';

function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = reject;
    document.body.appendChild(s);
  });
}

export default function Checkout() {
  const { hotelId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, setAuthOpen } = useAuth();
  const roomId = params.get('roomId');
  const checkIn = params.get('checkIn') || today();
  const checkOut = params.get('checkOut') || tomorrow();
  const guests = Number(params.get('guests') || 1);
  const roomsBooked = Number(params.get('rooms') || 1);

  const [hotel, setHotel] = useState(null);
  const [room, setRoom] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('prepaid');
  const [couponCode, setCouponCode] = useState('');
  const [couponMsg, setCouponMsg] = useState('');
  const [guest, setGuest] = useState({ name: user?.name || '', phone: user?.phone || '', email: user?.email || '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) setAuthOpen(true);
  }, [user, setAuthOpen]);

  useEffect(() => {
    api.hotel(hotelId, { checkIn, checkOut, guests, rooms: roomsBooked }).then((res) => {
      setHotel(res.data);
      setRoom((res.data.rooms || []).find((r) => String(r.id) === String(roomId)) || res.data.rooms?.[0]);
    });
  }, [hotelId, roomId]);

  async function applyCoupon() {
    try {
      const res = await api.validateCoupon({
        code: couponCode,
        hotelId,
        amount: room?.pricing?.sellingPrice || room?.pricePerNight,
      });
      setCouponMsg(`Saved ${inr(res.data.couponDiscount)}`);
    } catch (err) {
      setCouponMsg(err.message);
    }
  }

  async function pay() {
    setError('');
    setBusy(true);
    try {
      const res = await api.createBooking({
        roomId: room.id,
        checkIn,
        checkOut,
        guests,
        roomsBooked,
        paymentMethod,
        couponCode: couponCode || undefined,
        guestsInfo: [guest],
      });
      if (paymentMethod === 'pay_at_hotel' || !res.checkout) {
        navigate('/bookings');
        return;
      }
      await loadRazorpay();
      const checkout = res.checkout;
      const rzp = new window.Razorpay({
        key: checkout.keyId,
        amount: checkout.amount,
        currency: checkout.currency,
        name: checkout.name,
        description: checkout.description,
        order_id: checkout.orderId,
        prefill: checkout.prefill,
        handler: async (response) => {
          await api.verifyPayment({
            bookingId: res.data.id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          navigate('/bookings');
        },
      });
      rzp.open();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!hotel || !room) return <div className="container section">Loading checkout…</div>;

  return (
    <div className="container">
      <div className="checkout">
        <h2>Review booking</h2>
        <p><b>{hotel.name}</b> · {room.name}</p>
        <p className="muted">{checkIn} → {checkOut} · {guests} guests · {roomsBooked} room</p>
        <div className="price">{inr(room.pricing?.total || room.pricePerNight)}</div>
        <div className="muted">Room {inr(room.pricing?.sellingPrice)} + taxes {inr(room.pricing?.taxes)}</div>

        <div className="form-grid">
          <div>
            <label>Guest name</label>
            <input value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} />
          </div>
          <div>
            <label>Phone</label>
            <input value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} />
          </div>
        </div>
        <label>Email</label>
        <input value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} />

        <label>Coupon</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="OYO20" />
          <button className="primary ghost" type="button" onClick={applyCoupon}>Apply</button>
        </div>
        {couponMsg && <p className="discount">{couponMsg}</p>}

        <p><b>Payment</b></p>
        <label>
          <input type="radio" checked={paymentMethod === 'prepaid'} onChange={() => setPaymentMethod('prepaid')} />
          Pay now
        </label>
        {hotel.payAtHotel && (
          <label>
            <input type="radio" checked={paymentMethod === 'pay_at_hotel'} onChange={() => setPaymentMethod('pay_at_hotel')} />
            Pay at hotel
          </label>
        )}
        {error && <p className="error">{error}</p>}
        <p>
          <button className="book-btn" disabled={busy || !user} onClick={pay}>
            {busy ? 'Please wait…' : paymentMethod === 'pay_at_hotel' ? 'Confirm booking' : 'Pay now'}
          </button>
        </p>
      </div>
    </div>
  );
}
