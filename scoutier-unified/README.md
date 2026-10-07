# Scoutforge — personalised email outreach

Full-stack app with a Node.js/Express/MongoDB backend (Render) and a Next.js static-export frontend (Cloudflare Pages).

---

## Stack

| Layer | Technology |
|---|---|
| Backend | Node.js 18 + Express 4 |
| Database | MongoDB (Atlas) |
| Auth | JWT (30-day) + bcrypt |
| Email | Resend (account emails only) |
| Payments | Paystack (optional, Naira) |
| Frontend | Next.js 14 static export |
| Hosting | Render (API) + Cloudflare Pages (UI) |
| PWA | service worker + Web App Manifest |

---

## Monorepo layout

```
scoutforge/
├── backend/          # Express API
│   ├── server.js
│   ├── src/
│   │   ├── config.js
│   │   ├── models/index.js
│   │   ├── lib/{mailer,plan,text,writing,scout,referral}.js
│   │   ├── middleware/auth.js
│   │   └── routes/{auth,me,campaign,templates,uploads,tools,referrals,billing,share,misc}.js
│   └── .env.example
├── frontend/         # Next.js 14
│   ├── src/
│   │   ├── app/      # App Router pages
│   │   ├── components/
│   │   └── lib/{api,utils}.js
│   └── .env.example
├── render.yaml       # Render deploy config
└── README.md
```

---

## First-time setup

### 1. MongoDB Atlas
Create a free M0 cluster. In Database Access add a user with read/write to the `scoutforge` database. In Network Access allow `0.0.0.0/0` (or the Render IP range). Copy the connection string.

### 2. Resend
Sign up at resend.com. Add and verify your domain. Create an API key. Pick a sender address like `no-reply@yourdomain.com`.

### 3. Clone and push to GitHub
```bash
git init
git remote add origin https://github.com/yourname/scoutforge.git
git add .
git commit -m "initial"
git push -u origin main
```

### 4. Deploy the backend to Render
- Import the repo at dashboard.render.com
- Render reads `render.yaml` and creates a Web Service from the `backend/` folder
- Set every env var marked `sync: false` in the YAML (see `backend/.env.example`)
- Copy the service URL (`https://scoutforge-api.onrender.com`) for the next step

### 5. Deploy the frontend to Cloudflare Pages
- Pages → Create application → Connect to Git → pick the repo
- Build settings:
  - Root directory: `frontend`
  - Build command: `npm install && npm run build`
  - Build output directory: `out`
- Environment variables (Production):
  - `NEXT_PUBLIC_API_URL` = your Render service URL (no trailing slash)
  - `NEXT_PUBLIC_SITE_URL` = your Pages URL (e.g. `https://scoutforge.pages.dev`)

### 6. Go back to Render and set `FRONTEND_URL`
Now that you have the Pages URL, set `FRONTEND_URL` in Render to the same value. Redeploy the backend.

---

## Environment variables reference

### Backend (`backend/.env.example`)
| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | ✅ | Atlas connection string |
| `JWT_SECRET` | ✅ | Random 64+ char string (Render can generate) |
| `FRONTEND_URL` | ✅ | Your Cloudflare Pages URL |
| `RESEND_API_KEY` | ✅ | From resend.com |
| `RESEND_FROM_EMAIL` | ✅ | Verified sender, e.g. `Scoutforge <no-reply@yourdomain.com>` |
| `ADMIN_EMAIL` | optional | Where feedback & contact form messages are forwarded |
| `PAYSTACK_SECRET_KEY` | optional | Enables in-app Naira payments |
| `REQUIRE_EMAIL_VERIFICATION` | optional | `true` to block login until email is confirmed |
| `TRIAL_DAYS` | optional | Default 7 |
| `TRIAL_DAILY_LIMIT` | optional | Default 300 |
| `ELITE_DAILY_LIMIT` | optional | Default 1000 |
| `YEARLY_PRICE_NGN` | optional | Default 2000 |
| `MONTHLY_PRICE_NGN` | optional | Default 200 |

### Frontend (Cloudflare Pages env vars)
| Variable | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | Your Render service URL |
| `NEXT_PUBLIC_SITE_URL` | Your Cloudflare Pages URL |

---

## API quick reference

All protected routes require `Authorization: Bearer <token>`.

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/signup` | — | Register |
| POST | `/api/auth/login` | — | Sign in → JWT |
| POST | `/api/auth/forgot-password` | — | Send reset email |
| POST | `/api/auth/reset-password` | — | Set new password |
| POST | `/api/auth/verify-email` | — | Confirm email token |
| GET | `/api/me` | ✅ | Current user + plan |
| PATCH | `/api/me` | ✅ | Update name |
| POST | `/api/me/password` | ✅ | Change password |
| DELETE | `/api/me` | ✅ | Delete account |
| GET | `/api/campaign/active` | ✅ | Current campaign |
| POST | `/api/campaign/generate` | ✅ | Generate personalised links |
| POST | `/api/campaign/mark` | ✅ | Mark one item sent/pending |
| POST | `/api/campaign/bulk` | ✅ | clear / reset / mark_all_sent |
| GET | `/api/campaign/saved` | 👑 Elite | Saved campaigns |
| POST | `/api/campaign/saved` | 👑 Elite | Save current campaign |
| GET | `/api/templates` | ✅ | List templates |
| POST | `/api/templates` | ✅ | Add template |
| DELETE | `/api/templates/:id` | ✅ | Delete template |
| GET | `/api/uploads` | ✅ | Upload history |
| POST | `/api/tools/verify` | ✅ | DNS domain check |
| POST | `/api/tools/extract` | ✅ | Smart email extraction |
| POST | `/api/tools/grammar` | 👑 Elite | Grammar check |
| POST | `/api/tools/spam` | 👑 Elite | Spam trigger check |
| POST | `/api/tools/rephrase` | 👑 Elite | Rephrase variants |
| POST | `/api/tools/analyze-subject` | 👑 Elite | Subject score |
| POST | `/api/tools/scout` | 👑 Elite | Scrape emails from URLs |
| POST | `/api/tools/test-email` | 👑 Elite | Send test email to self |
| GET | `/api/referrals` | ✅ | Referral stats |
| GET | `/api/billing` | ✅ | Plan info + payment history |
| POST | `/api/billing/initialize` | ✅ | Start Paystack checkout |
| POST | `/api/billing/verify` | ✅ | Confirm payment |
| POST | `/api/billing/webhook` | Paystack sig | Paystack webhook |
| GET | `/api/share/inbox` | 👑 Elite | Received lists |
| POST | `/api/share` | 👑 Elite | Share a list |
| GET | `/api/notifications` | ✅ | In-app notifications |
| POST | `/api/contact` | — | Public contact form |
