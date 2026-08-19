const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const { sequelize } = require('../config/db');
const { addIdAlias } = require('./helpers');

const User = sequelize.define(
  'User',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    name: { type: DataTypes.STRING, allowNull: false },
    email: { type: DataTypes.STRING, allowNull: false, unique: true },
    password: { type: DataTypes.STRING, allowNull: false },
    phone: { type: DataTypes.STRING },
    role: { type: DataTypes.STRING, defaultValue: 'guest' },
    walletBalance: { type: DataTypes.FLOAT, defaultValue: 0 },
    wizardMember: { type: DataTypes.BOOLEAN, defaultValue: false },
    wizardExpiresAt: { type: DataTypes.DATE },
    gstin: { type: DataTypes.STRING },
    companyName: { type: DataTypes.STRING },
    companyAddress: { type: DataTypes.TEXT },
    wishlist: { type: DataTypes.JSONB, defaultValue: [] },
  },
  {
    tableName: 'users',
    underscored: true,
  }
);

User.beforeCreate(async (user) => {
  user.password = await bcrypt.hash(user.password, 10);
  user.email = String(user.email).toLowerCase().trim();
});

User.beforeUpdate(async (user) => {
  if (user.changed('password')) {
    user.password = await bcrypt.hash(user.password, 10);
  }
});

User.prototype.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.password);
};

User.prototype.isWizardActive = function isWizardActive() {
  return Boolean(this.wizardMember && (!this.wizardExpiresAt || this.wizardExpiresAt > new Date()));
};

addIdAlias(User);
const origToJSON = User.prototype.toJSON;
User.prototype.toJSON = function toJSON() {
  const values = origToJSON.call(this);
  delete values.password;
  values.wizardActive = this.isWizardActive();
  values.wishlist = values.wishlist || [];
  return values;
};

module.exports = User;
