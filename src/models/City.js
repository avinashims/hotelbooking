const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { addIdAlias } = require('./helpers');

const City = sequelize.define(
  'City',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    name: { type: DataTypes.STRING, allowNull: false, unique: true },
    slug: { type: DataTypes.STRING, allowNull: false, unique: true },
    state: { type: DataTypes.STRING, defaultValue: '' },
    image: { type: DataTypes.STRING, defaultValue: '' },
    popular: { type: DataTypes.BOOLEAN, defaultValue: true },
    localities: { type: DataTypes.JSONB, defaultValue: [] },
  },
  { tableName: 'cities', underscored: true }
);

addIdAlias(City);

module.exports = City;
