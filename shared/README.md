# Shared Package

This package contains shared code, types, utilities, and constants that are used across the Echo monorepo (frontend and backend).

## Structure

- `types/` - Shared TypeScript types and interfaces
- `utils/` - Shared utility functions
- `index.ts` - Main entry point

## Usage

Import shared code in frontend or backend:

```typescript
import { User, Message, formatDate } from 'shared';
```

## Development

```bash
npm run lint
```
