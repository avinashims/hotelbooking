const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { addIdAlias } = require('./helpers');

const Offer = sequelize.define(
  'Offer',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    title: { type: DataTypes.STRING, allowNull: false },
    subtitle: { type: DataTypes.STRING, defaultValue: '' },
    code: { type: DataTypes.STRING },
    image: { type: DataTypes.STRING, defaultValue: '' },
    city: { type: DataTypes.STRING, defaultValue: '' },
    validTo: { type: DataTypes.DATE },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  { tableName: 'offers', underscored: true }
);

addIdAlias(Offer);

module.exports = Offer;
