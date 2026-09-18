# Once Upon a Time

A digital library of short, interlinked stories set in **Vermunt**, a high-fantasy world
of dwarf-holds and burning wastes, fog-bound free cities and fading elven courts.

Readers browse the library by **region** and **era**, follow threads from one tale to
the next, and read in a calm, book-like layout. A writer account (coming in Phase 3)
publishes new stories from a web form. Nobody edits files or databases by hand.

> **Status:** early development. See the [roadmap](#roadmap).

## Features

- **Library**: every story with its era, in-world date, region and reading time;
  filter by region (sub-regions included) and era, and sort by chronology, newest or title.
  Filters live in the URL, so any view can be shared.
- **World map**: an atlas of Vermunt. Choose a region to see its tales.
- **Timeline**: every era of the world, with its stories in order.
- **Reading view**: typographic MDX rendering, links between stories with computed
  backlinks, and previous/next navigation through world chronology.
- **Reading settings**: Paper, Sepia and Night themes (or follow the device), four typefaces,
  six sizes, line spacing, margins and alignment. Saved on the device and applied
  before the page paints, so there's no flash.
- **Free and premium stories**: premium tales show a teaser to readers without access.
  The gate is enforced on the server, so the full text is never sent.
- **Content validation**: one command checks that every reference between stories,
  regions and eras is intact.

## Tech stack

| | |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) App Router · React 19 · TypeScript (strict) |
| Rendering | Cache Components: static pages, tag-based revalidation, streamed dynamic parts |
| Styling | Tailwind CSS v4 + `@tailwindcss/typography` |
| Content | JSON metadata + MDX story bodies, validated with Zod 4 |
| Runtime store | Upstash Redis (accounts & reader settings, from Phase 3) |
| Tests | Vitest (unit) · Playwright + axe-core (end-to-end, accessibility) |
| Hosting | Vercel (preview per PR, production on `main`) |

## Getting started

Requires **Node 22+** and npm.

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>. No environment variables are needed for local reading.
Copy `.env.example` to `.env.local` once later phases need secrets.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run check` | Lint + typecheck + tests + content validation. Run before committing |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end and accessibility tests (Playwright) against a production build. First run: `npx playwright install chromium` |
| `npm run validate:content` | Check `data/` and `content/` for broken references and stale fields |

## Content

All content lives in the repository. Until the writer panel exists, stories are added by hand:

```
data/
  stories.json      story metadata: title, slug, era/year, region, links, free/premium…
  regions.json      regions of Vermunt (sub-regions via parentId)
  timeline.json     the calendar and its eras
  map.json          SVG shapes for the world map
content/stories/
  <story-id>.mdx    one body per story, named by its id (a ULID), not its slug
public/covers/      cover images (optional)
```

To add a story by hand:

1. Generate an id: `node -e "console.log(require('ulid').ulid())"`
2. Write the body to `content/stories/<id>.mdx` (Markdown; MDX components allowed).
3. Add an entry to `data/stories.json`. Link other stories with `{ "targetId": "<id>", "kind": "sequel" }`.
   Kinds: `sequel`, `prequel`, `related`, `same-characters`, `mentions`. Backlinks appear automatically.
4. Run `npm run validate:content`. It reports broken references, and the correct
   `wordCount` / `readingMinutes` if they're stale.

## Project structure

```
app/                  routes (library, story pages, …)
components/           UI: library/, reader/, …
lib/content/          content API, schemas, queries, validation, storage adapters
lib/auth/             access policy (who can read premium stories)
lib/mdx/              MDX rendering and story components
lib/kv/, lib/users/   runtime store and account models
scripts/              CLI tools (content validation)
docs/ARCHITECTURE.md  full blueprint and decisions
```

Pages and components never read files directly. They go through `@/lib/content`,
which sits on swappable storage adapters (local files today; GitHub commits in
production; Google Sheets or a database later). See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Roadmap

- [x] **Phase 0**: scaffolding, content model, seed world
- [x] **Phase 1**: content pipeline, library and story pages, validation, tests
- [x] **Phase 2**: reader experience: designed library, world map, timeline, reading settings & themes
- [ ] **Phase 3**: accounts (reader & writer), admin panel for writing stories
- [ ] **Phase 4**: CI/CD, Vercel deployment, publishing from production via GitHub commits
- [ ] **Phase 5**: groundwork for subscriptions (premium access, no payments yet)

## Contributing

Branches are named `feat/*`, `fix/*`, `chore/*` or `content/*`. Commits follow
[Conventional Commits](https://www.conventionalcommits.org). Changes land through pull requests,
which are squash-merged.

`main` is protected by a local `pre-push` hook (`.githooks/`, installed by `npm install`) that
refuses direct pushes. Emergency override: `ALLOW_MAIN_PUSH=1 git push`.
