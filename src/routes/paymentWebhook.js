const express = require('express');
const { handleWebhook } = require('../controllers/paymentController');

const router = express.Router();

router.post('/', handleWebhook);

module.exports = router;
