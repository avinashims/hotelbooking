const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { addIdAlias } = require('./helpers');

const Booking = sequelize.define(
  'Booking',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    confirmationCode: { type: DataTypes.STRING, allowNull: false, unique: true },
    invoiceNumber: { type: DataTypes.STRING },
    userId: { type: DataTypes.UUID, allowNull: false },
    hotelId: { type: DataTypes.UUID, allowNull: false },
    roomId: { type: DataTypes.UUID, allowNull: false },
    checkIn: { type: DataTypes.DATE, allowNull: false },
    checkOut: { type: DataTypes.DATE, allowNull: false },
    stayType: { type: DataTypes.STRING, defaultValue: 'overnight' },
    hours: { type: DataTypes.INTEGER, defaultValue: 0 },
    guests: { type: DataTypes.INTEGER, allowNull: false },
    roomsBooked: { type: DataTypes.INTEGER, defaultValue: 1 },
    nights: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    guestsInfo: { type: DataTypes.JSONB, defaultValue: [] },
    gstInvoice: { type: DataTypes.JSONB },
    couponCode: { type: DataTypes.STRING },
    priceBreakdown: { type: DataTypes.JSONB, defaultValue: {} },
    totalPrice: { type: DataTypes.FLOAT, allowNull: false },
    paymentMethod: { type: DataTypes.STRING, defaultValue: 'prepaid' },
    status: { type: DataTypes.STRING, defaultValue: 'pending' },
    paymentStatus: { type: DataTypes.STRING, defaultValue: 'unpaid' },
    payment: { type: DataTypes.JSONB, defaultValue: {} },
    cancellation: { type: DataTypes.JSONB },
    holdExpiresAt: { type: DataTypes.DATE },
    cancelledAt: { type: DataTypes.DATE },
    specialRequests: { type: DataTypes.TEXT, defaultValue: '' },
    notes: { type: DataTypes.TEXT, defaultValue: '' },
  },
  { tableName: 'bookings', underscored: true }
);

addIdAlias(Booking);
const origToJSON = Booking.prototype.toJSON;
Booking.prototype.toJSON = function toJSON() {
  const values = origToJSON.call(this);
  if (values.user && typeof values.user === 'object') {
    /* already populated */
  } else {
    values.user = values.userId;
  }
  if (!(values.hotel && typeof values.hotel === 'object')) values.hotel = values.hotelId;
  if (!(values.room && typeof values.room === 'object')) values.room = values.roomId;
  return values;
};

module.exports = Booking;
