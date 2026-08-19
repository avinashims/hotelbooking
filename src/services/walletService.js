const User = require('../models/User');

async function creditWizardCashback(userId, amount) {
  if (!amount) return 0;
  const user = await User.findByPk(userId);
  if (!user || !user.isWizardActive()) return 0;
  const cashback = Math.round(amount * 0.05);
  user.walletBalance = (user.walletBalance || 0) + cashback;
  await user.save();
  return cashback;
}

module.exports = { creditWizardCashback };
