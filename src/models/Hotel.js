const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { addIdAlias } = require('./helpers');

const Hotel = sequelize.define(
  'Hotel',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    name: { type: DataTypes.STRING, allowNull: false },
    slug: { type: DataTypes.STRING },
    description: { type: DataTypes.TEXT, defaultValue: '' },
    city: { type: DataTypes.STRING, allowNull: false },
    locality: { type: DataTypes.STRING, defaultValue: '' },
    state: { type: DataTypes.STRING, defaultValue: '' },
    country: { type: DataTypes.STRING, defaultValue: 'India' },
    address: { type: DataTypes.STRING, allowNull: false },
    lat: { type: DataTypes.FLOAT, defaultValue: 0 },
    lng: { type: DataTypes.FLOAT, defaultValue: 0 },
    location: {
      type: DataTypes.VIRTUAL,
      get() {
        return { type: 'Point', coordinates: [this.lng || 0, this.lat || 0] };
      },
      set(val) {
        if (val && val.coordinates) {
          this.setDataValue('lng', val.coordinates[0]);
          this.setDataValue('lat', val.coordinates[1]);
        }
      },
    },
    starRating: { type: DataTypes.INTEGER, defaultValue: 3 },
    collection: { type: DataTypes.STRING, defaultValue: 'flagship' },
    propertyType: { type: DataTypes.STRING, defaultValue: 'hotel' },
    amenities: { type: DataTypes.JSONB, defaultValue: [] },
    images: { type: DataTypes.JSONB, defaultValue: [] },
    nearby: { type: DataTypes.JSONB, defaultValue: [] },
    coupleFriendly: { type: DataTypes.BOOLEAN, defaultValue: false },
    payAtHotel: { type: DataTypes.BOOLEAN, defaultValue: true },
    freeCancellation: { type: DataTypes.BOOLEAN, defaultValue: true },
    cancellationHoursBefore: { type: DataTypes.INTEGER, defaultValue: 24 },
    checkInTime: { type: DataTypes.STRING, defaultValue: '12:00' },
    checkOutTime: { type: DataTypes.STRING, defaultValue: '11:00' },
    idProofRequired: { type: DataTypes.BOOLEAN, defaultValue: true },
    contactPhone: { type: DataTypes.STRING, defaultValue: '0124-6201611' },
    ownerId: { type: DataTypes.UUID },
    ratingAvg: { type: DataTypes.FLOAT, defaultValue: 0 },
    reviewCount: { type: DataTypes.INTEGER, defaultValue: 0 },
    popularityScore: { type: DataTypes.INTEGER, defaultValue: 0 },
    policies: {
      type: DataTypes.JSONB,
      defaultValue: {
        guest: 'Government ID required at check-in.',
        child: 'Children below 5 years stay free.',
        extraBed: 'Extra mattress available on request.',
      },
    },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  { tableName: 'hotels', underscored: true }
);

addIdAlias(Hotel);
const origToJSON = Hotel.prototype.toJSON;
Hotel.prototype.toJSON = function toJSON() {
  const values = origToJSON.call(this);
  values.location = { type: 'Point', coordinates: [values.lng || 0, values.lat || 0] };
  values.owner = values.ownerId;
  values.amenities = values.amenities || [];
  values.images = values.images || [];
  return values;
};

module.exports = Hotel;
