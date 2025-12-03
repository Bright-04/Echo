# Echo

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20.x-green)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15.x-black)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-10.x-red)](https://nestjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue)](https://www.typescriptlang.org/)

> _"Real-time collaboration shouldn't feel like work."_

---

## 💭 The Problem

Ever tried building a Discord-like platform from scratch? You quickly realize it's not just about sending messages. It's about authentication that doesn't leak user IDs, real-time connections that don't randomly disconnect, a database schema that actually makes sense, tests that don't timeout randomly, and a development environment where backend and frontend actually talk to each other without CORS nightmares.

Oh, and you want to sign up new users without manually seeding the database? Good luck with that.

The truth is, most tutorial projects gloss over the hard parts. They show you the happy path, but real production apps need:

- **Proper authentication** where usernames display correctly (not user IDs like `cmiq9pgha0000111zmul6wqp7`)
- **Environment consistency** between Docker containers and local development
- **Error handling** that actually helps users (and developers) understand what went wrong
- **Type safety** that catches bugs before they ship
- **A signup flow** that works without manual database seeding
- **Custom auth pages** that match your brand, not generic `/api/auth/signin` forms

---

## 🌟 Why Echo Exists

Echo started as a learning project—a way to understand how Discord-scale platforms really work. But it evolved into something more: a reference implementation showing how to build a production-ready communication platform with modern tooling.

This isn't just another "build a chat app" tutorial. Echo is:

- **Battle-tested**: I've hit every edge case you can imagine (and many you can't)
- **Opinionated**: Strong conventions that prevent common mistakes
- **Documented**: Real problems and real solutions, not just the happy path
- **Developer-friendly**: Automated quality checks, comprehensive error messages, and a development environment that just works

The goal? Build a platform where teams can collaborate in real-time, with server-based organization, channel-based conversations, and seamless authentication—all while maintaining clean architecture and developer sanity.

---

## 🎨 How It Works

### The Big Picture

Imagine a world where your frontend, backend, and database actually understand each other. Where authentication "just works." Where deploying means `docker-compose up` and everything starts in the right order with health checks that actually check health.

That's Echo.

**The Frontend**: A sleek Next.js 15 application with custom-branded auth pages (goodbye generic `/api/auth/signin`!), real-time channel navigation, and a UI that looks good without sacrificing accessibility. Built with Tailwind and shadcn/ui, it's fast, responsive, and type-safe from route to component.

**The Backend**: NestJS powering a robust REST API with JWT authentication that actually includes user details in responses (so you see "admin" instead of `cmiq...`). Prisma ORM handles the database with relations that make sense, and the whole thing is wrapped in comprehensive Jest tests.

**The Glue**: A shared TypeScript workspace means your frontend and backend speak the same language—literally. Type definitions, utility functions, and validation schemas are shared across the entire stack. Change a type once, TypeScript catches mismatches everywhere.

**The DevEx**: Docker Compose orchestrates everything. ESLint and Prettier keep code consistent. Husky hooks catch mistakes before they're committed. Conventional commits keep history readable. And when something breaks? Error messages actually tell you what went wrong and how to fix it.

### Real Features, Real Fast

I didn't just scaffold this - I built it:

#### Authentication That Works

- Custom signin/signup pages with ECHO branding (purple gradients, glass morphism, the works)
- NextAuth.js handles sessions with both OAuth (Google/GitHub) and username/password credentials
- JWT tokens with proper user info (username, email, isAdmin flag) stored in session
- Backend validates tokens and enforces role-based access control
- Sign up creates new users without manual DB seeding
- Auto-login after signup with redirect to channels

#### Server & Channel Organization

- Create servers and invite members via secure links
- Organize conversations into channels (text, voice planned)
- Sidebar navigation with active state highlighting
- Server membership roles: Owner, Admin, Member
- Permission guards prevent unauthorized access

#### Real-Time Messaging

- WebSocket connections with Socket.IO
- Join channels and send messages instantly
- Messages display author names (not IDs!) with timestamps
- Connection status indicators
- Automatic reconnection on network hiccups

#### Developer Experience

