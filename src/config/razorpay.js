const Razorpay = require('razorpay');
const config = require('./index');
const ApiError = require('../utils/ApiError');

let client;

function isConfigured() {
  return Boolean(config.razorpay.keyId && config.razorpay.keySecret);
}

function getRazorpay() {
  if (!isConfigured()) {
    throw new ApiError(503, 'Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
  }
  if (!client) {
    client = new Razorpay({
      key_id: config.razorpay.keyId,
      key_secret: config.razorpay.keySecret,
    });
  }
  return client;
}

module.exports = { getRazorpay, isConfigured };
