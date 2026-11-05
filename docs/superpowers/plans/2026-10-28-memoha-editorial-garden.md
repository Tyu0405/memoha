# Memoha Editorial Garden UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign every existing Memoha screen with one accessible Editorial Garden visual system while preserving its API, authentication, privacy, and data behavior.

**Architecture:** Add a shared responsive shell and design tokens, then restyle existing route components in feature groups without replacing their API calls or state handling. Gate private user/admin route groups from the existing Better Auth session on the server; keep auth screens outside those groups.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, existing CSS, Better Auth, Playwright; local Plus Jakarta Sans and Be Vietnam Pro font assets. No new npm dependency.

**Spec:** `docs/superpowers/specs/2026-10-28-memoha-editorial-garden-design.md`

## Global Constraints

- Keep the approved palette roles: canvas `#FAF8F5`, secondary surface `#F3EFEA`, ink `#2C3531`, muted ink `#5C6460`; pastels are backgrounds, not small text.
- Keep all existing API paths, request fields, ownership checks, Better Auth behavior, and account/role rules.
- Anonymous users of private routes go to `/login`; `PENDING_CONSENT` users go to `/onboarding`.
- Password remains 6–64 characters; age gate is 16+; privacy and affiliate opt-ins remain independent and default off.
- Gifts remain zero-budget; recommendations exclude every `TABOO` match; affiliate links use `/go/{catalog_item_id}` without personal data.
- Quick Blur is a client-side visual shield only. Keep its disclaimer and keyboard operation.
- No new UI dependency, no fake metrics, no emoji icons, and no success state before server confirmation.
- Preserve the existing uncommitted edits in `src/app/(auth)/auth-form.tsx` and `tests/e2e/*.spec.ts`.
- Before any task commit, inspect `git diff --cached`; stage only new task hunks when a file also contains existing uncommitted work. Never stage an entire overlapping E2E file by default.

## Review Focus

1. Anonymous and `PENDING_CONSENT` sessions must never see private app pages; pin this in `tests/e2e/auth.spec.ts` and admin route checks.
2. A failed Quick Note request must keep the text and show an error, not a success; pin this in `tests/e2e/relationships.spec.ts` or `dashboard.spec.ts`.
3. Sensitive relative names, notes, and reactions must remain blurred across routes and refresh when Quick Blur is on; retain `tests/e2e/quick-blur.spec.ts` coverage.
4. At 360–390px, route navigation and forms must not cause horizontal overflow or shrink touch controls; retain and extend `tests/e2e/a11y.spec.ts`.
5. Pastel backgrounds, disabled text, validation messages, and primary actions must meet WCAG AA contrast; retain the computed contrast assertion in `tests/e2e/a11y.spec.ts`.

---

## File Map

- `src/app/layout.tsx`: load local fonts once and keep document metadata/language.
- `src/app/globals.css`: shared tokens, typography, accessible controls, auth styles, app shell and responsive rules.
- `src/components/app-shell.tsx`: responsive desktop/mobile navigation, active-route state, app identity, and Quick Blur placement.
- `src/app/(app)/layout.tsx`: server-side session/status gate for private user routes.
- `src/app/(app)/page.tsx`: dashboard at `/` (move from `src/app/page.tsx` without changing its URL or API contract).
- `src/app/(admin)/layout.tsx`: `/catalog` route gate (the `(admin)` group adds no URL segment) and shared shell variant.
- Existing auth pages/components under `src/app/(auth)/`: auth presentation only; preserve request payloads and transitions.
- Existing app pages under `src/app/(app)/`: preserve domain logic while replacing inline visual styling with the shared classes.
- `src/app/(admin)/catalog/page.tsx`: preserve catalog CRUD and affiliate allowlist behavior.
- `tests/e2e/auth.spec.ts`, `a11y.spec.ts`, `dashboard.spec.ts`, `relationships.spec.ts`, `events.spec.ts`, `gifts.spec.ts`, `account.spec.ts`, `quick-blur.spec.ts`: pin route behavior and existing user flows.

