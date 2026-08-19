const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { addIdAlias } = require('./helpers');

const Room = sequelize.define(
  'Room',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    hotelId: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    type: { type: DataTypes.STRING, defaultValue: 'double' },
    description: { type: DataTypes.TEXT, defaultValue: '' },
    pricePerNight: { type: DataTypes.FLOAT, allowNull: false },
    originalPricePerNight: { type: DataTypes.FLOAT },
    extraGuestCharge: { type: DataTypes.FLOAT, defaultValue: 0 },
    maxGuests: { type: DataTypes.INTEGER, allowNull: false },
    quantity: { type: DataTypes.INTEGER, defaultValue: 1 },
    mealPlan: { type: DataTypes.STRING, defaultValue: 'ep' },
    bedType: { type: DataTypes.STRING, defaultValue: 'double' },
    sizeSqft: { type: DataTypes.INTEGER },
    amenities: { type: DataTypes.JSONB, defaultValue: [] },
    images: { type: DataTypes.JSONB, defaultValue: [] },
    hourlyAvailable: { type: DataTypes.BOOLEAN, defaultValue: false },
    hourlyPrice: { type: DataTypes.FLOAT, defaultValue: 0 },
    minHours: { type: DataTypes.INTEGER, defaultValue: 3 },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  { tableName: 'rooms', underscored: true }
);

addIdAlias(Room);
const origToJSON = Room.prototype.toJSON;
Room.prototype.toJSON = function toJSON() {
  const values = origToJSON.call(this);
  values.amenities = values.amenities || [];
  values.images = values.images || [];
  if (values.hotelRef) {
    values.hotel = values.hotelRef;
    delete values.hotelRef;
  } else if (!values.hotel) {
    values.hotel = values.hotelId;
  }
  return values;
};

module.exports = Room;
