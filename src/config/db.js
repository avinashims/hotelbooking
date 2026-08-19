const { Sequelize } = require('sequelize');
const config = require('./index');

const sequelize = new Sequelize(config.databaseUrl, {
  dialect: 'postgres',
  logging: config.nodeEnv === 'development' ? false : false,
});

async function connectDb() {
  await sequelize.authenticate();
  require('../models');
  await sequelize.sync({ alter: true });
  console.log('PostgreSQL connected');
}

async function disconnectDb() {
  await sequelize.close();
}

function isDbReady() {
  return Boolean(sequelize.connectionManager?.pool);
}

module.exports = { sequelize, connectDb, disconnectDb, isDbReady };
