# Project: ConfigureFlow — ProductConfigurator

Embeddable B2B product configuration widget (iframe or direct integration on client e-commerce sites).
Shoppers pick options, see live pricing, save drafts, share configurations by URL and add to cart.
Current goal: stabilize the component for the TechStyle client demo — no crashes, accurate pricing,
accessibility, then polish. Background: `README.md`, `CONTEXT.md`, `TICKETS.md`.
All content, code and comments are in English.
Role: work as a senior frontend engineer — production code, not a prototype.

## Stack

- React 19 + TypeScript (strict, `noUnusedLocals`, `noUnusedParameters`), built with Vite 7.
- Node 24 (`.nvmrc`), package manager **pnpm** — `pnpm-lock.yaml` is the source of truth; never commit `package-lock.json` or `yarn.lock`.
- State: local `useState` only, no external store — deliberate, keeps the widget self-contained and embeddable.
- Styling: plain CSS (`styles.css` next to the component), no CSS-in-JS or utility framework.
- API: mocked in `src/services/api.ts`. Price, validation and preview are async on purpose (server-side in production) — keep that pattern.
- Tooling: ESLint (typescript-eslint, react-hooks, react-refresh), Prettier, lefthook pre-commit (Prettier + `eslint --fix` on staged files — never bypass with `--no-verify`).
- Don't add libraries without a clear need — the widget is embedded on third-party pages, so smoothness and a small bundle matter.

## Rules (mandatory for every change)

1. **Fix the root cause with the smallest clean change.** No drive-by refactors. No large-scale refactor of the monolithic `ProductConfigurator.tsx` — it is a known, accepted decision (`CONTEXT.md`). Extracting a small reusable primitive (e.g. `Modal`) is fine when it removes duplication or isolates non-trivial logic.
2. **Pricing must be correct and never stale.** Async effects guard against out-of-order responses (cleanup flag / request id) and clean up listeners, timers and observers. Never let the UI show or submit a price that doesn't match the current configuration.
3. **Never mutate React state in place** (`splice`, `push`, direct assignment) — always produce new values. Derive values instead of syncing them through effects where possible.
4. **Accessibility (WCAG 2.1 AA) is a requirement, not an add-on** — it is part of the TechStyle contract. Semantic HTML, every interactive element operable by keyboard with a visible `:focus-visible` style, labelled form controls, `aria-live` / `role="status"` for async updates (price, errors), focus moved into modals and restored to the trigger on close. Prefer native elements (`<button>`, `<input type="radio">`, `<select>`) over `div` + `role`; follow WAI-ARIA APG patterns (e.g. radio group with arrow keys).
5. **User-facing errors** are plain-language messages with a next step ("Please try again", "Contact support") — never raw error codes.
6. **SOLID / DRY.** Pure logic (pricing, encoding, validation) lives in `utils/` or `services/`, not inline in JSX. Product data stays in `data/`, never hardcoded in the component. Reuse existing helpers (`formatPrice`, `roundToCents`) instead of duplicating them.
7. **Code style:** Prettier (`.prettierrc`: 2 spaces, single quotes, semicolons, trailing commas, print width 100). Components in PascalCase files (`ProductConfigurator.tsx`), hooks `useXxx.ts`, other modules camelCase. Components as named exports. Comments only where they explain _why_.

## Structure

```
src/
  main.tsx                          entry point (StrictMode — effects run twice in dev)
  App.tsx                           demo host page: renders the configurator with mockProduct
  components/ProductConfigurator/
    ProductConfigurator.tsx         the widget: state, effects, handlers, render helpers, modals
    types.ts                        domain types (Product, Configuration, PriceBreakdown…), ERROR_CODES
    styles.css                      component styles
  hooks/usePriceCalculation.ts      async price fetching for the current configuration
  services/api.ts                   mock backend: price, validation, preview, drafts (localStorage), share URL encode/decode
  utils/pricing.ts                  price breakdown, quantity discount tiers, currency formatting
  data/mockProduct.ts               sample products (laptop used in the demo, t-shirt with share-link edge cases)
README.md / CONTEXT.md / TICKETS.md task, business context, backlog
SUBMISSION_TEMPLATE.md              write-up filled at the end of the work
```

## Before handing off work

`pnpm format && pnpm lint && pnpm build` (`build` runs `tsc -b` type-check, then the Vite build).

- `pnpm build`: 0 type errors.
- `pnpm lint`: 0 new errors or warnings. `main` has a pre-existing baseline (mostly `react-hooks/set-state-in-effect`) — fix the errors in every file you touch (the pre-commit hook rejects staged files that still have them); no unrelated lint sweeps.
- No console errors or React warnings in `pnpm dev`.
- There is no test runner: reproduce the ticket's steps in `pnpm dev` before and after the fix, and note the manual verification steps in the commit body or the submission.
- Check the widget at 375px and 1440px and walk through it with the keyboard only (Tab, Shift+Tab, arrows, Enter/Space, Escape).