## Task 1: Shared fonts, tokens, shell, and route gates

**Files:**
- Create: `src/components/app-shell.tsx`
- Create: `src/app/(app)/layout.tsx`
- Create: `src/app/(admin)/layout.tsx`
- Create: `src/app/(app)/page.tsx` by moving the current `src/app/page.tsx`
- Add: `src/app/fonts/PlusJakartaSans-Variable.woff2`, `src/app/fonts/BeVietnamPro-Regular.woff2`, `src/app/fonts/BeVietnamPro-SemiBold.woff2`, and their OFL license text
- Modify: `src/app/layout.tsx`, `src/app/globals.css`
- Modify: `tests/e2e/auth.spec.ts`, `tests/e2e/a11y.spec.ts`

**Interfaces:**
- `AppShell({ children, section }: { children: React.ReactNode; section: "user" | "catalog" })` renders the responsive navigation and shared content frame.
- User layout reads the Better Auth session with `getAuth().api.getSession`; redirects missing/unverified sessions to `/login`, `PENDING_CONSENT` to `/onboarding`, and `CATALOG_ADMIN` to `/catalog`.
- Catalog layout redirects anonymous users to `/login`, pending-consent users to `/onboarding`, and non-admin roles to `/`; APIs remain independently authorized.

- [x] Add E2E test `private routes redirect anonymous and pending-consent accounts`: assert anonymous `/` and `/relationships` end at `/login`, and a verified `PENDING_CONSENT` login ends at `/onboarding`.
- [x] Add E2E test `catalog requires catalog-admin`: assert a `USER` opening `/catalog` returns to `/`, and a `CATALOG_ADMIN` can open it.
- [x] Run `npm run test:e2e -- tests/e2e/auth.spec.ts`; confirm the route-gate assertions fail before implementation.
- [x] Add app-shell navigation assertions for desktop/mobile labels, active route, and 44px mobile hit targets to `tests/e2e/a11y.spec.ts`; confirm the new assertions fail.
- [x] Move the root page into the `(app)` route group, implement the two server layouts, and add `AppShell` without changing the dashboard request or its route.
- [x] Replace the body/system font defaults with locally loaded Plus Jakarta Sans headings and Be Vietnam Pro body text; add the shared color, spacing, focus, and reduced-motion tokens.
- [x] Run the focused auth/a11y specs and `npm run typecheck`; expect route gates to pass and no new unnamed controls or contrast failures.
- [x] Commit only Task 1 files as `feat(ui): add authenticated Memoha shell`; leave all pre-existing auth/E2E edits unstaged.

## Task 2: Auth, password recovery, and consent screens

**Files:**
- Modify: `src/app/(auth)/auth-form.tsx`, `src/app/(auth)/onboarding/page.tsx`, `src/app/globals.css`
- Modify: `tests/e2e/auth.spec.ts`, `tests/e2e/a11y.spec.ts`

**Interfaces:**
- Keep `AuthForm` modes `login | signup | forgot | reset`, the existing endpoint mapping, error/status messages, `router.replace` status handling, and current password/age payloads.
- Keep onboarding POST body `{ purpose: "TERMS_AND_PRIVACY", policyVersion: "v1.0", accepted: true }`.

- [x] Add E2E assertions for visible labels, pending/error states, keyboard focus, reduced motion, and no horizontal overflow at 390px across `/login`, `/signup`, `/forgot-password`, `/reset-password`, and `/onboarding`.
- [x] Run `npm run test:e2e -- tests/e2e/auth.spec.ts`; confirm any new presentation/accessibility assertions fail before restyling.
- [x] Apply the shared Auth layout with responsive form hierarchy, explicit field labels, legible age/consent copy, and existing neutral recovery messages; do not add a nonfunctional Google sign-in button because Google is not configured in the current server auth setup.
- [x] Run the focused auth spec and inspect all auth routes at 1440px and 390px; keep all form and redirect behavior passing.
- [x] Commit only Task 2 files as `feat(ui): restyle Memoha authentication`.

## Task 3: Home dashboard and Quick Note

