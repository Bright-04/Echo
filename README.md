# Echo

> **A full-stack, real-time collaboration platform inspired by Discord** (In Development)  
> Built with Next.js 15, TypeScript, Tailwind CSS, and a modern monorepo architecture

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20.x-green)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15.x-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue)](https://www.typescriptlang.org/)

Echo is an **early-stage communication platform** designed for real-time collaboration. The project is currently in active development with a solid foundation including a Next.js 15 frontend, monorepo structure, containerized setup, and automated code quality tooling.

---

## 📋 Table of Contents

- [Features](#-features)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Development Workflow](#-development-workflow)
- [Testing](#-testing)
- [Deployment](#-deployment)
- [Contributing](#-contributing)
- [License](#-license)

---

## ✅ Currently Implemented

### **Project Infrastructure**

- ✅ **Monorepo Structure** - Organized workspaces for frontend, backend, shared code, and infrastructure
- ✅ **GitHub Repository & CI/CD** - Version control with automated workflows via GitHub Actions
- ✅ **Docker & Docker Compose** - Containerized development environment for frontend, backend, and PostgreSQL
- ✅ **Code Quality Tooling**
  - ESLint for linting (React, TypeScript support)
  - Prettier for code formatting
  - Husky git hooks (pre-commit, commit-msg)
  - commitlint for conventional commit enforcement
  - lint-staged for pre-commit automation

### **Frontend (Next.js)**

- ✅ **Next.js 15 with App Router** - Modern React framework with server-side rendering
- ✅ **TypeScript** - Full type safety across the frontend
- ✅ **Tailwind CSS** - Utility-first styling with custom theme configuration
- ✅ **shadcn/ui Integration** - Accessible component library with Radix UI primitives
  - Button component implemented
  - `cn` utility for class name merging
  - Component configuration (`components.json`)
- ✅ **Sample Pages & Components** - Demo homepage and component showcase
- ✅ **Development Environment** - Hot reload, ESLint, and Prettier integration

### **Shared Workspace**

- ✅ **Shared Types** - Common TypeScript interfaces (User, Message, Channel, Server)
- ✅ **Shared Utils** - Reusable utility functions (formatDate, isValidEmail, truncate)
- ✅ **Cross-workspace Code Reuse** - Importable from both frontend and backend

### **Development Tools**

- ✅ **Git Hooks** - Automated formatting and linting on commit
- ✅ **Conventional Commits** - Enforced commit message standards
- ✅ **Workspace Management** - npm workspaces for monorepo dependency management

---

## 🏗️ Current Architecture

Echo follows a **monorepo structure** with clearly separated workspaces:

```
┌─────────────────────────────────────────────────────────┐
│                    Echo Monorepo                        │
│                                                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │   Frontend   │  │   Backend    │  │    Shared    │  │
│  │  (Next.js 15)│  │  (Planned)   │  │ (Types/Utils)│  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
│                                                          │
│  ┌──────────────────────────────────────────────────┐  │
│  │              Infra (Docker Compose)              │  │
│  │  - Frontend Container                            │  │
│  │  - Backend Container (prepared)                  │  │
│  │  - PostgreSQL Container                          │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

**Current Setup:**

- **Monorepo Management** - npm workspaces for dependency management
- **Containerized Development** - Docker Compose orchestrates all services
- **Code Quality Pipeline** - ESLint → Prettier → Husky → commitlint
- **CI/CD** - GitHub Actions runs linting and tests on push/PR

---

## 🛠️ Tech Stack (Current)

| Layer            | Technology                             | Status     |
| ---------------- | -------------------------------------- | ---------- |
| **Frontend**     | Next.js 15, React 18, TypeScript       | ✅ Active  |
| **UI Framework** | Tailwind CSS, shadcn/ui, Radix UI      | ✅ Active  |
| **Code Quality** | ESLint, Prettier, Husky, commitlint    | ✅ Active  |
| **DevOps**       | Docker, docker-compose, GitHub Actions | ✅ Active  |
| **Backend**      | FastAPI / NestJS (to be chosen)        | 🚧 Planned |
| **Database**     | PostgreSQL, Prisma/SQLAlchemy          | 🚧 Planned |
| **Real-time**    | Socket.IO, WebRTC                      | 🚧 Planned |
| **Auth**         | NextAuth.js, JWT, OAuth2               | 🚧 Planned |
| **AI/ML**        | OpenAI/Gemini API                      | 🚧 Planned |
| **Testing**      | Jest, Playwright                       | 🚧 Planned |

---

## 📁 Project Structure

```
Echo/
├── frontend/              # Next.js 15 frontend (App Router)
│   ├── app/              # Pages, layouts, API routes
│   ├── components/       # Reusable UI components (shadcn/ui)
│   ├── lib/              # Utilities, helpers
│   ├── public/           # Static assets
│   ├── Dockerfile        # Frontend container
│   └── package.json
│
├── backend/              # API backend (FastAPI/NestJS)
│   ├── src/              # API routes, services, models
│   ├── tests/            # Backend tests
│   ├── Dockerfile        # Backend container
│   └── package.json
│
├── shared/               # Shared types, utilities, constants
│   ├── types/            # TypeScript interfaces
│   ├── utils/            # Common functions
│   └── package.json
│
├── infra/                # Infrastructure & deployment
│   ├── docker-compose.yml # Local development stack
│   └── k8s/              # Kubernetes manifests (optional)
│
├── docs/                 # User/developer documentation
│
├── .github/
│   └── workflows/
│       └── ci.yml        # CI/CD pipeline
│
├── .husky/               # Git hooks (pre-commit, commit-msg)
├── .eslintrc.json        # ESLint configuration
├── .prettierrc           # Prettier configuration
├── lint-staged.config.js # Pre-commit linting
├── .commitlintrc.json    # Commit message linting
├── package.json          # Monorepo root config
├── devlog.md             # Technical specification
└── README.md             # This file
```

**Current Workspace Details:**

- **Monorepo** - Managed with npm workspaces, supports code sharing across packages
- **Frontend** - Complete Next.js 15 setup with Tailwind CSS and shadcn/ui
- **Shared** - TypeScript types and utilities used by multiple workspaces
- **Backend** - Placeholder structure, implementation pending
- **Infra** - Docker Compose configuration for local development
- **Docker-first** - All services containerized for consistent environments

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 20.x or higher
- **npm** 10.x or higher
- **Docker** & **Docker Compose** (recommended for full stack)
- **Git** for version control

### Installation

1. **Clone the repository**

```bash
git clone https://github.com/Bright-04/Echo.git
cd Echo
```

2. **Install dependencies**

```bash
# Install all workspace dependencies
npm install

# Or install per workspace
cd frontend && npm install
cd ../backend && npm install
cd ../shared && npm install
```

3. **Set up environment variables** (optional for now)

The frontend has a `.env.example` file. Copy it to `.env.local` if you need custom configuration:

**Frontend** (`frontend/.env.local`):

```env
# Example configuration (not required for basic development)
NEXT_PUBLIC_API_URL=http://localhost:4000
```

**Note:** Backend environment variables will be needed once the API is implemented.

4. **Start the development stack with Docker**

```bash
cd infra
docker-compose up -d
```

This starts:

- Frontend (Next.js) on `http://localhost:3000`
- Backend container (placeholder) on `http://localhost:4000`
- PostgreSQL database on `localhost:5432`

**Note:** Backend functionality is not yet implemented. Only the frontend will be accessible.

5. **Or run frontend only (without Docker)**

```bash
# Start frontend development server
cd frontend
npm run dev
```

The frontend will be available at `http://localhost:3000`.

6. **Access the application**

- Frontend: <http://localhost:3000>
- Backend: Not yet implemented

---

## 💻 Development Workflow

### Code Quality & Linting

This project uses **ESLint**, **Prettier**, **Husky**, and **commitlint** for code quality:

```bash
# Format code
npm run format

# Lint code
npm run lint

# Auto-fix linting issues
npm run lint -- --fix
```

**Git Hooks (Husky):**

- **pre-commit**: Automatically formats and lints staged files via `lint-staged`
- **commit-msg**: Validates commit messages follow [Conventional Commits](https://www.conventionalcommits.org/)

**Commit Message Format:**

```
<type>(<scope>): <subject>

Examples:
feat(auth): add Google OAuth2 login
fix(chat): resolve message duplication bug
docs(readme): update installation instructions
chore(deps): upgrade Next.js to 15.5.6
```

### Running Tests

Tests are not yet implemented. Testing infrastructure will be added as features are developed.

### Building for Production

```bash
# Build frontend for production
cd frontend
npm run build

# Start production server
npm start
```

---

## 🧪 Testing

Testing infrastructure is planned but not yet implemented. Future testing strategy will include:

- Unit tests with Jest
- E2E tests with Playwright
- API integration tests

---

## 🚢 Deployment

Deployment configuration is in place but not yet used in production:

- **CI/CD**: GitHub Actions workflow configured for linting and testing
- **Docker**: Production-ready Dockerfiles for frontend and backend
- **Docker Compose**: Multi-service orchestration configured

**Planned Deployment:**

- Frontend → Vercel
- Backend → Railway / Fly.io
- Database → Neon PostgreSQL

Production deployment will be set up once core features are implemented.

---

## 🤝 Contributing

Contributions are welcome! Please follow these guidelines:

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Write tests** for new features
4. **Ensure linting passes**: `npm run lint`
5. **Commit with conventional format**: `feat(scope): description`
6. **Push to your fork**: `git push origin feature/amazing-feature`
7. **Open a Pull Request**

**Before submitting:**

- [ ] Tests pass locally
- [ ] Code follows project style guide
- [ ] Documentation updated (if needed)
- [ ] Commit messages follow conventional format

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](./LICENSE) file for details.

**Copyright (c) 2025 Bright (Nguyễn Nhật Quang)**

---

## 🙏 Acknowledgements

- **Next.js Team** for the amazing React framework
- **shadcn** for the beautiful UI components
- **Vercel** for hosting and deployment platform
- **OpenAI** for AI integration capabilities

---

**Built with ❤️ by [Bright-04](https://github.com/Bright-04)**
