# Comprehensive CSS & Styling Fix Plan

## Diagnosis Summary

The app shows "only plain text" because of a cascade of CSS issues:

1. **Missing shadcn/ui CSS variables** - `globals.css` defines brand colors but omits the semantic tokens (`--color-background`, `--color-foreground`, `--color-input`, `--color-ring`, `--color-muted-foreground`) that shadcn/ui components reference via Tailwind classes like `bg-background`, `border-input`, `text-muted-foreground`
2. **Stale `tailwind.config.ts`** - v3-style config file that Tailwind CSS 4 ignores (v4 uses `@theme` in CSS instead)
3. **UI components hardcoded for dark backgrounds** - Card (`bg-white/10 text-white`), Button outline (`border-white/20 bg-white/10`), Badge, CardDescription (`text-slate-300`) all assume dark backgrounds, but pages use light themes
4. **No base body styles** - `<body>` only has `className="antialiased"` with no background or text color
5. **Zero `loading.tsx` files** - No loading states for any route
6. **Accessibility gaps** - Touch targets under 48px, missing ARIA on custom tabs/dialog, no skip link, no focus trap

---

## Phase 1: Fix CSS/Tailwind Pipeline (Critical)

### 1a. Update `app/globals.css`

Add semantic color tokens to `@theme` block mapped to the Nyuchi brand palette. These are the tokens shadcn/ui components expect:

```css
@theme {
  /* ... existing brand colors ... */

  /* Semantic tokens for shadcn/ui components */
  --color-background: #ffffff;
  --color-foreground: #1d1d1d;
  --color-card: #ffffff;
  --color-card-foreground: #1d1d1d;
  --color-popover: #ffffff;
  --color-popover-foreground: #1d1d1d;
  --color-primary: #4B0082;          /* tanzanite */
  --color-primary-foreground: #f5f5f5;
  --color-secondary: #f3f0ff;
  --color-secondary-foreground: #3d0066;
  --color-muted: #f5f5f5;
  --color-muted-foreground: #6b7280;
  --color-accent: #f3f0ff;
  --color-accent-foreground: #3d0066;
  --color-destructive: #dc2626;
  --color-destructive-foreground: #f5f5f5;
  --color-border: #e5e7eb;
  --color-input: #e5e7eb;
  --color-ring: #4B0082;             /* tanzanite */
  --radius: 0.75rem;
}
```

### 1b. Delete `tailwind.config.ts`

Not used by Tailwind CSS 4. Content detection is automatic. The `@theme` block in CSS replaces it.

### 1c. Update `app/layout.tsx`

Add base body classes:

```tsx
<body className="bg-background text-foreground antialiased">
```

---

## Phase 2: Fix UI Components for Light/Dark Contexts

### 2a. `components/ui/card.tsx`

**Current:** `bg-white/10 backdrop-blur-lg text-white border-white/20` (dark-only)
**Fix:** `bg-card text-card-foreground border-border rounded-xl shadow-sm`

CardDescription: `text-slate-300` → `text-muted-foreground`

### 2b. `components/ui/button.tsx`

**Current variants with dark-only colors:**

- `outline`: `border-white/20 bg-white/10 hover:bg-white/20` → `border-border bg-background hover:bg-accent hover:text-accent-foreground`
- `ghost`: `hover:bg-white/10` → `hover:bg-accent hover:text-accent-foreground`
- `link`: `text-blue-400` → `text-primary underline-offset-4 hover:underline`
- `default`: Keep `bg-blue-500` or change to `bg-primary text-primary-foreground`

### 2c. `components/ui/badge.tsx`

- `outline` variant: `text-foreground border-white/20` → `text-foreground border-border`
- Base: `focus:ring-ring` is fine now that `--color-ring` exists

### 2d. `components/ui/input.tsx` & `components/ui/textarea.tsx`

These already reference the right semantic tokens (`bg-background`, `border-input`, `text-muted-foreground`, `ring-ring`). They'll work once Phase 1 defines the CSS variables. No changes needed.

### 2e. `components/ui/tabs.tsx`

- TabsTrigger & TabsContent: `ring-offset-background` → will work after Phase 1
- TabsList: `bg-white/10 text-slate-300` → `bg-muted text-muted-foreground`

### 2f. `components/ui/dialog.tsx`

Keep `bg-slate-900` - modals on dark overlays is correct UX. No change needed.

### 2g. Pages that override Card styles

- `app/dashboard/page.tsx` uses `className="border-slate-200"` on every Card - these overrides can stay or be simplified now that Card defaults to light
- `app/page.tsx` (landing) uses `className="border-2 hover:border-purple-200"` - fine

