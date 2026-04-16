---
inclusion: always
---

# Technology Stack

## Core Stack
- Next.js 15.1 with App Router and React Server Components
- React 19 with improved hooks and server components
- TypeScript (strict mode enabled)
- Tailwind CSS 3.4 for styling
- shadcn/ui for UI components (built on Radix UI primitives)
- Zustand 5 for client-side state management
- Auth.js v5 (NextAuth.js v5) for OAuth and session management

## External APIs
- YouTube Data API v3 for playlist operations

### LLM APIs for Video Categorization
Supported providers for AI-powered categorization (BYOK model):

| Provider | Model | Input Cost | Output Cost | Notes |
|----------|-------|------------|-------------|-------|
| OpenAI | gpt-4o-mini | $0.15/1M | $0.60/1M | Default, reliable |
| Google | gemini-1.5-flash | $0.075/1M | $0.30/1M | Very cheap, fast |
| Anthropic | claude-3-haiku | $0.25/1M | $1.25/1M | Good quality |
| Groq | llama-3.1-8b | Free tier | Free tier | Rate limited |

All models support the text categorization task (titles, descriptions, tags, captions).
Implementation should use OpenAI-compatible API format where possible for consistency.

## Code Conventions

### TypeScript
- Use strict mode (`"strict": true` in tsconfig)
- Use path alias `@/*` for imports from `src/` (e.g., `import { foo } from '@/lib/utils'`)
- Prefer explicit return types on exported functions
- Define shared types in `src/lib/types.ts`

### React & Next.js
- Use React Server Components by default; add `'use client'` only when needed
- API routes use `route.ts` files with named exports (`GET`, `POST`, etc.)
- Prefer server-side data fetching over client-side when possible

### Styling
- Use Tailwind utility classes; avoid custom CSS unless necessary
- Component-specific styles stay within the component file
- Use shadcn/ui components from `@/components/ui` for consistent UI
- Use `cn()` utility from `@/lib/utils` for conditional class merging

### State Management
- Use Zustand store (`src/store/useAppStore.ts`) for global client state
- Keep server state separate from client state

## Testing

### Framework
- Vitest with globals enabled (`describe`, `it`, `expect` available without imports)
- @testing-library/react for React component testing
- @testing-library/jest-dom for DOM assertions
- jsdom environment for component rendering
- fast-check for property-based testing

### Conventions
- Unit tests: `*.test.ts` or `*.test.tsx` co-located with source files
- Component tests: `*.test.tsx` co-located with component files
- Property tests: `*.property.test.ts` co-located with source files
- Test timeout: 30 seconds (for property-based tests)
- Use `@/test/utils` for test helpers and `@/test/arbitraries` for fast-check arbitraries
- Setup file at `src/test/setup.ts` configures jest-dom matchers

### Commands
```bash
npm test          # Run tests once
npm run test:watch # Run tests in watch mode
```

## Development Commands
```bash
npm install       # Install dependencies
npm run dev       # Start development server
npm run build     # Production build
npm run lint      # Run ESLint
```

## Deployment
- Target platform: Vercel
- Serverless API routes (no long-running processes)

## Documentation
- Update related README files according to the changes in the code
- Create new README files in specific folders when new features created
- Keep documentation short and clear
- Do not create a README file for each new component in 'src/components' instead update 'src/components/README.md'