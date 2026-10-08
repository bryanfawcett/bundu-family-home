# Contributing to Bundu Family

Thank you for your interest in contributing to Bundu Family! This guide will help you get started.

## Getting Started

### Prerequisites

- **Node.js** 20+
- **pnpm** 9+ (`npm install -g pnpm`)
- **MongoDB** (local instance or Atlas connection string)
- **Git**

### Setup

```bash
# Clone the repository
git clone https://github.com/bryanfawcett/bundu-family.git
cd bundu-family

# Install dependencies
pnpm install

# Copy environment variables
cp .env.example .env.local

# Start the development server
pnpm dev
```

The app runs on [http://localhost:3073](http://localhost:3073).

## Development Workflow

### Branch Naming

- `feature/` - New features
- `fix/` - Bug fixes
- `docs/` - Documentation changes
- `refactor/` - Code refactoring
- `test/` - Test additions or changes

### Commands

```bash
pnpm dev              # Start dev server (port 3073)
pnpm build            # Production build
pnpm lint             # ESLint checks
pnpm test             # Run all tests
pnpm test:watch       # Watch mode
pnpm test:coverage    # Coverage report
```

### Code Style

- **TypeScript** strict mode is enabled
- **ESLint** with `core-web-vitals` and TypeScript rules
- **Tailwind CSS 4** with semantic design tokens in `app/globals.css`
- **Import alias**: `@/` maps to the project root

### Architecture Rules

This project follows a layered architecture:

```
Layer 0: Design Tokens    -> app/globals.css
Layer 1: Data Layer        -> lib/data/ (schema.org typed content)
Layer 2: API Types         -> lib/types/api.ts (OpenAPI-style schemas)
Layer 3: UI Primitives     -> components/ui/ (shadcn/ui)
Layer 4: Layout Components -> components/layout/ (PageShell, Section, etc.)
Layer 5: Pages             -> app/**/page.tsx (thin compositions)
```

**Key principles:**

1. **No hardcoded content in pages** - All text, lists, and data arrays belong in `lib/data/`
2. **No hardcoded styles** - Use semantic tokens from `globals.css`, not raw color values
3. **Schema.org vocabulary** - Data models use `@type` annotations
4. **API routes use typed envelopes** - `ApiResponse<T>` from `lib/types/api.ts`
5. **Constants go in config** - `lib/config/constants.ts`, not inline
6. **Structured logging** - Use `logger` from `lib/utils/logger.ts`, not `console.log`

### File Organization

- `app/` - Next.js App Router pages and API routes
- `components/ui/` - shadcn/ui primitives (don't modify directly)
- `components/layout/` - Shared layout components (PageShell, StickyHeader, etc.)
- `components/portfolio/` - Portfolio-specific components
- `components/signage/` - Signage-specific components
- `lib/data/` - Schema.org typed content and configuration
- `lib/types/` - TypeScript type definitions
- `lib/api/` - API client code and wrappers
- `lib/stores/` - Zustand state stores

## Pull Request Process

1. Create a feature branch from `main`
2. Make your changes with clear, atomic commits
3. Ensure `pnpm lint`, `pnpm test`, and `pnpm build` all pass
4. Submit a pull request with:
   - Clear title describing the change
   - Description of what and why
   - Screenshots for UI changes
5. Claude Code will automatically review your PR
6. Address any review feedback

## Releasing

Releases move `staging` into `main` with a squash-merge.

1. Run the `release-pr` workflow from the Actions tab. It opens `release/<date>` into `main` with `RELEASE_BUMP_TOKEN`, so CI runs on the PR. The branch is `staging` plus a no-change merge of `main`, so the PR merges without conflicts.
2. Wait for CI on that PR to go green.
3. Squash-merge it.

The workflow stops if `main` has any file that `staging` has never had, and lists the paths. Carry those into `staging` first.

Once the release is on `main`, tag it with the `tag-release` workflow (Actions → tag-release → Run workflow). It tags the tip of `main` as the next version (`bump`, default patch, or an explicit `vX.Y.Z`) and publishes the GitHub release, using `RELEASE_BUMP_TOKEN`.

## Testing

- Tests live in `__tests__/` mirroring the source structure
- Use **Jest 30** with **jsdom** environment (default)
- Use `@jest-environment node` for API route tests
- Run specific tests: `pnpm test -- --testPathPattern="filename"`

## Reporting Issues

- Use [GitHub Issues](https://github.com/bryanfawcett/bundu-family/issues)
- Include steps to reproduce, expected vs actual behavior
- For security issues, see [SECURITY.md](SECURITY.md)

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
