const TOKEN_KEY = 'oyo_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (auth || token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || 'Request failed');
    error.details = data.details;
    throw error;
  }
  return data;
}

export const api = {
  home: () => request('/home'),
  cities: () => request('/cities'),
  collections: () => request('/collections'),
  suggest: (q) => request(`/search/suggest?q=${encodeURIComponent(q)}`),
  search: (params) => request(`/search?${new URLSearchParams(params)}`),
  hotel: (id, params = {}) => request(`/hotels/${id}?${new URLSearchParams(params)}`),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  register: (body) => request('/auth/register', { method: 'POST', body }),
  registerPartner: (body) => request('/auth/register-partner', { method: 'POST', body }),
  me: () => request('/auth/me', { auth: true }),
  wizard: () => request('/auth/wizard', { method: 'POST', auth: true }),
  wishlist: () => request('/wishlist', { auth: true }),
  toggleWishlist: (hotelId) => request(`/wishlist/${hotelId}`, { method: 'POST', auth: true }),
  validateCoupon: (body) => request('/coupons/validate', { method: 'POST', body, auth: true }),
  createBooking: (body) => request('/bookings', { method: 'POST', body, auth: true }),
  myBookings: (tab) => request(`/bookings${tab ? `?tab=${tab}` : ''}`, { auth: true }),
  cancelBooking: (id) => request(`/bookings/${id}/cancel`, { method: 'POST', auth: true }),
  invoice: (id) => request(`/bookings/${id}/invoice`, { auth: true }),
  verifyPayment: (body) => request('/payments/verify', { method: 'POST', body, auth: true }),
  listProperty: (body) => request('/partner/hotels', { method: 'POST', body, auth: true }),
};
