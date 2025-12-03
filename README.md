# Echo

> **A full-stack, real-time collaboration platform inspired by Discord**  
> Built with Next.js 15, NestJS, TypeScript, and a modern monorepo architecture

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20.x-green)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15.x-black)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-10.x-red)](https://nestjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue)](https://www.typescriptlang.org/)

Echo is a modern communication platform built for real-time collaboration. The project embraces a carefully crafted monorepo architecture, featuring a Next.js 15 frontend with sophisticated UI components, a NestJS backend with JWT authentication, and a comprehensive development infrastructure including Docker containerization and automated code quality enforcement.

---

## 📋 Table of Contents

- [Current Implementation](#-current-implementation)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Development Workflow](#-development-workflow)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🎯 Current Implementation

Echo has evolved from foundational scaffolding into a working full-stack application. The infrastructure is production-ready, the frontend demonstrates modern React patterns, and the backend delivers secure API endpoints with JWT-based authentication.

### **Foundation & Infrastructure**

The project is built on a robust monorepo structure, orchestrated through npm workspaces. This architecture enables seamless code sharing between frontend, backend, and shared utilities while maintaining clear separation of concerns. Docker Compose provides a containerized development environment, ensuring consistency across different development machines. The codebase enforces high standards through ESLint, Prettier, Husky git hooks, lint-staged, and commitlint — formatting code and validating commit messages before they reach the repository.

### **Frontend Experience**

The frontend leverages Next.js 15's App Router for optimal performance and developer experience. TypeScript provides comprehensive type safety throughout the application. Tailwind CSS enables rapid UI development with a utility-first approach, while shadcn/ui components built on Radix UI primitives deliver accessible, composable interface elements. NextAuth.js integration provides OAuth capabilities, with token management utilities ready for secure communication with the backend. The development environment features hot module replacement, immediate error feedback, and integrated linting. Notable recent additions include a `Sidebar` component (`frontend/components/Sidebar.tsx`) for server and channel navigation.

### **Backend Services**

The backend runs on NestJS, a progressive Node.js framework that brings structure and scalability to the API layer. JWT authentication is implemented using Passport strategies, with environment-based configuration managed via `@nestjs/config` and Joi validation. Prisma ORM provides type-safe database access with SQLite for local development and PostgreSQL support for production. The backend includes a comprehensive Jest test suite; current local runs show backend tests passing.

### **Shared Resources**

A dedicated shared workspace contains common TypeScript interfaces (User, Message, Channel, Server) and utility functions for date formatting, email validation, and text manipulation. This code is importable by both frontend and backend, ensuring consistency across the entire application stack.

---

## 🏗️ Architecture

The application follows a clean three-tier monorepo architecture. The frontend workspace delivers the user interface through Next.js 15 and React 18, styled with Tailwind CSS and enhanced by shadcn/ui components. The backend workspace provides RESTful APIs via NestJS with Passport-JWT authentication, Prisma ORM for database operations, and comprehensive Jest-based testing. The shared workspace contains TypeScript type definitions and utility functions used throughout the codebase. All services are containerized using Docker and orchestrated through Docker Compose, creating a consistent development environment that mirrors production deployment.

```text
┌────────────────────────────────────────────────────────┐
│                    Echo Monorepo                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │   Frontend   │  │   Backend    │  │    Shared    │  │
│  │  Next.js 15  │  │   NestJS 10  │  │ Types/Utils  │  │
│  │  NextAuth.js │  │  Passport-JWT│  │  TypeScript  │  │
│  │  Tailwind    │  │  Prisma ORM  │  │  Utilities   │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
│  ┌──────────────────────────────────────────────────┐  │
│  │              Docker Compose Stack                │  │
│  │  • Frontend Container (port 3000)                │  │
│  │  • Backend Container (port 4000)                 │  │
│  │  • PostgreSQL Container (port 5432)              │  │
│  └──────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────┘
```

The entire development pipeline is automated: ESLint and Prettier enforce code style, Husky git hooks run checks before commits, commitlint validates commit messages follow conventional standards, and GitHub Actions executes CI pipelines on every push.

---

## 🛠️ Technology Stack

**Frontend Layer**  
Next.js 15 with App Router • React 18 • TypeScript 5 • Tailwind CSS • shadcn/ui • Radix UI • NextAuth.js

**Backend Layer**  
NestJS 10 • Passport-JWT • Prisma ORM • SQLite (dev) • PostgreSQL (prod) • @nestjs/config • Joi validation

**Development Infrastructure**  
Docker & Docker Compose • ESLint • Prettier • Husky • lint-staged • commitlint • GitHub Actions

**Testing & Quality**  
Jest • ts-jest • Supertest • @nestjs/testing • Conventional Commits

**Future Integrations**  
Socket.IO for real-time messaging • WebRTC for voice/video • OpenAI/Gemini APIs for AI features • Playwright for E2E testing

---

## 📁 Project Structure

```text
Echo/
├── frontend/              # Next.js 15 frontend application
│   ├── app/              # App Router pages, layouts, API routes
│   │   ├── api/auth/     # NextAuth.js authentication endpoints
│   │   ├── signin/       # Sign-in page
│   │   └── ...           # Additional pages and layouts
│   ├── components/       # React components (shadcn/ui)
│   │   └── ui/           # UI primitives (Button, etc.)
│   ├── lib/              # Frontend utilities and configuration
│   │   ├── auth.ts       # NextAuth configuration
│   │   ├── apiClient.ts  # Backend API client
│   │   └── useJwt.ts     # JWT token management
│   ├── scripts/          # Build and validation scripts
│   ├── Dockerfile        # Frontend container image
│   └── package.json
│
├── backend/              # NestJS API backend
│   ├── src/
│   │   ├── auth/         # JWT authentication (Passport strategy)
│   │   ├── users/        # User management (controller, service, module)
│   │   ├── prisma/       # Prisma ORM integration
│   │   ├── config/       # Environment configuration
│   │   ├── main.ts       # Application entry point
│   │   └── app.module.ts # Root module
│   ├── prisma/
│   │   └── schema.prisma # Database schema (User model)
│   ├── test/             # Jest tests (unit, integration, e2e)
│   ├── scripts/          # Sanity checks and utilities
│   ├── Dockerfile        # Backend container image
│   └── package.json
│
├── shared/               # Shared TypeScript code
│   ├── types/            # Common interfaces (User, Message, Channel, Server)
│   ├── utils/            # Utility functions (formatDate, isValidEmail, truncate)
│   └── package.json
│
├── infra/
│   └── docker-compose.yml # Orchestrates frontend, backend, PostgreSQL
│
├── docs/
│   └── OAUTH.md          # OAuth implementation documentation
│
├── development-logs/     # Planning and architecture documents
│   ├── PLAN.md           # Development roadmap
│   └── STRUCTURE.md      # Technical architecture
│
├── .github/workflows/    # GitHub Actions CI/CD pipelines
├── .husky/               # Git hooks (pre-commit, commit-msg)
├── package.json          # Monorepo root configuration
└── devlog.md             # Comprehensive technical specification
```

The monorepo is orchestrated through npm workspaces, enabling seamless imports between packages. Frontend and backend each maintain independent configurations while sharing common TypeScript definitions and utilities from the shared workspace.

---

## 🚀 Getting Started

### Prerequisites

Node.js 20.x or later, npm 10.x or later, Docker with Docker Compose (recommended), and Git are required to run Echo locally.

### Quick Start

Clone the repository and navigate into the project directory:

```bash
git clone https://github.com/Bright-04/Echo.git
cd Echo
```

Install all workspace dependencies from the monorepo root:

```bash
npm install
```

Alternatively, install dependencies per workspace if needed:

```bash
cd frontend && npm install
cd ../backend && npm install
cd ../shared && npm install
```

### Environment Configuration

Backend configuration is managed through environment variables. Create a `.env` file in the backend directory:

```env
# backend/.env
DATABASE_URL="file:./dev.db"
JWT_SECRET="your-secret-key-change-in-production"
PORT=4000
```

Frontend environment variables are required for authentication and API communication. Create `frontend/.env.local`:

```env
# Frontend API Connection (Required)
NEXT_PUBLIC_BACKEND_URL=http://localhost:4000  # Backend API base URL (client-side, used by health check)
BACKEND_URL=http://localhost:4000              # Backend API (server-side)

# NextAuth.js Configuration (Required for Session Management)
NEXTAUTH_SECRET="your-nextauth-secret"         # Generate: openssl rand -base64 32
NEXTAUTH_URL=http://localhost:3000             # Frontend URL

# OAuth Providers (Optional - for social login)
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
GITHUB_ID="your-github-client-id"
GITHUB_SECRET="your-github-client-secret"
```

**Important Notes:**

- `NEXT_PUBLIC_BACKEND_URL` is used by client-side code (browser), while `BACKEND_URL` is for server-side API calls
- `NEXTAUTH_SECRET` is critical for session management - it signs and encrypts session tokens
- `NEXTAUTH_URL` should match your frontend deployment URL (change in production)
- OAuth providers are optional; you can use email/password authentication via the Credentials provider
- The sidebar displays real-time session status when authenticated

### Running with Docker

Start the complete stack using Docker Compose:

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
npm run prisma:generate
npm run dev
```

In a separate terminal, start the frontend:

```bash
cd frontend
npm run dev
```

Both services will run with hot module replacement, automatically reloading when code changes are detected.

---

## ✨ Features

### Authentication & Session Management

Echo provides a seamless authentication experience with NextAuth.js:

- **Session Display**: The sidebar shows your profile picture (or initials), name, and email
- **Online Status**: Green indicator dot shows you're currently authenticated and active
- **Quick Actions**:
  - Profile button to access account settings
  - Sign out button with destructive hover state for clear visual feedback
- **OAuth Support**: Sign in with Google, GitHub, or email credentials
- **JWT Tokens**: Secure token-based authentication with automatic refresh

The authentication state is persistent across page navigations and automatically refreshes when tokens expire.

### User Profile Management

Access your profile at `/profile` to manage your account settings. The profile page provides:

- **Avatar Display**: Profile picture placeholder with initials fallback (avatar upload coming soon)
- **Email Display**: Your registered email address (read-only)
- **Display Name**: Edit and save your display name
- **Member Since**: View your account creation date
- **Sign Out**: Quick access to sign out of your account

### Server & Channel Navigation

The application includes a comprehensive sidebar (`/components/Sidebar.tsx`) for navigating servers and channels:

- **Server List**: View all servers you've joined
- **Active State Highlighting**: Current server and channel are visually highlighted with color and border accents
- **Channel Organization**: Browse channels within each server
- **Quick Actions**: Create new channels directly from the sidebar
- **Browse Servers**: Discover and join new servers

The sidebar automatically detects your current location and highlights:

- Active server name in primary color with bold font
- Active channel with accent background and primary color left border

### Real-Time Communication

The platform supports real-time messaging through WebSocket connections:

- Join channels and participate in conversations
- Send and receive messages instantly
- Connection status indicators
- Typing indicators and presence awareness

### Loading States & Error Handling

The UI provides comprehensive feedback for all operations:

- **Loading Skeletons**: Shimmer effects while content loads
- **Error Alerts**: Clear error messages with retry buttons
- **Empty States**: Helpful guidance when content is missing
- **Toast Notifications**: Success/error feedback for actions
- **Automatic Retry**: Failed network requests retry with exponential backoff

---

## 💻 Development Workflow

### Code Quality Standards

Echo enforces consistent code quality through multiple automated layers. ESLint analyzes code for potential errors and style violations, while Prettier automatically formats code to match project conventions. Both tools run on every commit via Husky git hooks, preventing inconsistent code from entering the repository.

Run manual checks at any time:

```bash
npm run format      # Format all code with Prettier
npm run lint        # Check for linting issues
npm run lint -- --fix  # Auto-fix linting problems
```

### Commit Conventions

The project follows Conventional Commits, validated by commitlint on every commit. Commits must follow this format:

```text
<type>(<scope>): <subject>

Examples:
  feat(auth): implement JWT authentication with Passport
  fix(users): resolve duplicate email validation error
  docs(readme): update installation instructions
  chore(deps): upgrade NestJS to 10.3.0
  test(auth): add integration tests for protected routes
```

Husky enforces these rules through two git hooks: `pre-commit` runs lint-staged to format and lint changed files, while `commit-msg` validates the commit message structure. This automation ensures code quality without manual intervention.

### Testing

The backend includes comprehensive testing with Jest. Run the test suite:

```bash
cd backend
npm test              # Run all tests
npm run test -- --watch  # Run tests in watch mode
```

Current test coverage includes authentication guards, Prisma module integration, and user endpoint integration tests. Frontend testing infrastructure with Playwright for E2E tests is planned for future implementation.

### Production Builds

Build optimized production artifacts:

```bash
# Frontend
cd frontend
npm run build
npm start

# Backend
cd backend
npm run build
npm start
```

---

## 🚢 Deployment

The application is containerized and ready for deployment. Docker Compose orchestrates all services for local development, while individual Dockerfiles enable deployment to container platforms. GitHub Actions provides continuous integration, running linting and tests on every push and pull request.

### Deployment Targets

The frontend is optimized for deployment to Vercel with Next.js 15's built-in optimizations. The backend can be deployed to Railway, Fly.io, or any container platform supporting NestJS applications. PostgreSQL can be hosted on Neon, Supabase, or any managed Postgres service.

### CI/CD Pipeline

GitHub Actions workflows automatically validate code quality and run tests before merging. The pipeline ensures all changes meet project standards before they reach the main branch.

---

## 🔧 Troubleshooting

### Common Issues and Solutions

#### Problem: "Failed to fetch" or network errors

- Verify backend is running: `curl http://localhost:4000/health`
- Check `NEXT_PUBLIC_BACKEND_URL` in `frontend/.env.local` matches your backend URL
- Ensure no firewall is blocking ports 3000 (frontend) or 4000 (backend)
- Review browser console for CORS errors

#### Problem: WebSocket not connecting / "Disconnected" status

- Ensure you're signed in: WebSocket requires authentication
- Check JWT token is valid: visit `/api/auth/token` to verify token generation
- Verify `NEXTAUTH_SECRET` matches between frontend and backend `.env` files
- Check backend logs for WebSocket connection errors

#### Problem: Sign in button does nothing

- The app uses NextAuth.js - clicking "Sign In" should redirect to the authentication page
- If nothing happens, check browser console for JavaScript errors
- Verify NextAuth is properly configured in `frontend/lib/auth.ts`
- Try clearing browser cache and cookies for localhost

#### Problem: "Unauthorized" when accessing /servers page while logged in

This usually means the JWT token is not being generated or sent properly. Follow these debugging steps:

1. **Check Token Generation**:
   - Visit `/api/auth/token` in your browser
   - Should return `{"ok":true,"token":"eyJ..."}`
   - If you get `{"ok":false,"token":null}`, your **session is invalid** - sign in again
   - This is the most common cause of "Unauthorized" errors

2. **Verify Environment Variables**:
   - Check `NEXTAUTH_SECRET` is set in `frontend/.env.local`
   - Must be the same value in both frontend and backend `.env` files
   - Generate a new secret: `openssl rand -base64 32`

3. **Check Browser Console**:
   - Look for messages like "authFetch: No JWT token available"
   - Look for "authFetch: Request failed with 401" messages
   - These logs will help identify where the authentication is failing

4. **Test Backend Directly**:
   - Try `curl http://localhost:4000/servers` (should return 401)
   - Try with token: `curl -H "Authorization: Bearer YOUR_TOKEN" http://localhost:4000/servers`
   - This confirms the backend authentication is working

5. **Clear and Refresh**:
   - Sign out and sign back in to get a fresh session
   - Clear browser cookies for localhost
   - Restart both frontend and backend servers

#### Problem: Can see servers/data before logging in

- This has been fixed - sidebar and protected pages now only load data when authenticated
- If you still see data, refresh the page to clear cached state
- Check that `useSession` hook is properly detecting authentication status

#### Problem: "401 Unauthorized" errors

- Sign out and sign in again to refresh your JWT token
- Verify `NEXTAUTH_SECRET` is set correctly in both frontend and backend
- Check that backend JWT strategy is configured with the same secret
- Ensure your session hasn't expired

#### Problem: Database connection errors

- Verify PostgreSQL is running: `docker ps` should show `postgres` container
- Check `DATABASE_URL` in `backend/.env` points to correct database
- Run migrations: `cd backend && npm run prisma:migrate:dev`
- Verify database credentials are correct

#### Problem: OAuth sign-in not working

- Ensure OAuth credentials are set in `frontend/.env.local`
- Verify callback URLs in OAuth provider settings match your `NEXTAUTH_URL`
- Check that `NEXTAUTH_URL` is set correctly (e.g., `http://localhost:3000`)
- Review NextAuth configuration in `frontend/app/api/auth/[...nextauth]/route.ts`

#### Problem: Build fails with TypeScript errors

- Run `npm install` in the root directory to ensure all dependencies are installed
- Clear Next.js cache: `rm -rf .next` in frontend directory
- Verify TypeScript version matches project requirements
- Check for missing type definitions: `npm install --save-dev @types/node @types/react`

### Error Handling Best Practices

The application implements comprehensive error handling:

- **Network errors**: Automatic retry with exponential backoff (up to 2 retries)
- **API errors**: User-friendly error messages with retry buttons
- **Loading states**: Skeleton loaders and loading spinners for better UX
- **Toast notifications**: Real-time feedback for user actions using Sonner

### Getting Help

If you encounter issues not covered here:

1. Check the [GitHub Issues](https://github.com/Bright-04/Echo/issues) for similar problems
2. Review application logs in browser console and terminal
3. Verify all environment variables are set correctly
4. Ensure you're using the correct Node.js version (20.x)

---

## 🤝 Contributing

Echo welcomes contributions from developers who share the vision of building a modern communication platform. Whether you're fixing bugs, implementing features, improving documentation, or enhancing tests, your contributions help move the project forward.

### Contribution Workflow

Fork the repository and create a feature branch from `develop`. Implement your changes following the project's coding standards, ensuring ESLint and Prettier checks pass. Write tests for new functionality and verify existing tests still pass. Commit your changes using conventional commit messages, then push to your fork and open a pull request targeting the `develop` branch.

Before submitting, verify that tests pass locally, code follows the established style guide, documentation reflects any changes, and commit messages follow conventional format. The automated CI pipeline will run additional checks when you open the pull request.

### Development Guidelines

Maintain TypeScript strict mode throughout the codebase. Follow NestJS best practices for backend code and Next.js App Router conventions for frontend code. Keep shared utilities generic and reusable. Write meaningful commit messages that explain the "why" behind changes, not just the "what".

---

## 📄 License

This project is licensed under the MIT License. See the [LICENSE](./LICENSE) file for complete details.

Copyright © 2025 Bright (Nguyễn Nhật Quang)

---

## 🙏 Acknowledgements

Built with gratitude for the open-source community: Next.js Team for advancing React development, shadcn for accessible component design, the NestJS contributors for enterprise-grade Node.js architecture, Vercel for seamless deployment infrastructure, and Prisma for elegant database tooling.

---

_Built with ❤️ by [Bright-04](https://github.com/Bright-04)_
