export function today() {
  return new Date().toISOString().slice(0, 10);
}

export function tomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function inr(n) {
  return `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
}

export function hotelImg(hotel) {
  return hotel?.images?.[0] || `https://picsum.photos/seed/${hotel?.id || hotel?.name || 'oyo'}/800/500`;
}

export function amenityLabel(key) {
  return String(key || '').replaceAll('_', ' ');
}
