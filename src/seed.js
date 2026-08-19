require('dotenv').config();
const { connectDb, sequelize } = require('./config/db');
const User = require('./models/User');
const Hotel = require('./models/Hotel');
const Room = require('./models/Room');
const City = require('./models/City');
const Coupon = require('./models/Coupon');
const Offer = require('./models/Offer');
const Booking = require('./models/Booking');
const Review = require('./models/Review');

async function seed() {
  await connectDb();
  await sequelize.truncate({ cascade: true });

  const admin = await User.create({
    name: 'Admin',
    email: 'admin@hotelbooking.dev',
    password: 'admin123',
    role: 'admin',
    phone: '9990000001',
  });

  const guest = await User.create({
    name: 'Guest User',
    email: 'guest@hotelbooking.dev',
    password: 'guest123',
    role: 'guest',
    phone: '9990000002',
    wizardMember: true,
    wizardExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    walletBalance: 250,
  });

  const partner = await User.create({
    name: 'Hotel Partner',
    email: 'partner@hotelbooking.dev',
    password: 'partner123',
    role: 'partner',
    phone: '9990000003',
  });

  await City.bulkCreate([
    {
      name: 'Mumbai',
      slug: 'mumbai',
      state: 'Maharashtra',
      popular: true,
      localities: [
        { name: 'Andheri', location: { type: 'Point', coordinates: [72.8697, 19.1197] } },
        { name: 'Bandra', location: { type: 'Point', coordinates: [72.8296, 19.0596] } },
        { name: 'Marine Drive', location: { type: 'Point', coordinates: [72.8236, 18.9432] } },
      ],
    },
    {
      name: 'Delhi',
      slug: 'delhi',
      state: 'Delhi',
      popular: true,
      localities: [
        { name: 'Connaught Place', location: { type: 'Point', coordinates: [77.2167, 28.6315] } },
        { name: 'Karol Bagh', location: { type: 'Point', coordinates: [77.1907, 28.6517] } },
      ],
    },
    {
      name: 'Bangalore',
      slug: 'bangalore',
      state: 'Karnataka',
      popular: true,
      localities: [
        { name: 'Koramangala', location: { type: 'Point', coordinates: [77.6245, 12.9352] } },
        { name: 'Indiranagar', location: { type: 'Point', coordinates: [77.6408, 12.9784] } },
      ],
    },
    {
      name: 'Goa',
      slug: 'goa',
      state: 'Goa',
      popular: true,
      localities: [{ name: 'Calangute', location: { type: 'Point', coordinates: [73.7553, 15.5439] } }],
    },
    {
      name: 'Pune',
      slug: 'pune',
      state: 'Maharashtra',
      popular: true,
      localities: [{ name: 'Hinjewadi', location: { type: 'Point', coordinates: [73.7389, 18.5912] } }],
    },
  ]);

  const hotels = await Hotel.bulkCreate([
    {
      name: 'Capital O Marine View',
      description: 'Premium rooms near Marine Drive with breakfast and city views.',
      city: 'Mumbai',
      locality: 'Marine Drive',
      state: 'Maharashtra',
      address: '12 Marine Drive',
      lng: 72.8236,
      lat: 18.9432,
      starRating: 4,
      collection: 'capital_o',
      amenities: ['wifi', 'ac', 'tv', 'breakfast', 'elevator', 'cctv'],
      images: ['https://picsum.photos/seed/capitalo/800/500'],
      coupleFriendly: true,
      payAtHotel: true,
      freeCancellation: true,
      nearby: [{ name: 'Gateway of India', distanceKm: 3.2 }],
      popularityScore: 98,
      ratingAvg: 4.4,
      reviewCount: 128,
      ownerId: partner.id,
    },
    {
      name: 'Townhouse Andheri East',
      description: 'Design-led stay close to the metro and airport road.',
      city: 'Mumbai',
      locality: 'Andheri',
      state: 'Maharashtra',
      address: '88 Andheri Kurla Road',
      lng: 72.8697,
      lat: 19.1197,
      starRating: 3,
      collection: 'townhouse',
      amenities: ['wifi', 'ac', 'tv', 'parking', 'power_backup'],
      images: ['https://picsum.photos/seed/townhouse/800/500'],
      coupleFriendly: true,
      payAtHotel: true,
      freeCancellation: true,
      popularityScore: 90,
      ratingAvg: 4.1,
      reviewCount: 76,
      ownerId: partner.id,
    },
    {
      name: 'SPOT ON Karol Bagh',
      description: 'Budget-friendly AC rooms with essential amenities.',
      city: 'Delhi',
      locality: 'Karol Bagh',
      state: 'Delhi',
      address: '14 Ajmal Khan Road',
      lng: 77.1907,
      lat: 28.6517,
      starRating: 2,
      collection: 'spot_on',
      amenities: ['wifi', 'ac', 'cctv', 'housekeeping'],
      images: ['https://picsum.photos/seed/spoton/800/500'],
      coupleFriendly: false,
      payAtHotel: true,
      freeCancellation: false,
      cancellationHoursBefore: 48,
      popularityScore: 70,
      ratingAvg: 3.6,
      reviewCount: 54,
    },
    {
      name: 'Collection O Koramangala',
      description: 'Handpicked boutique stay in the heart of Koramangala.',
      city: 'Bangalore',
      locality: 'Koramangala',
      state: 'Karnataka',
      address: '5th Block Koramangala',
      lng: 77.6245,
      lat: 12.9352,
      starRating: 4,
      collection: 'collection_o',
      amenities: ['wifi', 'ac', 'tv', 'breakfast', 'gym', 'parking'],
      images: ['https://picsum.photos/seed/collectiono/800/500'],
      coupleFriendly: true,
      payAtHotel: false,
      freeCancellation: true,
      popularityScore: 88,
      ratingAvg: 4.5,
      reviewCount: 201,
    },
    {
      name: 'OYO Home Calangute Retreat',
      description: 'Entire home 5 minutes from Calangute beach.',
      city: 'Goa',
      locality: 'Calangute',
      state: 'Goa',
      address: '88 Calangute Beach Road',
      lng: 73.7553,
      lat: 15.5439,
      starRating: 3,
      collection: 'home',
      propertyType: 'home',
      amenities: ['wifi', 'parking', 'kitchen', 'ac'],
      images: ['https://picsum.photos/seed/oyohome/800/500'],
      coupleFriendly: true,
      payAtHotel: true,
      freeCancellation: true,
      popularityScore: 80,
      ratingAvg: 4.2,
      reviewCount: 39,
    },
    {
      name: 'SilverKey Hinjewadi',
      description: 'Serviced residence for business travellers near IT parks.',
      city: 'Pune',
      locality: 'Hinjewadi',
      state: 'Maharashtra',
      address: 'Phase 1 Hinjewadi',
      lng: 73.7389,
      lat: 18.5912,
      starRating: 4,
      collection: 'silverkey',
      propertyType: 'apartment',
      amenities: ['wifi', 'ac', 'gym', 'parking', 'power_backup', 'elevator'],
      images: ['https://picsum.photos/seed/silverkey/800/500'],
      coupleFriendly: false,
      payAtHotel: true,
      freeCancellation: true,
      popularityScore: 85,
      ratingAvg: 4.3,
      reviewCount: 91,
    },
  ]);

  const [marine, andheri, karol, kora, goa, pune] = hotels;

  await Room.bulkCreate([
    {
      hotelId: marine.id,
      name: 'Deluxe King',
      type: 'deluxe',
      pricePerNight: 2499,
      originalPricePerNight: 4299,
      extraGuestCharge: 400,
      maxGuests: 2,
      quantity: 8,
      mealPlan: 'cp',
      amenities: ['king bed', 'city view', 'ac'],
      hourlyAvailable: true,
      hourlyPrice: 499,
      minHours: 3,
    },
    {
      hotelId: marine.id,
      name: 'Executive Suite',
      type: 'suite',
      pricePerNight: 4199,
      originalPricePerNight: 6999,
      extraGuestCharge: 500,
      maxGuests: 3,
      quantity: 3,
      mealPlan: 'map',
    },
    {
      hotelId: andheri.id,
      name: 'Smart Double',
      type: 'double',
      pricePerNight: 1699,
      originalPricePerNight: 2899,
      extraGuestCharge: 300,
      maxGuests: 2,
      quantity: 10,
      mealPlan: 'ep',
      hourlyAvailable: true,
      hourlyPrice: 399,
    },
    {
      hotelId: karol.id,
      name: 'SPOT ON Classic',
      type: 'single',
      pricePerNight: 799,
      originalPricePerNight: 1299,
      maxGuests: 1,
      quantity: 14,
      mealPlan: 'ep',
    },
    {
      hotelId: kora.id,
      name: 'Boutique Queen',
      type: 'deluxe',
      pricePerNight: 2899,
      originalPricePerNight: 4599,
      extraGuestCharge: 450,
      maxGuests: 2,
      quantity: 6,
      mealPlan: 'cp',
    },
    {
      hotelId: goa.id,
      name: 'Entire 1 BHK',
      type: 'apartment',
      pricePerNight: 2199,
      originalPricePerNight: 3499,
      extraGuestCharge: 350,
      maxGuests: 3,
      quantity: 2,
      mealPlan: 'ep',
    },
    {
      hotelId: pune.id,
      name: 'Studio Apartment',
      type: 'studio',
      pricePerNight: 1999,
      originalPricePerNight: 3299,
      extraGuestCharge: 300,
      maxGuests: 2,
      quantity: 12,
      mealPlan: 'ep',
    },
  ]);

  const yearEnd = new Date();
  yearEnd.setMonth(yearEnd.getMonth() + 6);

  await Coupon.bulkCreate([
    {
      code: 'WELCOME50',
      title: 'Flat ₹50 off',
      description: 'New user welcome coupon',
      type: 'flat',
      value: 50,
      minAmount: 500,
      firstBookingOnly: true,
      validTo: yearEnd,
    },
    {
      code: 'OYO20',
      title: '20% off',
      description: 'Up to ₹400 off prepaid bookings',
      type: 'percent',
      value: 20,
      minAmount: 1000,
      maxDiscount: 400,
      validTo: yearEnd,
    },
    {
      code: 'WIZARD10',
      title: 'Wizard extra 10%',
      description: 'Wizard members only',
      type: 'percent',
      value: 10,
      minAmount: 800,
      maxDiscount: 300,
      wizardOnly: true,
      validTo: yearEnd,
    },
    {
      code: 'MUMBAI15',
      title: 'Mumbai special',
      description: '15% off in Mumbai',
      type: 'percent',
      value: 15,
      minAmount: 1200,
      maxDiscount: 500,
      cities: ['Mumbai'],
      validTo: yearEnd,
    },
  ]);

  await Offer.bulkCreate([
    {
      title: 'Wizard membership',
      subtitle: 'Additional 10% off on stays',
      code: 'WIZARD10',
    },
    {
      title: 'Pay at hotel',
      subtitle: 'Book now, pay during check-in',
    },
    {
      title: 'Free cancellation',
      subtitle: 'Cancel up to 24 hours before check-in',
    },
  ]);

  console.log('Seed complete (OYO-style catalog)');
  console.log('Admin:    admin@hotelbooking.dev / admin123');
  console.log('Guest:    guest@hotelbooking.dev / guest123 (Wizard member)');
  console.log('Partner:  partner@hotelbooking.dev / partner123');
  console.log('Coupons:  WELCOME50, OYO20, WIZARD10, MUMBAI15');

  await sequelize.close();
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
