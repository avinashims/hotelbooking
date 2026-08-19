const express = require('express');
const { protect } = require('../middleware/auth');
const { myWishlist, toggleWishlist } = require('../controllers/userController');

const router = express.Router();
router.use(protect);
router.get('/', myWishlist);
router.post('/:hotelId', toggleWishlist);

module.exports = router;
