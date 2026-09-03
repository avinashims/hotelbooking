const { Sequelize } = require('sequelize');
const config = require('./index');

function createSequelize() {
  const host = process.env.POSTGRES_HOST;
  const user = process.env.POSTGRES_USER;
  const password = process.env.POSTGRES_PASSWORD;
  const database = process.env.POSTGRES_DB;

  if (host && user && password && database) {
    return new Sequelize(database, user, password, {
      host,
      port: Number(process.env.POSTGRES_PORT) || 5432,
      dialect: 'postgres',
      logging: false,
    });
  }

  return new Sequelize(config.databaseUrl, {
    dialect: 'postgres',
    logging: false,
  });
}

const sequelize = createSequelize();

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
