require('dotenv').config();
const list = (v) => (v || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);

const isProd = process.env.NODE_ENV === 'production';
// An explicit FRONTEND_URL always wins: it's required for the split-deploy setup in
// README.md (Cloudflare Pages frontend + Render API), where RENDER_EXTERNAL_URL would
// otherwise point at the API's own Render URL instead of the real frontend. Single-service
// deploys per DEPLOY.md don't set FRONTEND_URL, so they still fall back to RENDER_EXTERNAL_URL.
const frontendUrl = (process.env.FRONTEND_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:10000').replace(/\/$/, '');

if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET must be at least 32 characters');
}
if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');

module.exports = {
  isProd,
  port: Number(process.env.PORT) || 10000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  frontendUrl,
  corsOrigins: Array.from(new Set([frontendUrl, ...list(process.env.CORS_ORIGINS), 'http://localhost:3000', 'http://localhost:10000'])),
  resendKey: process.env.RESEND_API_KEY || '',
  fromEmail: process.env.RESEND_FROM_EMAIL || 'Scoutforge <onboarding@resend.dev>',
  adminEmail: process.env.ADMIN_EMAIL || '',
  tz: process.env.APP_TIMEZONE || 'Africa/Lagos',
  trialDays: Number(process.env.TRIAL_DAYS) || 7,
  limits: {
    trial: Number(process.env.TRIAL_DAILY_LIMIT) || 300,
    expired: Number(process.env.EXPIRED_DAILY_LIMIT) || 50,
    elite: Number(process.env.ELITE_DAILY_LIMIT) || 999999, // .env.example documents this; honor it instead of hardcoding
  },
  templateLimits: { trial: 2, expired: 2, elite: 20 },
  prices: {
    yearly: Number(process.env.YEARLY_PRICE_NGN) || 2000,
    monthly: Number(process.env.MONTHLY_PRICE_NGN) || 200, // ₦200/month
  },
  paystackSecret: process.env.PAYSTACK_SECRET_KEY || '',
  requireVerified: process.env.REQUIRE_EMAIL_VERIFICATION === 'true',
};