**Files:**
- Modify: `src/app/(app)/page.tsx`, `src/app/globals.css`
- Modify: `tests/e2e/dashboard.spec.ts`, `tests/e2e/relationships.spec.ts`

**Interfaces:**
- Keep `GET /api/dashboard` and `POST /api/interactions` payload `{ relativeId, type, occurredAtUtc, note }`.
- Load the upcoming-events preview from the existing `GET /api/events` response and existing calendar occurrence helper; do not add or change an API.
- Keep warmth suggestions limited to the API-provided eligible relatives; do not derive new relationship rules in the UI.

- [ ] Add an E2E case that makes `/api/interactions` fail and asserts the note remains, an inline error is visible, and no success status is shown.
- [ ] Add E2E test `failed Quick Note save keeps text and does not announce success`; run `npm run test:e2e -- tests/e2e/dashboard.spec.ts tests/e2e/relationships.spec.ts` and confirm the assertion fails before the UI change.
- [ ] Restyle the page in Editorial Garden order: greeting, Quick Note, next events, then warmth suggestions; use no fabricated KPI cards, replace emoji marks with text/inline SVG, and keep the existing note fields and commit feedback.
- [ ] Add honest loading, empty, fetch-error, pending, success, and failure states without clearing unsaved note text on error.
- [ ] Run the focused dashboard/relationships specs and retain the existing dashboard LCP p75 limit of 2500ms.
- [ ] Commit only Task 3 files as `feat(ui): redesign Memoha home dashboard`.

## Task 4: Relationship list and profile

**Files:**
- Modify: `src/app/(app)/relationships/page.tsx`, `src/app/(app)/relationships/[id]/page.tsx`, `src/app/globals.css`
- Modify: `tests/e2e/relationships.spec.ts`, `tests/e2e/a11y.spec.ts`, `tests/e2e/quick-blur.spec.ts`

**Interfaces:**
- Preserve existing `/api/relatives` and `/api/relatives/{id}` request/response contracts, tag CRUD, relationship groups, and navigation query parameters.
- Keep `TABOO` tags visually distinct and before `LIKE` tags in the profile.

- [ ] Add assertions for group filtering, profile headings, separated `LIKE`/`TABOO` tags, and keyboard-accessible profile actions.
- [ ] Run `npm run test:e2e -- tests/e2e/relationships.spec.ts tests/e2e/quick-blur.spec.ts`; confirm new assertions fail before the markup restyle.
- [ ] Restyle list and profile with shared rows/forms, stable person identity, compact tag groups, and the existing data-minimization note.
- [ ] Run the focused relationship and Quick Blur specs; verify blurred names/private notes remain covered after class changes.
- [ ] Commit only Task 4 files as `feat(ui): redesign relationship screens`.

## Task 5: Events, event creation, and timeline

**Files:**
- Modify: `src/app/(app)/events/page.tsx`, `src/app/(app)/events/new/page.tsx`, `src/app/(app)/timeline/page.tsx`, `src/app/globals.css`
- Modify: `tests/e2e/events.spec.ts`, `tests/e2e/a11y.spec.ts`, `tests/e2e/quick-blur.spec.ts`

**Interfaces:**
- Preserve event creation, reminder preferences/statuses, participants and completion calls through current APIs.
- Timeline only renders past `InteractionNotes` and confirmed `EventCompletions`; retain existing pagination and relative filter.

- [ ] Add E2E assertions that an upcoming event is absent from the timeline until its occurrence is confirmed, and that the three lunar/solar recurrence rule notices remain available to form users.
- [ ] Run `npm run test:e2e -- tests/e2e/events.spec.ts`; confirm the new timeline assertions fail before changes.
- [ ] Restyle events as a clear upcoming list with recurrence and reminder states; restyle event form labels/participant `TABOO` preview; render the timeline as a quiet memory string using lavender only for memory accents.
- [ ] Remove emoji from event-type choices and use labeled inline SVG marks; preserve text labels for assistive technology.
- [ ] Run focused event specs, a11y spec, and Quick Blur spec.
- [ ] Commit only Task 5 files as `feat(ui): redesign events and timeline`.

