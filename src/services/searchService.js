const { Op, literal } = require('sequelize');
const Hotel = require('../models/Hotel');
const Room = require('../models/Room');
const City = require('../models/City');
const { getBookedCount } = require('./availabilityService');
const { quoteStay } = require('./pricingService');
const { nightsBetween } = require('../utils/dates');

function like(value) {
  return `%${String(value).replace(/[%_]/g, '\\$&')}%`;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (Number(d) * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function suggest(q = '') {
  const query = q.trim();
  if (query.length < 2) return { cities: [], localities: [], hotels: [] };
  const pattern = like(query);

  const [cities, hotels] = await Promise.all([
    City.findAll({
      where: {
        [Op.or]: [
          { name: { [Op.iLike]: pattern } },
          literal(`EXISTS (
            SELECT 1 FROM jsonb_array_elements(COALESCE(localities, '[]'::jsonb)) e
            WHERE e->>'name' ILIKE ${City.sequelize.escape(pattern)}
          )`),
        ],
      },
      limit: 8,
    }),
    Hotel.findAll({
      where: {
        isActive: true,
        [Op.or]: [
          { name: { [Op.iLike]: pattern } },
          { city: { [Op.iLike]: pattern } },
          { locality: { [Op.iLike]: pattern } },
        ],
      },
      attributes: ['id', 'name', 'city', 'locality', 'collection', 'starRating', 'ratingAvg'],
      limit: 8,
    }),
  ]);

  const rx = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const localities = [];
  for (const city of cities) {
    for (const loc of city.localities || []) {
      if (rx.test(loc.name) || rx.test(city.name)) {
        localities.push({ city: city.name, locality: loc.name });
      }
    }
  }

  return {
    cities: cities.map((c) => ({ name: c.name, slug: c.slug, state: c.state })),
    localities: localities.slice(0, 8),
    hotels,
  };
}

async function cheapestAvailableRoom(hotel, { checkIn, checkOut, guests, roomsBooked, stayType, hours, user }) {
  const rooms = await Room.findAll({ where: { hotelId: hotel.id, isActive: true } });
  let best = null;

  for (const room of rooms) {
    if (stayType === 'hourly' && !room.hourlyAvailable) continue;
    if (guests > room.maxGuests * (roomsBooked || 1)) continue;

    let remaining = room.quantity;
    if (checkIn && checkOut) {
      const booked = await getBookedCount(room.id, checkIn, checkOut);
      remaining = Math.max(room.quantity - booked, 0);
    }
    if (remaining < (roomsBooked || 1)) continue;

    const nights = checkIn && checkOut && stayType !== 'hourly' ? nightsBetween(checkIn, checkOut) : 1;
    const quote = quoteStay({
      room,
      hotel,
      user,
      nights: Number.isFinite(nights) && nights > 0 ? nights : 1,
      hours,
      stayType,
      guests,
      roomsBooked,
    });
    if (!best || quote.total < best.quote.total) {
      best = { room, remaining, quote };
    }
  }

  return best;
}

async function searchHotels(params, user) {
  const {
    city,
    locality,
    q,
    checkIn,
    checkOut,
    guests = 1,
    rooms: roomsBooked = 1,
    lat,
    lng,
    radiusKm = 8,
    minPrice,
    maxPrice,
    stars,
    amenities,
    collection,
    propertyType,
    coupleFriendly,
    payAtHotel,
    freeCancellation,
    minRating,
    stayType = 'overnight',
    hours,
    sort = 'popularity',
    page = 1,
    limit = 10,
  } = params;

  const pageNum = Math.max(Number(page) || 1, 1);
  const limitNum = Math.min(Math.max(Number(limit) || 10, 1), 50);
  const whereClause = { isActive: true };

  if (city) whereClause.city = { [Op.iLike]: city };
  if (locality) whereClause.locality = { [Op.iLike]: like(locality) };
  if (collection) whereClause.collection = collection;
  if (propertyType) whereClause.propertyType = propertyType;
  if (coupleFriendly === 'true' || coupleFriendly === true) whereClause.coupleFriendly = true;
  if (payAtHotel === 'true' || payAtHotel === true) whereClause.payAtHotel = true;
  if (freeCancellation === 'true' || freeCancellation === true) whereClause.freeCancellation = true;
  if (minRating) whereClause.ratingAvg = { [Op.gte]: Number(minRating) };
  if (stars) {
    const starList = String(stars).split(',').map(Number).filter(Boolean);
    if (starList.length) whereClause.starRating = { [Op.in]: starList };
  }
  if (amenities) {
    const list = String(amenities).split(',').map((a) => a.trim()).filter(Boolean);
    if (list.length) whereClause.amenities = { [Op.contains]: list };
  }
  if (q) {
    const pattern = like(q);
    whereClause[Op.or] = [
      { name: { [Op.iLike]: pattern } },
      { city: { [Op.iLike]: pattern } },
      { locality: { [Op.iLike]: pattern } },
      { description: { [Op.iLike]: pattern } },
    ];
  }

  const hotels = await Hotel.findAll({ where: whereClause });

  const wishlist = user?.wishlist || [];
  const cards = [];

  for (const hotel of hotels) {
    if (lat && lng) {
      const dist = haversineKm(Number(lat), Number(lng), hotel.lat, hotel.lng);
      if (dist > Number(radiusKm)) continue;
    }
    const available = await cheapestAvailableRoom(hotel, {
      checkIn,
      checkOut,
      guests: Number(guests) || 1,
      roomsBooked: Number(roomsBooked) || 1,
      stayType,
      hours: Number(hours) || 0,
      user,
    });
    if ((checkIn && checkOut) || stayType === 'hourly') {
      if (!available) continue;
    }

    const quote = available?.quote;
    const selling = quote?.roomFare || 0;
    if (minPrice && selling && selling < Number(minPrice)) continue;
    if (maxPrice && selling && selling > Number(maxPrice)) continue;

    cards.push({
      id: hotel.id,
      _id: hotel.id,
      name: hotel.name,
      collection: hotel.collection,
      propertyType: hotel.propertyType,
      city: hotel.city,
      locality: hotel.locality,
      address: hotel.address,
      starRating: hotel.starRating,
      ratingAvg: hotel.ratingAvg,
      reviewCount: hotel.reviewCount,
      images: hotel.images || [],
      amenities: (hotel.amenities || []).slice(0, 6),
      coupleFriendly: hotel.coupleFriendly,
      payAtHotel: hotel.payAtHotel,
      freeCancellation: hotel.freeCancellation,
      location: hotel.location,
      wishlisted: wishlist.some((id) => String(id) === String(hotel.id)),
      availableRooms: available?.remaining ?? null,
      pricing: quote
        ? {
            originalPrice: quote.originalFare,
            sellingPrice: quote.roomFare,
            discountPercent: quote.discountPercent,
            taxes: quote.taxes,
            total: quote.total,
            wizardDiscount: quote.wizardDiscount,
          }
        : null,
    });
  }

  cards.sort((a, b) => {
    if (sort === 'price_asc') return (a.pricing?.sellingPrice || 0) - (b.pricing?.sellingPrice || 0);
    if (sort === 'price_desc') return (b.pricing?.sellingPrice || 0) - (a.pricing?.sellingPrice || 0);
    if (sort === 'rating') return (b.ratingAvg || 0) - (a.ratingAvg || 0);
    return (b.reviewCount || 0) + (b.starRating || 0) * 10 - ((a.reviewCount || 0) + (a.starRating || 0) * 10);
  });

  const total = cards.length;
  const items = cards.slice((pageNum - 1) * limitNum, pageNum * limitNum);
  return { items, total, page: pageNum, pages: Math.ceil(total / limitNum) || 1 };
}

module.exports = { suggest, searchHotels, cheapestAvailableRoom };
