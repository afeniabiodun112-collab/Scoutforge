const cfg = require('../config');

function todayStr() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: cfg.tz }).format(new Date());
}
function tierOf(u) {
  const now = Date.now();
  if (u.eliteEndsAt && u.eliteEndsAt.getTime() > now) return 'elite';
  if (u.trialEndsAt && u.trialEndsAt.getTime() > now) return 'trial';
  return 'expired';
}
const dailyLimit = (u) => cfg.limits[tierOf(u)];
function rollover(u) {
  const t = todayStr();
  if (u.usageDate !== t) { u.usageDate = t; u.emailsToday = 0; }
  if (u.lastActiveDate !== t) { u.lastActiveDate = t; u.daysActive = (u.daysActive || 0) + 1; }
}
const daysUntil = (d) => (d ? Math.max(0, Math.ceil((d.getTime() - Date.now()) / 86400000)) : 0);

function publicUser(u) {
  const tier = tierOf(u);
  const rawLimit = cfg.limits[tier];
  const isUnlimited = rawLimit >= 999999;
  const used = u.usageDate === todayStr() ? u.emailsToday : 0;
  return {
    id: u._id,
    name: u.name,
    email: u.email,
    emailVerified: u.emailVerified,
    referralCode: u.referralCode,
    plan: {
      tier,
      isElite: tier === 'elite',
      trialDaysLeft: tier === 'trial' ? daysUntil(u.trialEndsAt) : 0,
      eliteDaysLeft: tier === 'elite' ? daysUntil(u.eliteEndsAt) : 0,
      eliteEndsAt: u.eliteEndsAt || null,
    },
    usage: {
      emailsToday: used,
      dailyLimit: rawLimit,
      isUnlimited,
      totalSent: u.totalSent || 0,
      daysActive: u.daysActive || 0,
    },
    templateLimit: cfg.templateLimits[tier],
  };
}
module.exports = { todayStr, tierOf, dailyLimit, rollover, publicUser, daysUntil };
