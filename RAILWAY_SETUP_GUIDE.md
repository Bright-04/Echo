# 🚂 Railway Deployment - Step-by-Step Setup Guide

## ✅ Prerequisites

- GitHub account with Echo repo pushed
- Railway account (sign up at [railway.app](https://railway.app))
- 10 minutes

---

## 📋 Deployment Order (IMPORTANT!)

Deploy in this exact order:

1. **PostgreSQL Database** → Get connection string
2. **Backend Service** → Get backend URL
3. **Frontend Service** → Use backend URL from step 2

---

## Step 1️⃣: Create Railway Project

1. Go to [railway.app](https://railway.app)
2. Click **Login with GitHub**
3. Click **New Project**
4. Select **Deploy from GitHub repo**
5. Choose **Echo** repository
6. ❌ Don't click "Deploy Now" yet!

---

## Step 2️⃣: Add PostgreSQL Database

1. In your new project, click **+ New**
2. Select **Database** → **PostgreSQL**
3. Railway will create the database automatically
4. ✅ Database is ready when you see a green checkmark

---

## Step 3️⃣: Deploy Backend Service

### A. Add Backend Service

1. Click **+ New** → **GitHub Repo**
2. Select **Echo** repository again
3. Configure:
   - **Name**: Leave as `echo` or rename to `backend`
   - Click **Add variables** (don't deploy yet!)

### B. Configure Backend Root Directory

1. Click on the backend service card
2. Go to **Settings** tab
3. Scroll to **Source**
4. Set **Root Directory**: `backend`
5. Click **Save**

### C. Set Backend Environment Variables

Still in the backend service, go to **Variables** tab:

Click **+ New Variable** for each of these:

```env
NODE_ENV=production
```

```env
PORT=4000
```

**For DATABASE_URL** - Use the special reference:

1. Click **+ New Variable**
2. Name: `DATABASE_URL`
3. Click **Add a reference**
4. Select: **Postgres** → **DATABASE_URL**
5. It will show as: `${{Postgres.DATABASE_URL}}`

**For NEXTAUTH_SECRET** - Generate a secure secret:

1. Open terminal/PowerShell
2. Run: `openssl rand -hex 32`
3. Copy the output (looks like: `a1b2c3d4e5f6...`)
4. In Railway, click **+ New Variable**
5. Name: `NEXTAUTH_SECRET`
6. Value: Paste your generated secret
7. ⚠️ **Save this value** - you'll need it for frontend!

**For Supabase Storage** (if using):

```env
USE_LOCAL_STORAGE=false
```

```env
SUPABASE_URL=https://xxxxx.supabase.co
```

```env
SUPABASE_SERVICE_KEY=eyJhbG...your-service-key
```

```env
SUPABASE_BUCKET=echo-uploads
```

**Leave FRONTEND_URL empty for now** - we'll set it later:

```env
FRONTEND_URL=
```

### D. Deploy Backend

1. Click **Deploy** button (or it may auto-deploy)
2. Wait 3-5 minutes for build to complete
3. ✅ You'll see "Success" when done

### E. Get Backend URL

1. In backend service → **Settings** tab
2. Scroll to **Networking** section
3. Click **Generate Domain**
4. ✅ **Copy this URL** → It looks like:
   ```
   https://echo-backend-production-xxxx.up.railway.app
   ```
5. 📋 **Save this URL** - you need it for frontend!

---

## Step 4️⃣: Deploy Frontend Service

### A. Add Frontend Service

1. Click **+ New** → **GitHub Repo**
2. Select **Echo** repository again
3. Click **Add variables**

### B. Configure Frontend Root Directory

1. Click on the new service card
2. Go to **Settings** tab
3. Scroll to **Source**
4. Set **Root Directory**: `frontend`
5. Set **Name**: `frontend` (optional, for clarity)
6. Click **Save**

### C. Set Frontend Environment Variables

Go to **Variables** tab:

Click **+ New Variable** for each:

```env
NODE_ENV=production
```

**For NEXTAUTH_SECRET** - Use the SAME value from backend:

1. Go back to **backend service** → **Variables** tab
2. Click on `NEXTAUTH_SECRET` to copy it
3. Return to **frontend service** → **Variables** tab
4. Click **+ New Variable**
5. Name: `NEXTAUTH_SECRET`
6. Value: Paste the same secret from backend
7. ⚠️ **Must match exactly!**

**For NEXT_PUBLIC_BACKEND_URL** - Use the backend URL from Step 3E:

1. Click **+ New Variable**
2. Name: `NEXT_PUBLIC_BACKEND_URL`
3. Value: Paste your backend URL
   ```
   https://echo-backend-production-xxxx.up.railway.app
   ```
4. ⚠️ No trailing slash!

**For BACKEND_URL** - Same as above:

1. Click **+ New Variable**
2. Name: `BACKEND_URL`
3. Value: Same backend URL
   ```
   https://echo-backend-production-xxxx.up.railway.app
   ```

**For NEXTAUTH_URL** - Use Railway's variable reference:

1. Click **+ New Variable**
2. Name: `NEXTAUTH_URL`
3. Click **Add a reference**
4. Type: `https://${{RAILWAY_PUBLIC_DOMAIN}}`
5. This auto-fills with your frontend URL

**Optional - OAuth providers** (if using Google/GitHub login):

```env
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-secret
GITHUB_ID=your-github-id
GITHUB_SECRET=your-github-secret
```

### D. Deploy Frontend

1. All variables set? Click **Deploy**
2. Wait 3-5 minutes for build
3. ✅ Success!

### E. Get Frontend URL

1. In frontend service → **Settings** tab
2. Scroll to **Networking**
3. Click **Generate Domain**
4. ✅ **Copy this URL**:
   ```
   https://echo-frontend-production-xxxx.up.railway.app
   ```

---

## Step 5️⃣: Update Backend with Frontend URL

Now we connect backend to frontend:

1. Go to **backend service** → **Variables** tab
2. Find `FRONTEND_URL` (currently empty)
3. Click **Edit** (pencil icon)
4. Paste your frontend URL:
   ```
   https://echo-frontend-production-xxxx.up.railway.app
   ```
5. Click **Save**
6. Backend will automatically redeploy (1-2 minutes)

---

## Step 6️⃣: Verify Deployment ✅

### Test Backend

Visit your backend health endpoint:

```
https://echo-backend-production-xxxx.up.railway.app/health
```

✅ Should return:

```json
{ "status": "ok" }
```

### Test Frontend

Visit your frontend URL:

```
https://echo-frontend-production-xxxx.up.railway.app
```

✅ Should show Echo login/signup page

### Test Registration

1. Click **Sign Up** on frontend
2. Create a test account
3. ✅ Should successfully create account and log you in

### Check Logs (if issues)

**Backend logs:**

1. Backend service → **Deployments** tab
2. Click latest deployment
3. Click **View Logs**
4. Look for:
   ```
   Prisma schema loaded
   Application is running on port 4000
   ```

**Frontend logs:**

1. Frontend service → **Deployments** tab
2. Click latest deployment
3. Click **View Logs**
4. Look for:
   ```
   ready - started server on 0.0.0.0:3000
   ```

---

## 🎯 Quick Reference

### Backend Variables

| Variable               | Value                                      | How to Get                  |
| ---------------------- | ------------------------------------------ | --------------------------- |
| `NODE_ENV`             | `production`                               | Type it                     |
| `PORT`                 | `4000`                                     | Type it                     |
| `DATABASE_URL`         | `${{Postgres.DATABASE_URL}}`               | Reference                   |
| `NEXTAUTH_SECRET`      | Random 32-char hex                         | `openssl rand -hex 32`      |
| `FRONTEND_URL`         | `https://echo-frontend-xxx.up.railway.app` | From Step 4E                |
| `USE_LOCAL_STORAGE`    | `false`                                    | Type it (if using Supabase) |
| `SUPABASE_URL`         | `https://xxx.supabase.co`                  | From Supabase dashboard     |
| `SUPABASE_SERVICE_KEY` | `eyJ...`                                   | From Supabase dashboard     |
| `SUPABASE_BUCKET`      | `echo-uploads`                             | Type it                     |

### Frontend Variables

| Variable                  | Value                                     | How to Get        |
| ------------------------- | ----------------------------------------- | ----------------- |
| `NODE_ENV`                | `production`                              | Type it           |
| `NEXTAUTH_SECRET`         | Same as backend                           | Copy from backend |
| `NEXTAUTH_URL`            | `https://${{RAILWAY_PUBLIC_DOMAIN}}`      | Reference         |
| `BACKEND_URL`             | `https://echo-backend-xxx.up.railway.app` | From Step 3E      |
| `NEXT_PUBLIC_BACKEND_URL` | `https://echo-backend-xxx.up.railway.app` | From Step 3E      |

---

## 🐛 Troubleshooting

### Build fails with "Invalid URL"

✅ **Fixed!** Latest code handles missing variables gracefully

### Backend can't connect to database

- Check `DATABASE_URL` is set to `${{Postgres.DATABASE_URL}}`
- Ensure PostgreSQL service is running (green checkmark)

### Frontend shows "Network Error"

- Check `NEXT_PUBLIC_BACKEND_URL` is set correctly
- Verify backend URL is accessible (test `/health` endpoint)
- Ensure no trailing slashes in URLs

### CORS errors

- Make sure `FRONTEND_URL` in backend matches your actual frontend domain
- Check there are no typos in the URLs

### 401 Unauthorized errors

- Ensure `NEXTAUTH_SECRET` is identical in both services
- Check it's the same value, not just similar

### Build succeeds but app doesn't work

- Check both services are deployed (green checkmarks)
- Verify environment variables are saved (not just typed)
- Restart both services: Settings → Restart

---

## 💰 Cost Monitoring

Railway free tier includes **$5 credit/month**:

### View Usage

1. Project dashboard
2. Click **Usage** tab
3. See current month's usage

### Typical Costs

- Backend: ~$3-4/month
- Frontend: ~$1-2/month
- PostgreSQL: ~$1/month
- **Total**: ~$5-7/month (first $5 free!)

### If You Exceed $5

1. Add payment method in Settings
2. Pay only for overage
3. Or optimize:
   - Move frontend to Vercel (free)
   - Keep only backend on Railway

---

## 🔄 Updating Your App

When you push to GitHub:

1. Git push to develop branch
2. Railway auto-detects changes
3. Automatically redeploys affected services
4. Check **Deployments** tab to see progress

---

## 🎉 You're Done!

Your Echo app is now live at:

- **Frontend**: `https://echo-frontend-production-xxxx.up.railway.app`
- **Backend**: `https://echo-backend-production-xxxx.up.railway.app`

Share your frontend URL with friends to try it out!

---

## 📚 Next Steps

- [ ] Set up custom domain (Settings → Networking)
- [ ] Configure OAuth providers (Google/GitHub)
- [ ] Set up Supabase for file storage
- [ ] Monitor usage and costs
- [ ] Test all features (chat, voice, file uploads)

Need help? Check Railway logs or create an issue in the repo!
