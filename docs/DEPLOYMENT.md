# Deploying to Vercel

How the live site is put together, and the setup behind it. Everything here is on free plans.

The live site: **<https://vermunt.vercel.app>** (Vercel team `ni-t1`, project `once-upon-a-time`).

## How it fits together

```
Writer's desk (live site)
   │  save: checked (schema, links, era, the text renders), then one atomic write
   ▼
Upstash Redis ─ stories, their text, the last 20 versions of each ─► pages refresh at once
Vercel Blob   ─ cover images
repository    ─ nations, eras, maps (data/*.json), and the stories the database started from
```

- **Stories live in the database.** A save is live in the library within seconds; no pull
  request, no redeploy. Every save keeps the version it replaced, and the edit page can restore
  any of the last 20.
- **Pages stay static and fast.** Reads are cached and tagged; a save refreshes only the pages it
  affects, so the database is read when something changed, not on every visit.
- **The database fills itself.** On first use, an empty database is filled from
  `data/stories.json` and `content/stories/*.mdx`. After that the files are only a backup: bring
  them up to date with `vercel env run -e production -- npm run content:export`, then commit the
  result through a pull request.
- **Code changes** go through pull requests, checked by the **CI** workflow (lint, types, unit
  tests, content, build, end-to-end and accessibility tests). Merging into `main` deploys.
  Preview deployments read the story files (the database and Blob store are production-only).

## Setup (done once; kept here for reference)

### 1. Import the project into Vercel

1. Sign up at <https://vercel.com/signup> with **Continue with GitHub** (Hobby plan is free).
2. Give Vercel's GitHub app access to `wesely1996/once-upon-a-time` (GitHub → Settings →
   Applications → Vercel → Configure), then import the repository. Next.js is detected; leave the
   build settings as they are.
3. Give the project a public address under **Settings → Domains**. The team address
   (`…-ni-t1.vercel.app`) is behind Vercel's sign-in; this site uses `vermunt.vercel.app`.

### 2. Storage (Vercel → Storage, or the CLI)

Both connected to **Production only**, so local testing and previews never touch live data.

- **Upstash for Redis**, Free plan. Adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
  `vercel integration add upstash/upstash-kv --plan free -e production --no-env-pull`
- **Vercel Blob**, public store, for cover images. Adds `BLOB_READ_WRITE_TOKEN`.
  `vercel blob create-store once-upon-a-time-covers --access public -e production`

### 3. Environment variables (Vercel → Settings → Environment Variables, Production)

| Name | Value |
|---|---|
| `CONTENT_BACKEND` | `redis` |
| `AUTH_SECRET` | a **new** random value, not the local one: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `AUTH_GITHUB_ID` | the production GitHub OAuth app's Client ID |
| `AUTH_GITHUB_SECRET` | that app's client secret |
| `AUTH_GOOGLE_ID` | the Google OAuth client's ID (step 4b) |
| `AUTH_GOOGLE_SECRET` | that client's secret |
| `ADMIN_GITHUB_LOGINS` | `wesely1996`: the admin, who approves new writers |

Never set `AUTH_ALLOW_DEV_WRITER` or `DEMO_MEMBERSHIP` on Vercel: the first is ignored in
production, the second gives anyone premium stories.

### 4. GitHub sign-in for the live site

A separate OAuth app for production (GitHub → Settings → Developer settings → OAuth Apps), so
the local one keeps its localhost callback:

- **Homepage URL:** `https://vermunt.vercel.app`
- **Callback URL:** `https://vermunt.vercel.app/auth/github/callback` (no wildcard matching)

### 4b. Google sign-in (Google Cloud, free)

1. <https://console.cloud.google.com> → create a project (e.g. *Once Upon a Time*).
2. **APIs & Services → OAuth consent screen** (Google Auth Platform): app name *Once Upon a Time*,
   your email as support and developer contact, audience **External**. Only the basic scopes are
   used (`openid`, `profile`, `email`), so no verification review is needed. **Publish the app**
   (Audience → *Publish app*); in *Testing* mode only listed test users can sign in.
3. **Clients → Create client → Web application**, name *vermunt.vercel.app*:
   - **Authorised JavaScript origins:** `https://vermunt.vercel.app`
   - **Authorised redirect URIs:** `https://vermunt.vercel.app/auth/google/callback`
     (add `http://localhost:3000/auth/google/callback` too to try it locally)
4. Copy the **Client ID** and **Client secret** into `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`.

### Writers and the admin

New writers join only through the admin's invite link, shown (with Copy and "Make a new link")
under **Writer's desk → Writers**. Opening it and signing in with Google or GitHub sends a request;
they can't write until the admin approves it there (the menu shows how many are waiting). The
sign-in page itself only signs people in. Declining makes the account a plain reader again. The admin can also withdraw access later; the writer's stories stay published. Each
story belongs to its writer, who alone can edit it; the admin can edit any story and credit it to
another writer ("Written by"). Stories saved before authorship existed have no byline until the
admin saves them once (they're credited to the admin by default).

### 5. Redeploy and check

Changed variables take effect on the next deployment (Deployments → the latest → **Redeploy**,
or `vercel redeploy <deployment-url> --target production`). Then:

1. **Sign in → Sign in with GitHub** lands on the Writer's desk.
2. Edit a story and save: the desk says "It's live in the library", and the story page shows the
   change straight away.
3. Save again: the first version appears under **Earlier versions** on the edit page.

## Costs and limits to know about

- **Vercel Hobby** is free for personal, non-commercial sites. Once subscriptions or payments
  are added, the site needs **Vercel Pro**.
- **Upstash Free:** 256 MB and 500K commands a month; the site reads the database only when
  something has changed, so it uses a tiny fraction of that.
- **Vercel Blob (Hobby):** a free allowance of storage and transfer, far above a few covers.
- **GitHub Actions:** private repositories get 2,000 free minutes a month; a CI run takes about 6.
