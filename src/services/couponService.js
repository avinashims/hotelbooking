const { Op } = require('sequelize');
const Coupon = require('../models/Coupon');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');

async function applyCoupon({ code, amount, hotel, user }) {
  if (!code) return { couponDiscount: 0, coupon: null };

  const coupon = await Coupon.findOne({ where: { code: String(code).toUpperCase(), isActive: true } });
  if (!coupon) throw new ApiError(404, 'Coupon not found');

  const now = new Date();
  if (coupon.validFrom && coupon.validFrom > now) throw new ApiError(400, 'Coupon is not active yet');
  if (coupon.validTo && coupon.validTo < now) throw new ApiError(400, 'Coupon has expired');
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    throw new ApiError(400, 'Coupon usage limit reached');
  }
  if (amount < coupon.minAmount) {
    throw new ApiError(400, `Minimum booking amount for this coupon is ₹${coupon.minAmount}`);
  }
  if (coupon.wizardOnly && !(user && user.isWizardActive && user.isWizardActive())) {
    throw new ApiError(400, 'This coupon is only for Wizard members');
  }
  if (coupon.cities?.length && hotel?.city && !coupon.cities.some((c) => c.toLowerCase() === hotel.city.toLowerCase())) {
    throw new ApiError(400, 'Coupon is not valid in this city');
  }
  if (coupon.collections?.length && hotel?.collection && !coupon.collections.includes(hotel.collection)) {
    throw new ApiError(400, 'Coupon is not valid on this property collection');
  }
  if (coupon.firstBookingOnly && user) {
    const prior = await Booking.count({
      where: {
        userId: user.id,
        status: { [Op.in]: ['confirmed', 'completed'] },
      },
    });
    if (prior > 0) throw new ApiError(400, 'Coupon is valid on your first booking only');
  }

  let discount = coupon.type === 'percent' ? Math.round((amount * coupon.value) / 100) : coupon.value;
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(discount, amount);

  return { couponDiscount: discount, coupon };
}

async function incrementCouponUse(code) {
  if (!code) return;
  await Coupon.increment('usedCount', { where: { code: String(code).toUpperCase() } });
}

module.exports = { applyCoupon, incrementCouponUse };
