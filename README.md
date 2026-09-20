# Once Upon a Time

A digital library of short, interlinked stories set in **Vermunt**, a high-fantasy world
of dwarf-holds and burning wastes, fog-bound free cities and fading elven courts.

Readers browse the library by **region** and **era**, follow threads from one tale to
the next, and read in a calm, book-like layout. A writer account
publishes new stories from a web form. Nobody edits files or databases by hand.

> **Status:** early development. See the [roadmap](#roadmap).

## Features

- **Library**: every story with its era, in-world date, region and reading time;
  filter by region (sub-regions included) and era, and sort by chronology, newest or title.
  Filters live in the URL, so any view can be shared.
- **World map**: the author's map of Vermunt, with every nation clickable, and detail maps for
  nations with provinces (Zarkatal). Choose a nation or province to see its tales.
- **Timeline**: every era of the world, with its stories in order.
- **Reading view**: typographic MDX rendering, links between stories with computed
  backlinks, and previous/next navigation through world chronology.
- **Reading settings**: Paper, Sepia and Night themes (or follow the device), four typefaces,
  six sizes, line spacing, margins and alignment. Saved on the device and applied
  before the page paints, so there's no flash.
- **Three levels of access**: free for everyone; **members**, free but only with an account; and
  **premium** for subscribers. Restricted tales show a teaser to everyone else. The page stays fast and
  static, and the rest of the text is only fetched once the reader's access is confirmed, so it never
  reaches anyone else. Set `DEMO_MEMBERSHIP=1` to add a "Try a membership" account for trying premium
  before payments exist.
- **The World**: characters and locations with their own pages, pictures and descriptions, linked
  from stories (and each other) by writing `@their-address` in the text.
- **Writer profiles**: every account can choose an alias, a name, a few words and a portrait
  (`/settings/profile`). A writer's byline links to their profile at `/profiles/<alias>`, which lists
  their tales. Readers can have a profile too.
- **Content validation**: one command checks that every reference between stories,
  regions and eras is intact.

## Tech stack

| | |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) App Router · React 19 · TypeScript (strict) |
| Rendering | Cache Components: static pages, tag-based revalidation, streamed dynamic parts |
| Styling | Tailwind CSS v4 + `@tailwindcss/typography` |
| Content | JSON metadata + MDX story bodies, validated with Zod 4 |
| Runtime store | Upstash Redis (accounts & reader settings) |
| Tests | Vitest (unit) · Playwright + axe-core (end-to-end, accessibility) |
| Hosting | Vercel (preview per PR, production on `main`) |

## Getting started

Requires **Node 22+** and npm.

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>. Reading needs no configuration. To sign in locally, create
`.env.local` (see `.env.example`):

```bash
AUTH_SECRET=<32+ random characters>
AUTH_ALLOW_DEV_WRITER=1
```

Then use **Sign in** in the header:

- **One sign-in** with Google or GitHub for everyone. Reading needs no account; signing in keeps
  reading settings with the account. Writers and the admin land at the desk, readers in the library.
