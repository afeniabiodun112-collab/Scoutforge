// 3 paid referrals => +1 month, 7 => +3, 12 => +6, then the cycle repeats.
function monthsEarned(n) {
  const cycles = Math.floor(n / 12);
  const r = n % 12;
  return cycles * 6 + (r >= 7 ? 3 : r >= 3 ? 1 : 0);
}
async function rewardReferrer(referredUser) {
  const { User, Notification } = require('../models');
  if (!referredUser.referredBy) return;
  const referrer = await User.findById(referredUser.referredBy);
  if (!referrer) return;
  const paid = await User.countDocuments({ referredBy: referrer._id, hasPaidElite: true });
  const target = monthsEarned(paid);
  const diff = target - (referrer.referralMonthsAwarded || 0);
  if (diff <= 0) return;
  const start = referrer.eliteEndsAt && referrer.eliteEndsAt > new Date() ? referrer.eliteEndsAt : new Date();
  const end = new Date(start);
  end.setDate(end.getDate() + diff * 30);
  referrer.eliteEndsAt = end;
  referrer.referralMonthsAwarded = target;
  await referrer.save();
  await Notification.create({ user: referrer._id, title: 'Referral reward', body: `You earned ${diff} free Elite month${diff > 1 ? 's' : ''}.` });
}
module.exports = { monthsEarned, rewardReferrer };
