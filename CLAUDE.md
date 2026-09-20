@AGENTS.md

# Once Upon a Time — project guide

A "digital library" of short, interlinked stories set in **Vermunt**, a high-fantasy
world (Forgotten Realms × Warhammer Fantasy × Azeroth in tone). Readers browse and
read; a writer account creates/edits stories through `/admin`. Full blueprint and
decisions: `docs/ARCHITECTURE.md`.

## Stack
- Next.js 16 App Router, TypeScript strict, **Cache Components on** (`cacheComponents: true`)
- Tailwind CSS v4 — config lives in `app/globals.css` (`@theme`), no tailwind.config
- Zod 4 schemas are the source of truth for content shapes
- Upstash Redis (via Vercel Marketplace) for runtime per-user state — `lib/kv`
- npm, Node ≥ 22

## Commands
- `npm run dev` — dev server on :3000
- `npm run check` — lint + typecheck + tests + content validation (run before every commit)
- `npm test` — Vitest (pure logic in `lib/**/*.test.ts`)
- `npm run validate:content` — cross-checks data/*.json and content/stories/*.mdx
- `npm run validate:fixtures` — the same for the e2e fixture stories (`--stories e2e/fixtures`)
- `npm run test:e2e` — Playwright (desktop + mobile + accounts/writer) + axe, against a fresh production
  build on :3100 reading a throwaway copy of the content (`.e2e-content/`). Keep workers low.
- `npm run build` — production build; must stay green
- `npm run check:services` — verifies AUTH_* / GitHub sign-in / Upstash / Blob config from .env.local without printing secrets
- `vercel env run -e production -- npm run content:export` — copies the live database's stories into data/ and content/
- Redis store integration test (opt-in, dev database, throwaway keys):
  `CONTENT_REDIS_TEST=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run store.redis`

## Content model (files; the database mirrors it)
- `data/world.json` + `content/world/<id>.mdx` — the World: characters and locations (`WORLD_KINDS`
  in `lib/content/world.ts` adds more kinds). Same storage and rules as stories.
- `data/stories.json` — story metadata array (one row per story, Sheets/DB-shaped). **Empty**: the
  library is written in the live database; these files are a backup/seed (`npm run content:export`).
- `content/stories/<story-id>.mdx` — story body; filename is the ULID, never the slug
- `e2e/fixtures/` — the stories the tests read (`scripts/e2e-content.mjs` = real world data + these)
- `data/regions.json` (25 nations; provinces via parentId), `data/timeline.json` (five eras: Chaos,
  Gods, War of the Eternals, Darkness, Magic (current); years counted from the Age of Darkness, "AR"),
  `data/maps.json` (author's map art in `public/maps/` + invisible clickable paths, image pixel coords)
- Links between stories use `targetId` (ULID); backlinks are computed, never stored
- `@address` in any body links to a world entry or story (`lib/mdx/mentions.ts` remark plugin,
  index from `lib/content/mentions.ts`); unknown addresses stay plain text and `validate:content` warns
- `wordCount` / `readingMinutes` are derived — recompute on every body change

## Architecture rules
- App code (`app/`, `components/`) reads content **only** via `@/lib/content`
  (cached, tagged functions). Never import `fs` or `lib/content/adapters/*` there —
  ESLint enforces this. New backends = new adapter + switch in `lib/content/index.ts`.
- After any content write: `revalidateTag` with `contentTags` from `lib/content`.
- Production cannot write to disk (Vercel). Writes go through a writer adapter:
  `fs` locally, `github` (single atomic commit via GitHub API) in production.
- Server Components by default; `"use client"` only for real interactivity.
- Every Server Action re-checks auth (`requireWriter()`); layouts are not a security boundary.
- Access levels: `free` (anyone), `members` (any signed-in account), `premium` (read:premium).
  Decided only in `lib/auth/policy.ts` (`canReadFull`), on the server; gated body text must never be
  sent to a viewer who can't read it.
- Story bodies render server-side via `lib/mdx/render.tsx` (`@mdx-js/mdx` evaluate, GFM, smartypants).
  MDX components live in `lib/mdx/components.tsx`.
- `/stories/[slug]` prerenders every published slug and sets `instant = false` so unknown
  slugs return a real 404. `/stories` streams its URL-dependent list inside `<Suspense>`.
- Reader settings: localStorage + pre-paint inline script for everyone; synced to
  Redis for signed-in users. Keep pages static — don't read cookies in layouts.

## Accounts and the writer's desk
- Sessions: signed JWT cookie (`lib/auth/token.ts`, jose, HS256, 7 days) via `lib/auth/session.ts`.
  No auth framework. GitHub OAuth for writers via arctic (`app/auth/github/*`).
- `getViewer()` (`lib/auth/viewer.ts`) reads cookies: only call it inside <Suspense>, a route handler,
  a Server Action, or a route with `instant = false` (the admin routes).
- Members'/premium stories: the page (and the teaser) is static; `GatedRemainder`
  (`components/reader/gated-remainder.tsx`) streams inside <Suspense>, checks `canReadFull` and only then
  fetches the rest of the text; `AccessGate` explains what's missing. Free stories have no per-reader part.
- `DEMO_MEMBERSHIP=1` adds "Try a membership" (a guest account with a simulated active membership).
  Off by default; turning it on in production gives anyone premium access.
- Roles are worked out on every request (`effectiveRole`, `lib/auth/roles.ts`), never trusted from the cookie:
  admin = GitHub login in `ADMIN_GITHUB_LOGINS`; writer = stored `user.writer.status === "approved"`
  (requests and decisions: `lib/auth/writers.ts`, admin page `/admin/writers`); everyone else reads.
  Test accounts (dev-writer, dev-admin, dev-applicant-*) only with `AUTH_ALLOW_DEV_WRITER=1`, never on Vercel production.
- Sign-in: one page, Google and GitHub via arctic, one shared flow in `lib/auth/oauth.ts`; without `?next=`
  it lands by role (`landingFor`: writers/admin → /admin, readers → /stories). No guest account: visitors
  read as anonymous. The sign-in page only signs in. New writers join only through the admin's invite link (`/join/<secret>`,
  secret in Redis, shown and replaced on `/admin/writers`); a sign-in carrying a valid invite files the
  request (`requestWriterAccessWithInvite`). Account ids are `github:<id>` / `google:<sub>`; no account linking.
- Profiles: any account can set one (`lib/users/profiles.ts`): unique lower-case `alias` (claimed via
  `claimAlias`, key `alias:<alias>`), display name, bio, portrait. Editing: `/settings/profile`;
  public page `/profiles/<alias>` (writers' stories listed there). Cached reads + tags:
  `lib/users/public.ts` (`updateTag(profileTags.*)` after a save). Readers can have one too.
- Uploads go through `lib/images` (`readImageUpload` + `getImageStore(folder)`: Vercel Blob, else
  public/<folder> locally, nothing on Vercel without Blob). Covers use it via `lib/content/backend.ts`.
- Stories carry `authorId` + `authorName` (byline; the story page links it to the writer's profile). `canEditStory` (`lib/auth/policy.ts`): writers only
  their own, admins any (and they reassign via the form's "Written by"). Check it in every desk page and action.
- Every admin page and Server Action calls `getWriterOrRedirect` / `assertWriter` itself.
- Users + reader settings: `lib/users` (Upstash Redis; in-memory fallback in dev).
- Writes: `app/admin/actions.ts` → `parseStoryForm` → `checkStoryMdx` → `getStoryWriter()`
  (`lib/content/backend.ts`) → `buildStory` + `checkStory` (`lib/content/write.ts`) → `updateTag`.
  New writer backends implement `StoryWriter` and reuse `buildStory`/`checkStory`.
- Backends: `lib/content/backend.ts` picks fs or redis (CONTENT_BACKEND); both public reads and the desk
  go through it. Production uses redis (`lib/content/adapters/kv`, one generic document store per kind:
  `content:` stories, `world:` entries): index, bodies and the last 20 versions per document in Upstash; saves are one Lua script guarded by a version number (retried on a race);
  an empty database fills itself from the files; without Upstash (local, e2e) an in-memory store stands in,
  never on Vercel. Covers: Vercel Blob (`adapters/blob`) or public/covers locally. Nations, eras and maps
  always come from `data/`. `getStoryHistory()` + `restoreStoryVersion` restore a version (status kept).
  `npm run content:export` copies the database back to files. Setup: `docs/DEPLOYMENT.md`.
- Next keeps visited pages alive but hidden (<Activity>): reset state that must not survive a
  successful action (see `StoryForm`), and use visibility-aware selectors in Playwright.
- Never name a form field `id`, `action` or `method` (DOM clobbering of form properties).

## Design system ("iron-gall and verdigris")
- Tokens live in `app/globals.css`: `[data-theme=paper|sepia|night]` blocks, exposed to Tailwind as
  `bg-bg`, `bg-surface`, `text-ink`, `text-muted`, `text-accent`, `border-rule`, `text-rubric`.
  `lib/reader-settings/contrast.test.ts` parses these blocks and enforces WCAG AA; keep one
  declaration per line. Never hard-code colours in components.
- Type: `font-display` (Alegreya) for titles, `font-sans` (Alegreya Sans) for interface,
  `font-atlas` (Alegreya SC) only for map lettering, `font-reading` for story text (reader's choice).
  In-world years use the `.years` class (old-style figures).
- The atlas is the one bold element. Rubric red is used only for the story drop capital.
- Avoid: all-caps eyebrow labels, meta joined with "·", "→" appended to links, card shadows.
  Write meta as plain phrases ("Set in Varrow, in the Age of Crowns").
- Reading settings: `data-*` on <html>, set before paint by `lib/reader-settings/pre-paint-script.ts`
  (kept in sync with `dom.ts` by a test). Client state via `useReaderSettings()`.
- Maps (`components/map/world-map.tsx`) are Server Components over the author's artwork: areas are
  invisible SVG links (name tag on hover/focus, "N tales" markers). World map: traced nation shapes
  with a colour wash; detail maps (`/map/[mapId]`): approximate province areas, no wash. Dense link
  lists (map areas, region/era filters) use `prefetch={false}` to avoid server-render storms.
- The region/era names were read off the author's calligraphic maps; some spellings are unconfirmed.

## Conventions
- Conventional Commits (`feat(reader): …`, `fix(admin): …`, `content: …`, `chore: …`)
- Branches: `feat/*`, `fix/*`, `chore/*`, `content/*`; PRs via `gh pr create`; merged with a merge
  commit (the owner's preference; squash is also enabled). Never push or force-push to `main`:
  `.githooks/pre-push` blocks it; don't bypass it.
- Aesthetic: calm, typographic, book-like. Serif-led reading, restrained colour.
  Use the `frontend-design` / `impeccable` skills for UI work.
