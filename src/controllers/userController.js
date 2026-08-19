const Hotel = require('../models/Hotel');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { Op } = require('sequelize');
const { sameId } = require('../models/helpers');

const updateMe = asyncHandler(async (req, res) => {
  const allowed = ['name', 'phone', 'gstin', 'companyName', 'companyAddress'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) req.user[key] = req.body[key];
  }
  await req.user.save();
  res.json({ success: true, data: req.user });
});

const joinWizard = asyncHandler(async (req, res) => {
  req.user.wizardMember = true;
  req.user.wizardExpiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  await req.user.save();
  res.json({
    success: true,
    message: 'Wizard membership activated. Extra 10% off stays and 5% wallet cashback.',
    data: req.user,
  });
});

const toggleWishlist = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findByPk(req.params.hotelId);
  if (!hotel) throw new ApiError(404, 'Hotel not found');

  const list = [...(req.user.wishlist || [])];
  const exists = list.some((id) => sameId(id, hotel.id));
  req.user.wishlist = exists ? list.filter((id) => !sameId(id, hotel.id)) : [...list, hotel.id];
  req.user.changed('wishlist', true);
  await req.user.save();
  res.json({ success: true, wishlisted: !exists, data: req.user.wishlist });
});

const myWishlist = asyncHandler(async (req, res) => {
  const ids = req.user.wishlist || [];
  const hotels = ids.length
    ? await Hotel.findAll({
        where: { id: { [Op.in]: ids } },
        attributes: ['id', 'name', 'city', 'locality', 'collection', 'images', 'ratingAvg', 'starRating'],
      })
    : [];
  res.json({ success: true, data: hotels });
});

module.exports = { updateMe, joinWizard, toggleWishlist, myWishlist };
