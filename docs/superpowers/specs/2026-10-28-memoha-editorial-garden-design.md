# Memoha — Editorial Garden UI redesign

## Intent

Give Memoha a consistent, calm interface for a private relationship journal. The most frequent job is recording a real interaction quickly; the home screen should make that and the next important date easy to find without making relationships feel like overdue tasks.

## Current state

- The app already has routes for the dashboard, relationship list/detail, events/create, timeline, gift planner/recommendations, settings, catalog admin, login/signup, onboarding, forgot password, and password reset.
- Most app pages are independent client components with inline styles. There is no shared app navigation shell; the dashboard is an 800px single column. Auth has shared global CSS and a two-column layout.
- Existing data/API flows are in place. `src/app/(auth)/auth-form.tsx` contains an uncommitted login redirect fix; related E2E specs are also modified. Preserve those edits and their behavior.
- Baseline from `design-taste-frontend` on 2026-10-28: dashboard inspector reported 2 FAIL / 4 WARN; login 2 FAIL / 2 WARN; app source lint reported 9 emoji FAILs. Screenshots and reports are under `.taste-skill/before-dashboard` and `.taste-skill/before-login`.

## Goals

- Apply one visual system to all existing user and catalog-admin screens, including all auth/consent states.
- Keep Vietnamese microcopy warm and non-judgmental; make loading, empty, success, and error states honest and accessible.
- Make the first useful action easy: log an interaction from the home screen in a short flow, then see upcoming events and eligible close-friend reconnect suggestions.
- Work well at 1440px, 768px, and 390px, with keyboard access, visible focus, reduced-motion support, and WCAG AA text contrast.

## Non-goals

- No schema, API, authentication-provider, or authorization redesign.
- No AI gift recommendations, Shopee API integration, sharing, price/budget fields, or new business features.
- No new UI dependency. Keep Next.js/React/TypeScript and the existing CSS approach; use small inline SVG icons rather than emoji.

## Approaches considered

1. **Editorial Garden (chosen):** the personal home leads with a compact greeting and next useful action; an open, labelled desktop shell folds into compact mobile navigation. Keep the brand palette and type roles, use quiet tonal surfaces, and let real people/events carry identity. This best suits quick daily visits while keeping forms and lists easy to scan.
2. **Accent Ladder:** neutral, tool-like screens with sage confined to actions and small data marks. Easier to scan in catalog/admin lists, but less personal across the relationship journal.

The chosen direction was confirmed by the user. The design-taste draw was `editorial-greeting` (seed `526207371`), with brand palette/type retained and the draw's open-plane shell. Use the home greeting style only where it serves the home; do not force decorative KPI tiles onto data that does not exist.

## Design decisions

### Shared visual system

- Canvas `#FAF8F5`, secondary surface `#F3EFEA`, white content surfaces, primary ink `#2C3531`, secondary ink `#5C6460`.
- Sage is the primary relationship/action hue; use deep sage for readable labels and button contrast. Peach/terracotta marks warm reminders and `TABOO` context. Lavender is limited to memory/timeline accents. Pastels are backgrounds only, never small text.
- Use Plus Jakarta Sans for headings and Be Vietnam Pro for Vietnamese body text, loaded locally through the existing Next.js font support. Keep type scale compact for app screens. Use one radius scale and either a quiet border or a tone step; remove heavy card shadows.
- Desktop: labelled open-plane navigation with Memoha mark/name, primary user destinations, settings/account utilities, and Quick Blur. Mobile: fold navigation into a menu/bottom bar with at least 44px targets and no horizontal page overflow.
- Use text plus a small line icon for meaningful states. Preserve reduced-motion support; motion is short feedback or a restrained first-mount reveal and never blocks interaction.

### Screen jobs and content order

- **Home (`/`):** “What should I tend to today?” Quick Note is the main action; upcoming events and the eligible close-friend warmth suggestion follow. No invented counts or vanity metrics. Empty and error states keep their section headings and offer a relevant next action.
- **Relationships (`/relationships`, `/relationships/[id]`):** find a person by group, see their key details and `LIKE`/`TABOO` tags quickly, and reach their memory/gift context. Keep the data-minimization reminder.
- **Events (`/events`, `/events/new`):** show what is coming next, recurrence/calendar rules, participants, `TABOO` context, and completion action. Timeline contains only past interactions and confirmed event completions.
- **Gifts (`/gifts`, `/gift-ideas`):** separate the personal gift plan/history from catalog recommendations; preserve zero-budget behavior, consent checks, taboo exclusions, affiliate disclosure, and `/go/{catalog_item_id}` links.
- **Settings (`/settings`):** show each opt-in independently and default-off, with export and deletion consequences in their own final section.
- **Catalog admin (`/catalog`):** maintain manual catalog entry and editing with affiliate URL validation, original URL optional, click count read-only, and clear active/hidden state. The route group `(admin)` does not add a URL segment.
- **Auth (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/onboarding`):** keep the working Better Auth request/response logic, password limits, 16+ gate, verification state, consent state, and neutral recovery response. Anonymous access to private app routes (including `/`) goes to `/login`; `PENDING_CONSENT` goes to onboarding until consent completes.

### Motion and privacy

- Quick Blur remains a client-side visual shield for names and private notes, with its existing disclaimer. It must not be described as session locking or data protection.
- Show success only after the server request succeeds. Show pending state on the control that is working and keep errors next to the relevant form/section.
- Support `prefers-reduced-motion`; no interaction depends on animation or color alone.

## Implementation boundaries

- Likely touch points: `src/app/globals.css`, `src/app/layout.tsx`, current screen files under `src/app/(app)`, `src/app/(admin)/catalog/page.tsx`, auth screens under `src/app/(auth)`, and a small shared app-shell component/style. Move or wrap the root dashboard only if needed to share the shell without changing its route or data contract.
- Existing APIs, field names, cookies, server ownership checks, role checks, and privacy behavior remain the source of truth. Do not send `user_id` from the browser or add PII to affiliate URLs.
- Existing auth and E2E changes are pre-existing work and must remain intact.
- The existing dashboard Quick Note is a real three-input flow: select a relative, select an interaction type, and enter a note; it posts the selected ID, type, current UTC time, and note to `/api/interactions`. Keep that contract and make its controls easy to reach.

## Builder choices after approval

- Inspect every existing route and interaction before changing its markup; preserve working data flows.
- Prefer the smallest shared shell and styles that remove per-page visual drift. Avoid a broad component rewrite.
- Validate the finished UI with the taste-skill app lint/inspector, visual screenshots at 1440/768/390, and the repository's relevant typecheck/E2E checks. Report any check that cannot run due to services.

## Open risks to resolve during implementation

- The dashboard currently renders a blank/empty data state when `/api/dashboard` cannot load; the app shell should redirect anonymous sessions before rendering it and keep a local error state for authenticated fetch failures.
- Plus Jakarta Sans and Be Vietnam Pro are not currently in the repository. Keep font delivery local and deterministic; include the licenses with any vendored font files.
- The catalog admin route is isolated from the user shell today; preserve its server-side role enforcement while sharing the visual language.