## Task 6: Gift plan, recommendations, and catalog admin

**Files:**
- Modify: `src/app/(app)/gifts/page.tsx`, `src/app/(app)/gift-ideas/page.tsx`, `src/app/(admin)/catalog/page.tsx`, `src/app/globals.css`
- Modify: `tests/e2e/gifts.spec.ts`, `tests/e2e/a11y.spec.ts`

**Interfaces:**
- Preserve `/api/gifts`, `/api/relatives/{id}/gift-recommendations`, `/api/admin/catalog-gifts`, `/api/admin/catalog-gifts/{id}`, and `/go/{catalog_item_id}`.
- No price, cost, or budget fields. Affiliate disclosure stays exactly visible as `Liên kết tiếp thị`; no personal identifiers in outbound URLs.

- [ ] Add E2E assertions that forms contain no price/budget controls, recommendation links use `/go/{catalog_item_id}`, and catalog affiliate URL fields remain labeled and admin-only.
- [ ] Run `npm run test:e2e -- tests/e2e/gifts.spec.ts tests/e2e/a11y.spec.ts`; confirm new assertions fail before implementation.
- [ ] Restyle plan/history separately from recommendations; keep consent prompts, `TABOO` exclusion semantics, no price UI, pending/error feedback, and admin active/hidden states.
- [ ] Run focused gift/a11y specs and verify the existing redirect `no-referrer` assertion still passes.
- [ ] Commit only Task 6 files as `feat(ui): redesign gift and catalog screens`.

## Task 7: Privacy settings, export, deletion, and Quick Blur

**Files:**
- Modify: `src/app/(app)/settings/page.tsx`, `src/components/privacy/quick-blur.tsx`, `src/app/globals.css`
- Modify: `tests/e2e/account.spec.ts`, `tests/e2e/quick-blur.spec.ts`, `tests/e2e/a11y.spec.ts`

**Interfaces:**
- Preserve independent default-off settings, export formats and owner-only behavior, deletion lifecycle, and existing Quick Blur persistence in the current tab.

- [ ] Add E2E assertions for three independent default-off settings, export/delete status messaging, and the Quick Blur disclaimer and accessible pressed state.
- [ ] Run `npm run test:e2e -- tests/e2e/account.spec.ts tests/e2e/quick-blur.spec.ts`; confirm newly added assertions fail before restyling.
- [ ] Restyle settings into readable sections; isolate deletion consequences at the end; move Quick Blur into the authenticated shell while preserving its client-only visual effect and keyboard behavior.
- [ ] Run focused account/Quick Blur specs and a11y checks.
- [ ] Commit only Task 7 files as `feat(ui): redesign privacy settings`.

## Task 8: Full visual and regression verification

**Files:**
- Modify as needed: `src/app/globals.css`, screen files above, and `tests/e2e/a11y.spec.ts`
- Verification only: `.taste-skill/after-*`

- [ ] Run `node C:\Users\Admin\.agents\skills\design-taste-frontend\scripts\lint.mjs --app src/app src/components` and fix all FAILs; document any brand-specific allow rule with its reason.
- [ ] Inspect home, relationship list/detail, events/create, timeline, gifts/recommendations, settings, catalog, and auth at 1440px, 768px, and 390px; save screenshots/reports under `.taste-skill/after-*`.
- [ ] Compare with `.taste-skill/before-dashboard` and `.taste-skill/before-login`; fix all inspector FAILs and every WARN without a reason grounded in the approved design.
- [ ] Run `npm run typecheck` and the full `npm run test:e2e`; expect all current and new flows to pass. If SQL Server or Mailpit is unavailable, report the exact blocked specs and do not claim full verification.
- [ ] Review `git diff` and `git status`; confirm the pre-existing auth redirect and E2E edits remain intact and no generated screenshot/font-license artifact is accidentally omitted.
- [ ] Commit final polish only after confirming its staged diff contains no pre-existing edits; use `chore(ui): verify Editorial Garden redesign`.



