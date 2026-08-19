const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { addIdAlias } = require('./helpers');

const Review = sequelize.define(
  'Review',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    hotelId: { type: DataTypes.UUID, allowNull: false },
    bookingId: { type: DataTypes.UUID, allowNull: false, unique: true },
    rating: { type: DataTypes.INTEGER, allowNull: false },
    ratings: { type: DataTypes.JSONB, defaultValue: {} },
    comment: { type: DataTypes.TEXT, defaultValue: '' },
    images: { type: DataTypes.JSONB, defaultValue: [] },
  },
  { tableName: 'reviews', underscored: true }
);

addIdAlias(Review);
const origToJSON = Review.prototype.toJSON;
Review.prototype.toJSON = function toJSON() {
  const values = origToJSON.call(this);
  if (!values.user) values.user = values.userId;
  values.hotel = values.hotel || values.hotelId;
  values.booking = values.booking || values.bookingId;
  return values;
};

module.exports = Review;