- Monorepo structure with npm workspaces
- Hot reload for both frontend and backend
- Comprehensive error messages with retry logic
- Health check endpoints for monitoring
- Docker containerization with health checks
- Automated code quality enforcement
- 65/65 backend tests passing (and they don't timeout!)

---

## 🛠️ The Tech Stack

I picked tools that don't fight each other:

**Frontend**: Next.js 15 (App Router) • React 18 • TypeScript 5 • Tailwind CSS • shadcn/ui • Radix UI • NextAuth.js • Socket.IO client

**Backend**: NestJS 10 • Passport-JWT • Prisma ORM • bcrypt • Socket.IO server • @nestjs/config • Joi validation

**Database**: PostgreSQL (production) • SQLite (local dev) • Prisma migrations

**DevOps**: Docker & Docker Compose • ESLint • Prettier • Husky • lint-staged • commitlint • GitHub Actions

**Testing**: Jest • ts-jest • Supertest • @nestjs/testing

### Architecture in Plain English

Three workspaces, one monorepo:

```text
┌─────────────────────────────────────────────┐
│              Echo Monorepo                  │
│                                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │ Frontend │  │ Backend  │  │  Shared  │   │
│  │ (3000)   │←→│ (4000)   │←→│  Types   │   │
│  └──────────┘  └──────────┘  └──────────┘   │
│        │              │                     │
│        └──────┬───────┘                     │
│               │                             │
│      ┌────────▼─────────┐                   │
│      │   PostgreSQL     │                   │
│      │     (5432)       │                   │
│      └──────────────────┘                   │
└─────────────────────────────────────────────┘
```

Frontend talks to backend via REST API and WebSocket. Backend talks to database via Prisma. Shared workspace keeps TypeScript types in sync. Docker Compose runs everything with one command.

---

## 📁 What's Inside

The monorepo keeps everything organized and typesafe:

```text
Echo/
├── frontend/              # Next.js 15 with custom auth
│   ├── app/
│   │   ├── signin/       # Custom signin page (purple gradient, glass morphism)
│   │   ├── signup/       # Registration with validation
│   │   ├── channels/[id] # Real-time chat with author names
│   │   └── api/auth/     # NextAuth.js handlers
│   ├── components/
│   │   ├── Sidebar.tsx   # Navigation with profile
│   │   └── ui/           # shadcn/ui primitives
│   ├── lib/
│   │   ├── auth.ts       # NextAuth config (pages, callbacks)
│   │   ├── apiClient.ts  # Backend API client
│   │   └── useJwt.ts     # JWT helpers
│   ├── public/
│   │   └── grid.svg      # Auth page background pattern
│   └── Dockerfile
│
├── backend/              # NestJS REST + WebSocket API
│   ├── src/
│   │   ├── auth/         # Login (200 OK), register (201 Created)
│   │   ├── users/        # createWithPassword (bcrypt)
│   │   ├── messages/     # Includes author relation
│   │   ├── channels/     # Channel CRUD
│   │   ├── servers/      # Server management
│   │   ├── realtime/     # Socket.IO gateway
│   │   └── prisma/       # Database service
│   ├── prisma/
│   │   ├── schema.prisma # User ↔ Message author relation
│   │   └── migrations/   # Database history
│   ├── scripts/
│   │   ├── create-admin.mjs    # Seed admin user
│   │   └── test-register.mjs   # Test registration
│   └── test/             # 65/65 tests passing
│
├── shared/               # Shared types & utilities
│   ├── types/
│   │   └── index.ts      # User, Message, Channel, Server
│   └── utils/
│       └── index.ts      # formatDate, validation
│
├── infra/
│   └── docker-compose.yml # Backend, frontend, PostgreSQL
│
├── docs/
│   └── OAUTH.md          # OAuth setup (if you need it)
│
├── .husky/               # Git hooks (pre-commit lint)
└── devlog.md             # Development history
```

npm workspaces keep everything in sync—import shared types anywhere without manual copying.

---

## 🚀 Getting Started

### What You Need

- Node.js 20.x or later
- npm 10.x
- Docker + Docker Compose (easiest path)
- Git

### Installation

Clone and install:

```bash
git clone https://github.com/Bright-04/Echo.git
cd Echo
npm install  # Installs all workspace dependencies
```

### Environment Setup

**Backend** (`backend/.env`):

```env
DATABASE_URL="file:./dev.db"           # SQLite for dev, PostgreSQL for prod
JWT_SECRET="your-secret-key"           # Change in production!
PORT=4000
```

**Frontend** (`frontend/.env.local`):

```env
# Backend connection
NEXT_PUBLIC_BACKEND_URL=http://localhost:4000  # Client-side API calls
BACKEND_URL=http://localhost:4000              # Server-side API calls

# NextAuth (required)
NEXTAUTH_SECRET="generate-with-openssl"        # openssl rand -base64 32
NEXTAUTH_URL=http://localhost:3000

# OAuth (optional)
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
GITHUB_ID="your-github-id"
GITHUB_SECRET="your-github-secret"
```

**Why two BACKEND_URL variables?** Next.js separates client-side (browser) and server-side (Node) code. `NEXT_PUBLIC_*` variables are exposed to the browser, while `BACKEND_URL` stays server-only.

### Running with Docker (Recommended)

One command runs everything:

```bash
cd infra
docker-compose up -d
```

This launches the frontend on port 3000, backend on port 4000, and PostgreSQL on port 5432. Access the frontend at `http://localhost:3000`.

### Health Checks

Both frontend and backend expose health check endpoints for monitoring:

- **Frontend Health**: `http://localhost:3000/api/health`
  - Returns frontend status, uptime, environment, and backend connectivity
  - HTTP 200 if backend is reachable, 503 if backend is unreachable
- **Backend Health**: `http://localhost:4000/health`
  - Returns backend status and uptime

The frontend health endpoint automatically checks backend connectivity and reports comprehensive system status.

### Running without Docker

Start the backend development server:

```bash
cd backend
npm run dev
```

Or run manually:

```bash
# Backend
cd backend
npm run prisma:generate  # Generate Prisma client
npm run dev              # Start on :4000

# Frontend (separate terminal)
cd frontend
npm run dev              # Start on :3000
```

Create an admin user:

```bash
cd backend
node scripts/create-admin.mjs
# Username: admin
# Password: admin
```

Visit `http://localhost:3000`, click "Sign In", and use the admin credentials.

---

## ✨ What's Working

### Custom Authentication Pages

I ditched the default NextAuth pages and built our own:

- **Sign In** (`/signin`): Purple gradient background, glass morphism card, ECHO logo
- **Sign Up** (`/signup`): Matching design with username, email, name, password fields
- **Validation**: Frontend checks (email format, password length); backend checks (duplicate username/email)
- **Auto-login**: After registration, you're signed in and redirected to `/channels`
- **Status Codes**: Login returns 200 OK, register returns 201 Created (semantically correct)

### Session Management

NextAuth.js handles sessions with custom callbacks:

- JWT includes `username` and `isAdmin` (not just email)
- Session object exposes these fields to the frontend
- Sidebar displays username or email when authenticated
- Sign-out button uses custom `/signin` page (not NextAuth defaults)

### Real-Time Chat

- Socket.IO connects frontend to backend
- Messages display **author names** (not user IDs like before)
- Backend includes author relation: `author { id, name, username, email }`
- Frontend shows `author.name || author.username || author.email`

### Server & Channel Navigation

- Create servers, invite members, assign roles
- Channels are organized under servers
- Active channel highlighted with accent border
- Sidebar shows all joined servers

### Type Safety

- Shared TypeScript types (`shared/types`) keep frontend and backend in sync
- No manual copying—import types directly from `@echo/shared`
- Prisma generates types from `schema.prisma`

### DevEx Quality of Life

- Hot reload on code changes (frontend and backend)
- ESLint + Prettier enforce style (no unused imports, no `any` types)
- Husky runs pre-commit checks
- 65/65 backend tests passing (Jest + Supertest)

---

## 💻 Development Workflow

### Code Quality

Husky + ESLint + Prettier run on every commit:

```bash
npm run format          # Prettier formats everything
npm run lint            # ESLint catches errors
npm run lint -- --fix   # Auto-fix what's fixable
```

Pre-commit hooks prevent messy code from sneaking in.

### Commit Messages

I use [Conventional Commits](https://www.conventionalcommits.org/):

```text
feat(auth): add signup with bcrypt password hashing
fix(messages): include author relation to show names
docs(readme): rewrite in narrative style
chore(deps): upgrade Prisma to 5.x
test(auth): verify register returns 201 Created
```

Husky validates commit messages—no `git commit -m "fixed stuff"` allowed.

### Testing

Backend has 65 passing tests (Jest + Supertest):

```bash
cd backend
npm test                 # Run all tests
npm run test -- --watch  # Watch mode for TDD
```

Tests cover auth guards, Prisma integration, user endpoints, channel/message CRUD, and WebSocket gateway.

### Building for Production

Build optimized artifacts:

```bash
# Frontend
cd frontend
npm run build  # Next.js static optimization
npm start      # Production server

# Backend
cd backend
npm run build  # TypeScript → JavaScript
npm start      # NestJS production mode
```

---

## 🚢 Deployment

Echo is Docker-ready and CI/CD-friendly:

- **Frontend**: Deploy to Vercel (zero config with Next.js 15)
- **Backend**: Deploy to Railway, Fly.io, or any container platform
- **Database**: Use Neon, Supabase, or managed PostgreSQL
- **CI/CD**: GitHub Actions runs lint + tests on every push

The Docker setup mirrors production—what works locally works in prod.

---

## 🔧 Troubleshooting

### "Failed to fetch" or network errors

Check backend health:

```bash
curl http://localhost:4000/health
```

Verify `NEXT_PUBLIC_BACKEND_URL` in `frontend/.env.local` matches your backend. Check browser console for CORS errors.

### "Unauthorized" errors (401)

1. Visit `/api/auth/token` in browser—should return `{"ok":true,"token":"eyJ..."}`
2. If `{"ok":false,"token":null}`, sign in again
3. Verify `NEXTAUTH_SECRET` matches in both frontend and backend `.env` files
4. Clear cookies and restart servers

### Messages show user IDs instead of names

This was a bug—fixed by adding author relation in Prisma:

```prisma
model Message {
  author   User?   @relation("MessageAuthor", ...)
  authorId String?
}
```

After schema change, run `npx prisma generate` in backend container and restart.

### Sign-in button does nothing

- Check NextAuth pages config in `frontend/lib/auth.ts` (should have `signIn: '/signin'`)
- Clear browser cache for localhost
- Look for JS errors in console

### WebSocket not connecting

- Sign in first (WebSocket requires auth)
- Check JWT token at `/api/auth/token`
- Verify `NEXTAUTH_SECRET` set in both frontend and backend

### Database connection errors

```bash
docker ps  # PostgreSQL should be running
cd backend
npm run prisma:migrate:dev  # Apply migrations
```

Check `DATABASE_URL` in `backend/.env`.

### Build fails with TypeScript errors

```bash
npm install  # From monorepo root
cd frontend && rm -rf .next  # Clear Next.js cache
```

Verify shared types are installed: `npm install` in `shared/` workspace.

---

## 🤝 Contributing

Pull requests welcome! Here's the flow:

1. Fork the repo and create a branch from `main`
2. Make your changes (follow ESLint/Prettier rules)
3. Write tests if adding features
4. Commit with conventional format: `feat(scope): description`
5. Open a PR with clear description

Before submitting:

- Run `npm run lint -- --fix` and `npm run format`
- Verify `npm test` passes in backend
- Test locally with Docker

I value:

- TypeScript strict mode (no `any` types)
- Meaningful commit messages (explain "why", not just "what")
- Tests for new features
- Documentation updates

---

## 📄 License

MIT License - see [LICENSE](./LICENSE) for details.

Copyright © 2025 Bright (Nguyễn Nhật Quang)

---

## 🙏 Thanks

Built with open-source tools I love:

- Next.js team for App Router and RSC
- shadcn for beautiful, accessible components
- NestJS contributors for solid backend architecture
- Prisma for making databases less painful
- Vercel for deployment that just works

---

_Built with ❤️ by [Bright-04](https://github.com/Bright-04)_
