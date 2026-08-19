const User = require('./User');
const Hotel = require('./Hotel');
const Room = require('./Room');
const Booking = require('./Booking');
const Review = require('./Review');
const Coupon = require('./Coupon');
const City = require('./City');
const Offer = require('./Offer');

User.hasMany(Hotel, { foreignKey: 'ownerId', as: 'properties' });
Hotel.belongsTo(User, { foreignKey: 'ownerId', as: 'ownerUser' });

Hotel.hasMany(Room, { foreignKey: 'hotelId', as: 'rooms' });
Room.belongsTo(Hotel, { foreignKey: 'hotelId', as: 'hotelRef' });

User.hasMany(Booking, { foreignKey: 'userId', as: 'bookings' });
Hotel.hasMany(Booking, { foreignKey: 'hotelId', as: 'bookings' });
Room.hasMany(Booking, { foreignKey: 'roomId', as: 'bookings' });
Booking.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Booking.belongsTo(Hotel, { foreignKey: 'hotelId', as: 'hotel' });
Booking.belongsTo(Room, { foreignKey: 'roomId', as: 'room' });

User.hasMany(Review, { foreignKey: 'userId', as: 'reviews' });
Hotel.hasMany(Review, { foreignKey: 'hotelId', as: 'reviews' });
Booking.hasOne(Review, { foreignKey: 'bookingId', as: 'review' });
Review.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Review.belongsTo(Hotel, { foreignKey: 'hotelId', as: 'hotel' });
Review.belongsTo(Booking, { foreignKey: 'bookingId', as: 'booking' });

module.exports = { User, Hotel, Room, Booking, Review, Coupon, City, Offer };
