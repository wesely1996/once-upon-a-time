# Architecture

## Decisions (2026-09-18)

| Topic | Decision |
|---|---|
| Framework | Next.js 16 App Router + TypeScript, Cache Components enabled |
| Styling | Tailwind v4 (CSS-variable theme tokens) + @tailwindcss/typography (Phase 1); shadcn/ui primitives restyled |
| Content | Metadata in `data/*.json`, bodies in `content/stories/<id>.mdx` |
| Production writes | **Stories in Upstash Redis** (`CONTENT_BACKEND=redis`): a save is validated, written atomically (Lua script, optimistic version check) and refreshes the cached pages via `updateTag`, so it's live at once with no redeploy. The last 20 versions of each story are kept and restorable. The database fills itself from the repository files on first use; `npm run content:export` writes it back to files. Covers go to Vercel Blob. (Replaced the Phase 4 GitHub-commit writer, whose PR-and-redeploy cycle took minutes per save.) |
| Deploy | **Vercel native Git integration**: preview per PR, production on `main` |
| Runtime store | **Upstash Redis via Vercel Marketplace**, set up early: users, reader settings, later subscriptions |
| Auth library | **Own session layer** (jose-signed cookie) + **arctic** for GitHub OAuth, instead of Auth.js (still beta in 2026) or Better Auth (needs a primary database). Everything behind `lib/auth` |
| Branch protection | GitHub rules need Pro on private repos: merge commits (squash also allowed), auto-delete merged branches; committed `pre-push` hook blocks direct and force pushes to `main` |
| Login (initial) | Two buttons on `/login`: **"Enter as reader"** (simulated demo reader account) and **"Sign in as writer"**. In production the writer path is real auth (GitHub OAuth + `WRITER_EMAILS` allowlist) because writer sessions can commit to the repo; locally both may be simulated |
| Repo | `wesely1996/once-upon-a-time` (private) |

## Layers

```
app/ & components/          UI — Server Components by default
        │  imports only
        ▼
lib/content (index.ts)      cached + tagged read API ('use cache', cacheTag)
        │
lib/content/repository.ts   StoryRepository / WorldRepository interfaces
        │
lib/content/adapters/       fs (development) · kv (Upstash Redis, production) · blob (covers)

lib/auth    policy.ts → canReadFull(story, viewer)        (Phase 3/5)
lib/users   User, Viewer, Entitlement, UserRepository     (Redis impl, Phase 3)
lib/kv      Upstash Redis client (null when unconfigured)
lib/reader-settings  schema, options, pre-paint script, client store
```

## Folder structure (target)

```
app/
  page.tsx                         landing / library front
  stories/page.tsx                 library + URL-driven filters
  stories/[slug]/page.tsx          reading view
  map/page.tsx · timeline/page.tsx · settings/page.tsx · login/page.tsx
  admin/{layout,page}.tsx          writer-only
  admin/stories/new, admin/stories/[id]/{edit,preview}
  admin/actions.ts                 Server Actions
  sitemap.ts · robots.ts · feed.xml/route.ts
components/{layout,library,map,reader,admin,ui}/
lib/{content,auth,users,kv,reader-settings,mdx}/
content/stories/*.mdx · data/*.json · public/{covers,map}/
scripts/validate-content.ts
.github/workflows/{ci,content-check}.yml · .github/dependabot.yml
```

## Routes

| Route | Purpose | Data |
|---|---|---|
| `/` | Landing: latest stories, era strip, map teaser | stories, timeline, map |
| `/stories` | Library grid + filters (`?region=&era=&from=&to=&sort=`) | stories, regions, timeline, map |
| `/stories/[slug]` | Reading view + settings panel + linked stories | story, body (gated), links |
| `/map` | Clickable world map → filtered library | map, regions, counts |
| `/timeline` | Stories by era, chronologically | timeline, stories |
| `/settings` | Reading preferences, account | reader settings, session |
| `/login` | Reader (demo) / writer sign-in | — |
| `/admin/**` | Dashboard, create, edit, preview, publish | all stories incl. drafts |

## Write pipeline (Phase 3–4)

`requireWriter()` → Zod validate → slug/ID sanitise → optimistic lock on `updatedAt`
→ derive `wordCount`/`readingMinutes`/excerpt → adapter write (fs: temp file + rename
under a lock; github: single commit of JSON + MDX + cover) → `revalidateTag`.

## Premium gating (Phase 5, design)

`access: "premium"` stories are listed normally with a badge. The page shell is
static; the body streams inside `<Suspense>` and `canReadFull()` decides on the server
whether to render the full body or the first `teaserParagraphs` + `PremiumGate`.
Entitlements come from `User.subscription` (Stripe webhook → Redis, later).

## Phases

0. Scaffolding, content layer, seed data, repo ✅
1. MDX pipeline, `/stories` + `/stories/[slug]`, links/backlinks, teaser gating, Vitest, `validate-content` ✅
2. Reader UX: designed library + filters, atlas map, timeline, reading settings + themes, Playwright + axe ✅
3. Auth (reader demo + writer), Redis user repo, account-synced reading settings, admin CRUD with fs writer ✅
4. CI (`ci.yml`), sitemap/robots/RSS, Vercel setup guide (`docs/DEPLOYMENT.md`) ✅; live at vermunt.vercel.app
5b. Stories in the database: instant saves, version history and restore, covers in Vercel Blob ✅
5. Subscription readiness: per-reader streamed premium text, members notice, demo membership ✅
