# Deploying Scoutforge to Render (single service)

Everything — API + frontend — runs as **one Render Web Service**.
The build step compiles Next.js to a static folder; Express serves it.

---

## What you need first

| Service | Purpose | Free tier? |
|---|---|---|
| [MongoDB Atlas](https://cloud.mongodb.com) | Database | ✅ M0 free cluster |
| [Resend](https://resend.com) | Confirmation & reset emails | ✅ 3 000 emails/month |
| [GitHub](https://github.com) | Source repo | ✅ |
| [Render](https://render.com) | Hosting | ✅ free web service |

---

## Step 1 — MongoDB Atlas

1. Sign up / log in → **Create a free M0 cluster** (any region).
2. **Database Access** → Add user → choose a username & password → "Read and write to any database". Save them.
3. **Network Access** → Add IP → **Allow access from anywhere** (`0.0.0.0/0`).
4. **Clusters** → Connect → Drivers → copy the connection string.  
   Replace `<password>` with your password and add the DB name:
   ```
   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/scoutforge?retryWrites=true&w=majority
   ```
   Keep this string handy.

---

## Step 2 — Resend

1. Sign up at resend.com → **Add domain** → follow the DNS steps (add 3–4 DNS records to your domain registrar).  
   ⚠ If you don't have a domain yet, skip this. During testing the `RESEND_FROM_EMAIL` can be `onboarding@resend.dev` but emails will only deliver to your own Resend account email. You can add a domain later.
2. **API Keys** → Create key → copy it.

---

## Step 3 — Push to GitHub

```bash
cd scoutforge-unified          # the folder from the zip
git init
git add .
git commit -m "initial commit"

# Create a repo on github.com first, then:
git remote add origin https://github.com/YOUR_USERNAME/scoutforge.git
git branch -M main
git push -u origin main
```

---

## Step 4 — Create the Render Web Service

1. Go to [dashboard.render.com](https://dashboard.render.com) → **New** → **Web Service**.
2. Connect your GitHub account → select the `scoutforge` repo.
3. Render detects `render.yaml` automatically. Confirm it picks up the `scoutforge` service.
4. Fill in the **Environment Variables** (click "Add from .env" or add manually):

| Key | Value |
|---|---|
| `MONGODB_URI` | Your Atlas connection string |
| `JWT_SECRET` | Render auto-generates this (click the dice icon) |
| `RESEND_API_KEY` | Your Resend API key |
| `RESEND_FROM_EMAIL` | e.g. `Scoutforge <no-reply@yourdomain.com>` |
| `ADMIN_EMAIL` | (optional) your email — contact form messages go here |

Leave everything else at the defaults in `render.yaml`.

5. Click **Create Web Service**. Render will:
   - `npm install` the backend
   - `npm install && npm run build` the frontend (Next.js → static HTML)
   - Copy the output into `backend/public/`
   - Start `node server.js`

**First build takes ~3–5 minutes** (Next.js install). Subsequent builds are faster.

---

## Step 5 — Get your URL and test

Once the service is **Live**, Render gives you a URL like:
```
https://scoutforge-xxxx.onrender.com
```

Open it — the landing page should load.  
Try signing up → confirm email (if Resend is set up) → dashboard.

---

## Common issues

| Problem | Fix |
|---|---|
| Build fails on Next.js | Check the build log. Usually a missing `npm install` in frontend. The `buildCommand` in `render.yaml` handles this. |
| "MongoDB connection failed" | Double-check `MONGODB_URI` and that Atlas Network Access allows `0.0.0.0/0`. |
| Emails not arriving | Check Resend dashboard logs. Make sure `RESEND_FROM_EMAIL` uses a verified domain sender. During testing use your own email as the recipient. |
| 404 on page refresh | The catch-all route in `server.js` handles this. Make sure the build copied files into `backend/public/`. |
| Render sleeps after 15 min (free tier) | Expected. Upgrade to a paid instance or use UptimeRobot to ping `/health` every 5 minutes. |

---

## After testing — add Paystack (optional)

1. Sign up at paystack.com → get your **Secret Key** (starts with `sk_live_` or `sk_test_`).
2. Add `PAYSTACK_SECRET_KEY` in Render → **Environment** → redeploy.
3. The billing page will show the checkout button automatically.
4. Set your Paystack webhook URL to:  
   `https://your-app.onrender.com/api/billing/webhook`

---

## Local development

```bash
# Terminal 1 — backend
cd backend
cp ../backend/.env.example .env   # fill in MONGODB_URI at minimum
npm install
npm run dev   # http://localhost:10000

# Terminal 2 — frontend
cd frontend
echo "NEXT_PUBLIC_API_URL=http://localhost:10000" > .env.local
npm install
npm run dev   # http://localhost:3000
```