### 2h. Error pages keep their dark themes

- `app/error.tsx` and `components/error-boundary.tsx` use explicit dark gradients (`from-slate-900 via-purple-900`) - these are intentional standalone dark pages, leave them

---

## Phase 3: Accessibility & Touch Targets

### 3a. Minimum 48px touch targets

**Button sizes (current → fix):**

- `default`: `h-10` (40px) → `h-12` (48px)
- `sm`: `h-9` (36px) → `h-10` (40px) with min `min-h-[44px]`
- `lg`: `h-11` (44px) → `h-12` (48px)
- `icon`: `h-10 w-10` (40px) → `h-12 w-12` (48px)

**Header icon links:** `w-11 h-11` (44px) → `w-12 h-12` (48px)

### 3b. ARIA attributes on custom components

**Tabs (`components/ui/tabs.tsx`):**

- TabsList: add `role="tablist"`
- TabsTrigger: add `role="tab"`, `aria-selected={active}`
- TabsContent: add `role="tabpanel"`

**Dialog (`components/ui/dialog.tsx`):**

- Outer wrapper: add `role="dialog"`, `aria-modal="true"`
- Backdrop: add `aria-hidden="true"`
- Add focus trap (trap focus inside dialog while open)
- Add Escape key handler to close

### 3c. Color contrast fixes

- Footer links: `text-gray-900 hover:text-gray-900` → add `hover:text-purple-600` for visible hover state
- Navigation links: same hover issue `text-gray-900 hover:text-gray-900` → `hover:text-primary`

### 3d. Skip link

Add skip-to-content link in `app/layout.tsx`:

```tsx
<a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:bg-background focus:text-foreground focus:p-4">
  Skip to content
</a>
```

---

## Phase 4: Loading States & Error Handling

### 4a. Add `loading.tsx` files

Create loading states for key routes:

- `app/loading.tsx` - Root loading (spinner/skeleton)
- `app/dashboard/loading.tsx` - Dashboard skeleton with card placeholders
- `app/signage/loading.tsx` - Black screen with loading indicator
- `app/login/loading.tsx` - Centered loading
- `app/settings/loading.tsx` - Settings skeleton
- `app/admin/loading.tsx` - Admin skeleton

### 4b. Add `not-found.tsx`

- `app/not-found.tsx` - Styled 404 page

### 4c. Add Suspense boundaries in dashboard

Wrap heavy sections (charts, AI advisor, growth recommendations) in `<Suspense>` with skeleton fallbacks.

---

## Phase 5: Performance & Lazy Loading

### 5a. Dynamic imports for heavy components

In `app/dashboard/page.tsx`, use `next/dynamic` for:

- Recharts components (LineChart, BarChart, PieChart, AreaChart)
- `AiAdvisor` component
- `GrowthRecommendations` component
- `StockDetailView` component (only needed when dialog opens)

### 5b. Signage widget lazy loading

The signage dashboard already loads all widgets eagerly. Consider dynamic imports for widgets behind visibility toggles.

---

## Phase 6: Verification

- Run `pnpm build` to confirm no CSS/build errors
- Run `pnpm lint` to check for any new lint issues
- Run `pnpm test` to verify existing tests pass

---

## Files Modified (Summary)

| File                           | Change                                         |
| ------------------------------ | ---------------------------------------------- |
| `app/globals.css`              | Add semantic color tokens to `@theme`          |
| `tailwind.config.ts`           | DELETE                                         |
| `app/layout.tsx`               | Add `bg-background text-foreground`, skip link |
| `components/ui/card.tsx`       | Light-friendly defaults                        |
| `components/ui/button.tsx`     | Fix outline/ghost/link variants                |
| `components/ui/badge.tsx`      | Fix outline variant border                     |
| `components/ui/tabs.tsx`       | Semantic colors, ARIA roles                    |
| `components/ui/dialog.tsx`     | ARIA attributes, focus trap, Escape handler    |
| `components/layout/header.tsx` | 48px touch targets                             |
| `components/layout/footer.tsx` | Hover contrast fix                             |
| `app/loading.tsx`              | NEW - root loading state                       |
| `app/dashboard/loading.tsx`    | NEW - dashboard skeleton                       |
| `app/signage/loading.tsx`      | NEW - signage loading                          |
| `app/not-found.tsx`            | NEW - 404 page                                 |
| `app/dashboard/page.tsx`       | Dynamic imports for heavy components           |
