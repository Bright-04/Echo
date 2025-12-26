# 🚂 Railway Deployment Guide (Recommended)

## Why Railway for Echo?

✅ **Best for monorepos** - Detects backend/frontend automatically  
✅ **$5 free credit/month** - Enough for small-medium traffic  
✅ **No cold starts** - Services don't sleep  
✅ **PostgreSQL included** - Built-in database  
✅ **Easy environment variables** - Shared across services  
✅ **GitHub integration** - Auto-deploy on push

---

## Prerequisites

- GitHub account with Echo repo pushed
- Railway account (sign up with GitHub)
- 5 minutes ⏱️

---

## Quick Start (Fastest Way)

### 1. Sign Up & Create Project

1. Go to [railway.app](https://railway.app)
2. Click **Login with GitHub**
3. Click **New Project**
4. Select **Deploy from GitHub repo**
5. Choose your `Echo` repository

### 2. Add PostgreSQL Database

1. In your project, click **New**
2. Select **Database** → **PostgreSQL**
3. Railway will create a database and expose `DATABASE_URL`

### 3. Deploy Backend Service

1. Click **New** → **GitHub Repo** (select Echo repo again)
2. Configure:
   - **Service Name**: `backend`
   - **Root Directory**: `backend`
   - **Build Command**: (auto-detected)
     ```bash
     npm install && npx prisma generate && npx prisma migrate deploy
     ```
   - **Start Command**: (auto-detected)
     ```bash
     npm run start
     ```

3. **Environment Variables** (click Variables tab):

   ```bash
   NODE_ENV=production
   PORT=4000

   # Auto-filled by Railway when you reference PostgreSQL
   DATABASE_URL=${{Postgres.DATABASE_URL}}

   # Generate: openssl rand -hex 32
   NEXTAUTH_SECRET=your-random-32-char-secret

   # Will update after frontend deploy
   FRONTEND_URL=${{frontend.RAILWAY_PUBLIC_DOMAIN}}

   # Supabase Storage (optional, or use Railway volumes)
   USE_LOCAL_STORAGE=false
   SUPABASE_URL=https://xxxxx.supabase.co
   SUPABASE_SERVICE_KEY=your-service-key
   SUPABASE_BUCKET=echo-uploads
   ```

4. Click **Deploy**

### 4. Deploy Frontend Service

1. Click **New** → **GitHub Repo** (select Echo repo again)
2. Configure:
   - **Service Name**: `frontend`
   - **Root Directory**: `frontend`
   - **Build Command**: (auto-detected)
     ```bash
     npm install && npm run build
     ```
   - **Start Command**: (auto-detected)
     ```bash
     npm run start
     ```
   - **IMPORTANT**: Set environment variables BEFORE deploying (Next.js needs them during build)

3. **Environment Variables**:

   ```bash
   NODE_ENV=production

   # Must match backend
   NEXTAUTH_SECRET=${{backend.NEXTAUTH_SECRET}}

   # Railway auto-generates public URLs
   NEXTAUTH_URL=https://${{RAILWAY_PUBLIC_DOMAIN}}
   BACKEND_URL=https://${{backend.RAILWAY_PUBLIC_DOMAIN}}
   NEXT_PUBLIC_BACKEND_URL=https://${{backend.RAILWAY_PUBLIC_DOMAIN}}

   # Optional OAuth
   GOOGLE_CLIENT_ID=your-google-id
   GOOGLE_CLIENT_SECRET=your-google-secret
   GITHUB_ID=your-github-id
   GITHUB_SECRET=your-github-secret
   ```

4. Click **Deploy**

### 5. Generate Public URLs

1. Go to **backend** service → **Settings** → **Networking**
2. Click **Generate Domain**
3. Copy the URL (e.g., `backend-production-xxxx.up.railway.app`)

4. Go to **frontend** service → **Settings** → **Networking**
5. Click **Generate Domain**
6. Copy the URL (e.g., `frontend-production-xxxx.up.railway.app`)

### 6. Update Environment Variables

Update backend's `FRONTEND_URL`:

1. Backend service → Variables
2. Edit `FRONTEND_URL` to your frontend's Railway domain

Update frontend's OAuth redirect URLs (if using):

- Google Cloud Console
- GitHub OAuth Apps
- Set callback to: `https://frontend-production-xxxx.up.railway.app/api/auth/callback/[provider]`

---

## Using Railway CLI (Advanced)

### Install Railway CLI

```bash
npm install -g @railway/cli
# or
brew install railway
```

### Deploy from Terminal

```bash
# Login
railway login

# Link to project
railway link

# Deploy backend
cd backend
railway up

# Deploy frontend
cd ../frontend
railway up

# View logs
railway logs
```

---

## Environment Variables Reference

### Backend Service

| Variable               | Example                               | Required | Notes                                |
| ---------------------- | ------------------------------------- | -------- | ------------------------------------ |
| `NODE_ENV`             | `production`                          | ✅       | Set to production                    |
| `PORT`                 | `4000`                                | ✅       | Railway auto-assigns                 |
| `DATABASE_URL`         | `${{Postgres.DATABASE_URL}}`          | ✅       | Auto-filled from PostgreSQL service  |
| `NEXTAUTH_SECRET`      | `abc123...`                           | ✅       | Generate with `openssl rand -hex 32` |
| `FRONTEND_URL`         | `${{frontend.RAILWAY_PUBLIC_DOMAIN}}` | ✅       | Reference frontend service           |
| `USE_LOCAL_STORAGE`    | `false`                               | ❌       | Set to `false` for Supabase Storage  |
| `SUPABASE_URL`         | `https://xxx.supabase.co`             | ❌       | If using Supabase Storage            |
| `SUPABASE_SERVICE_KEY` | `eyJ...`                              | ❌       | If using Supabase Storage            |
| `SUPABASE_BUCKET`      | `echo-uploads`                        | ❌       | If using Supabase Storage            |

### Frontend Service

| Variable                  | Example                                      | Required | Notes                     |
| ------------------------- | -------------------------------------------- | -------- | ------------------------- |
| `NODE_ENV`                | `production`                                 | ✅       | Set to production         |
| `NEXTAUTH_SECRET`         | `${{backend.NEXTAUTH_SECRET}}`               | ✅       | Must match backend!       |
| `NEXTAUTH_URL`            | `https://${{RAILWAY_PUBLIC_DOMAIN}}`         | ✅       | Your frontend URL         |
| `BACKEND_URL`             | `https://${{backend.RAILWAY_PUBLIC_DOMAIN}}` | ✅       | For SSR requests          |
| `NEXT_PUBLIC_BACKEND_URL` | `https://${{backend.RAILWAY_PUBLIC_DOMAIN}}` | ✅       | For client-side/WebSocket |
| `GOOGLE_CLIENT_ID`        | `...`                                        | ❌       | If using Google OAuth     |
| `GOOGLE_CLIENT_SECRET`    | `...`                                        | ❌       | If using Google OAuth     |
| `GITHUB_ID`               | `...`                                        | ❌       | If using GitHub OAuth     |
| `GITHUB_SECRET`           | `...`                                        | ❌       | If using GitHub OAuth     |

---

## Storage Options

### Option 1: Supabase Storage (Recommended)

- 1GB free storage
- Set `USE_LOCAL_STORAGE=false`
- Add Supabase env vars
- See `DEPLOYMENT.md` for Supabase setup

### Option 2: Railway Volumes

- Persistent disk storage
- Better for private files
- More expensive ($0.25/GB/month after free credit)

To add volume:

1. Backend service → **Data** → **New Volume**
2. Mount path: `/app/uploads`
3. Set `USE_LOCAL_STORAGE=true`

---

## Cost Breakdown

### Free Tier ($5 credit)

- **Execution time**: $0.000463/min
- **RAM**: $0.000231/GB/min
- **CPU**: $0.000463/vCPU/min

**Typical monthly cost for Echo:**

- Backend: ~$3-4
- Frontend: ~$1-2
- PostgreSQL: ~$1
- **Total**: ~$5-7/month (first $5 free!)

### If you exceed $5:

- Add payment method (usage-based)
- Or optimize:
  - Use Vercel for frontend (free)
  - Keep backend + DB on Railway (~$4)

---

## Troubleshooting

### Build Fails

**Backend - Prisma errors:**

```bash
# Ensure build command includes:
npm install && npx prisma generate && npx prisma migrate deploy
```

**Frontend - Missing env vars during build:**

- Ensure `NEXT_PUBLIC_*` vars are set
- Check backend URL is accessible

### Database Connection Failed

**Check:**

1. PostgreSQL service is running (green status)
2. `DATABASE_URL` is correctly referenced: `${{Postgres.DATABASE_URL}}`
3. Migrations ran successfully (check deploy logs)

### WebSocket Connection Failed

**Check:**

1. `NEXT_PUBLIC_BACKEND_URL` uses `https://` not `wss://`
2. Backend service has public domain generated
3. CORS is configured for frontend domain

### Out of Free Credit

**Options:**

1. **Add payment method** - Pay only for usage over $5
2. **Optimize costs**:
   - Move frontend to Vercel (free)
   - Use Supabase instead of Railway PostgreSQL (free)
   - Scale down backend resources
3. **Switch to Fly.io** - Different free tier structure

---

## Monitoring & Logs

### View Logs

```bash
# Via CLI
railway logs

# Or in dashboard
Service → Deployments → Click deployment → Logs
```

### Metrics

- Dashboard → Service → Metrics
- See CPU, RAM, Network usage
- Monitor costs in real-time

### Set Up Alerts

1. Project Settings → Notifications
2. Add webhook or email
3. Alert on deployment failures or high usage

---

## Custom Domains (Optional)

### Add Custom Domain

1. Service → Settings → Networking
2. Click **Custom Domain**
3. Add your domain (e.g., `echo.yourdomain.com`)
4. Update DNS:
   ```
   CNAME echo -> [railway-domain]
   ```
5. SSL automatically provisioned

### Update Environment Variables

Update OAuth redirect URLs and `NEXTAUTH_URL` to use custom domain

---

## Comparison: Railway vs Others

| Feature              | Railway           | Render         | Fly.io          | Vercel + Supabase |
| -------------------- | ----------------- | -------------- | --------------- | ----------------- |
| **Free Tier**        | $5 credit         | 750hrs total   | 3 VMs           | Unlimited         |
| **Cold Starts**      | ❌ None           | ✅ Yes (15min) | ❌ None         | ❌ None           |
| **Monorepo Support** | ✅ Excellent      | ⚠️ OK          | ⚠️ Manual       | ⚠️ Split setup    |
| **PostgreSQL**       | ✅ Built-in       | 💰 Paid only   | ✅ Free 3GB     | ✅ Supabase 500MB |
| **WebSockets**       | ✅ Yes            | ✅ Yes         | ✅ Yes          | ⚠️ Limited        |
| **Deployment**       | ✅ Easy           | ✅ Easy        | ⚠️ CLI-heavy    | ✅ Easy           |
| **Best For**         | Small-medium apps | Side projects  | Production apps | Serverless apps   |

---

## Migration from Render

If you started with Render:

1. **Export database** from Render
2. **Import to Railway PostgreSQL**:
   ```bash
   railway run psql $DATABASE_URL < dump.sql
   ```
3. **Update environment variables**
4. **Test thoroughly** before switching DNS

---

## Next Steps

1. ✅ Deploy backend + frontend + database
2. ✅ Generate public domains
3. ✅ Test registration & login
4. ✅ Test file uploads (Supabase)
5. ✅ Test real-time chat (WebSockets)
6. ✅ Set up OAuth (optional)
7. ✅ Add custom domain (optional)
8. ✅ Monitor usage & costs

---

## Support

- **Railway Docs**: [docs.railway.app](https://docs.railway.app)
- **Discord**: [railway.app/discord](https://railway.app/discord)
- **Status**: [status.railway.app](https://status.railway.app)

Happy deploying! 🚂