- **Writers**: sign in with Google or GitHub. New writers join only through the admin's invite link
  (**Writer's desk → Writers**), which files a request; the site's admin (the GitHub usernames in
  `ADMIN_GITHUB_LOGINS`) approves or declines it there. Approved writers
  create, edit, preview and publish their own stories at the **Writer's desk** (`/admin`), and each
  story shows its writer's byline; the admin can edit and reassign any story.
- Locally, with `AUTH_ALLOW_DEV_WRITER=1`, test accounts need no password: a reader, a writer and the
  admin on the sign-in page, and "Join as a new test account" on the invite page for trying the approval flow.

Without Upstash Redis configured, accounts live in memory and reset when the dev server restarts.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run check` | Lint + typecheck + tests + content validation. Run before committing |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end and accessibility tests (Playwright) against a production build. First run: `npx playwright install chromium` |
| `npm run validate:content` | Check `data/` and `content/` for broken references and stale fields |
| `npm run check:services` | Check sign-in settings and the Upstash connection in `.env.local` (never prints secrets) |

## Content

The world (regions, eras, maps) lives in the repository. Stories live in the database on the live site;
`data/stories.json` and `content/stories/` are their backup and the seed for an empty database
(`npm run content:export`), and start out empty. The tests read `e2e/fixtures/` instead.

```
data/
  stories.json      story metadata: title, slug, era/year, region, links, free/premium…
  regions.json      nations of Vermunt, and provinces via parentId
  timeline.json     the calendar and its eras
  maps.json         the maps: artwork + clickable areas (world map, and detail maps such as Zarkatal)
content/stories/
  <story-id>.mdx    one body per story, named by its id (a ULID), not its slug
data/world.json     the World: characters and locations
content/world/
  <entry-id>.mdx    one account per world entry
public/covers/      cover images (optional)
public/maps/        map artwork (WebP)
```

To add a story by hand:

1. Generate an id: `node -e "console.log(require('ulid').ulid())"`
2. Write the body to `content/stories/<id>.mdx` (Markdown; MDX components allowed).
3. Add an entry to `data/stories.json`. Link other stories with `{ "targetId": "<id>", "kind": "sequel" }`.
   Kinds: `sequel`, `prequel`, `related`, `same-characters`, `mentions`. Backlinks appear automatically.
4. Run `npm run validate:content`. It reports broken references, and the correct
   `wordCount` / `readingMinutes` if they're stale.

### Maps

Each map in `data/maps.json` is a picture plus clickable areas drawn over it, in the picture's own
pixel coordinates:

- `image`: the artwork in `public/maps/` (WebP keeps them small) and its width and height.
- `regions`: for each nation or province, an SVG `path` (invisible; hovering shows the name) and
  `labelAt`, where its name tag and story count appear.
- A map with a `regionId` is a detail map of that region; it shows the region's provinces and gets
  its own page (`/map/zarkatal`).

To add a detail map for another nation: add its provinces to `regions.json` (with `parentId`),
put the picture in `public/maps/`, and add an entry to `maps.json`. `npm run validate:content`
checks every map: images exist, areas belong to the right map, and no region is left off.

## Project structure

```
app/                  routes (library, story pages, …)
components/           UI: library/, reader/, …
lib/content/          content API, schemas, queries, validation, storage adapters
lib/auth/             access policy (who can read premium stories)
lib/mdx/              MDX rendering and story components
lib/kv/, lib/users/   runtime store and account models
scripts/              CLI tools (content validation, database export)
docs/ARCHITECTURE.md  full blueprint and decisions
```

## Deployment

The site runs on Vercel at <https://vermunt.vercel.app>. On the live site, stories are stored in
the Upstash database: a save from the writer's desk is live within seconds, and the edit page keeps
the last 20 versions of each story for restoring. Setup and costs: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

Pages and components never read files directly. They go through `@/lib/content`,
which sits on swappable storage adapters (local files for development; the database in
production). See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Roadmap

- [x] **Phase 0**: scaffolding, content model, seed world
- [x] **Phase 1**: content pipeline, library and story pages, validation, tests
- [x] **Phase 2**: reader experience: designed library, world map, timeline, reading settings & themes
- [x] **Phase 3**: accounts (reader & writer), admin panel for writing stories
- [x] **Phase 4**: CI/CD, Vercel deployment, publishing from production via GitHub commits
- [x] **Phase 5**: groundwork for subscriptions (premium access, no payments yet)

## Contributing

Branches are named `feat/*`, `fix/*`, `chore/*` or `content/*`. Commits follow
[Conventional Commits](https://www.conventionalcommits.org). Changes land through pull requests,
merged with a merge commit.

`main` is protected by a local `pre-push` hook (`.githooks/`, installed by `npm install`) that
refuses direct pushes and force pushes to it. (GitHub's server-side branch rules need a paid
plan for private repositories.) Emergency override: `ALLOW_MAIN_PUSH=1 git push`.
