const COLLECTIONS = [
  { id: 'spot_on', name: 'SPOT ON', tagline: 'Reliable budget stays' },
  { id: 'flagship', name: 'Flagship', tagline: 'Comfortable essentials' },
  { id: 'capital_o', name: 'Capital O', tagline: 'Premium hotels' },
  { id: 'townhouse', name: 'Townhouse', tagline: 'Smart, design-led stays' },
  { id: 'collection_o', name: 'Collection O', tagline: 'Handpicked properties' },
  { id: 'home', name: 'OYO Home', tagline: 'Homes and apartments' },
  { id: 'premier', name: 'OYO Premier', tagline: 'Upscale hotels' },
  { id: 'silverkey', name: 'SilverKey', tagline: 'Serviced residences' },
];

const AMENITIES = [
  'wifi',
  'ac',
  'tv',
  'parking',
  'breakfast',
  'restaurant',
  'room_service',
  'gym',
  'pool',
  'spa',
  'power_backup',
  'elevator',
  'cctv',
  'housekeeping',
  'card_payment',
  'wheelchair',
  'kitchen',
];

const PROPERTY_TYPES = ['hotel', 'home', 'apartment', 'resort', 'guesthouse'];

function gstPercent(roomTariff) {
  if (roomTariff < 1000) return 0;
  if (roomTariff <= 7500) return 12;
  return 18;
}

module.exports = { COLLECTIONS, AMENITIES, PROPERTY_TYPES, gstPercent };
