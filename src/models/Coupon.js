const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { addIdAlias } = require('./helpers');

const Coupon = sequelize.define(
  'Coupon',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    code: { type: DataTypes.STRING, allowNull: false, unique: true },
    title: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT, defaultValue: '' },
    type: { type: DataTypes.STRING, allowNull: false },
    value: { type: DataTypes.FLOAT, allowNull: false },
    minAmount: { type: DataTypes.FLOAT, defaultValue: 0 },
    maxDiscount: { type: DataTypes.FLOAT, defaultValue: 0 },
    validFrom: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    validTo: { type: DataTypes.DATE },
    usageLimit: { type: DataTypes.INTEGER, defaultValue: 0 },
    usedCount: { type: DataTypes.INTEGER, defaultValue: 0 },
    cities: { type: DataTypes.JSONB, defaultValue: [] },
    collections: { type: DataTypes.JSONB, defaultValue: [] },
    wizardOnly: { type: DataTypes.BOOLEAN, defaultValue: false },
    firstBookingOnly: { type: DataTypes.BOOLEAN, defaultValue: false },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  { tableName: 'coupons', underscored: true }
);

addIdAlias(Coupon);

module.exports = Coupon;
