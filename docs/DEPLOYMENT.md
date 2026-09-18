# Deploying to Vercel

How the live site is put together, and the one-time setup. Everything here is on free plans.

## How publishing works

```
Writer's desk (live site)
   │  save = one commit
   ▼
content/desk branch ──► pull request "Content from the writer's desk"
                          │  workflow "Publish content":
                          │   1. only data/, content/, public/covers/ changed?
                          │   2. npm run validate:content
                          │   3. npm run build (every story page renders)
                          │   4. merge into main (merge commit)
                          ▼
                        main ──► Vercel deploys ──► live, about 2–4 minutes after saving
```

Nothing reaches `main` without a pull request. Code changes go through normal pull requests,
checked by the **CI** workflow (lint, types, unit tests, content, build, end-to-end and
accessibility tests). Vercel gives every pull request its own preview address.

## One-time setup

### 1. A second, production database (Upstash, free)

Keep local testing and the live site apart. In <https://console.upstash.com>, **Create Database**:
name `once-upon-a-time-prod`, same region as before (US East is close to Vercel's default),
**Free** plan. Keep its **REST URL** and **REST token** for step 4.

### 2. A token that lets the site commit content (GitHub, free)

1. Go to <https://github.com/settings/personal-access-tokens/new> (a **fine-grained** token).
2. **Token name:** `once-upon-a-time content`. **Expiration:** up to a year; set a reminder to renew it.
3. **Repository access:** *Only select repositories* → `once-upon-a-time`.
4. **Permissions → Repository permissions:**
   - **Contents:** Read and write
   - **Pull requests:** Read and write
   - (Metadata: Read-only is added automatically.) Nothing else.
5. **Generate token** and copy it (shown once). This token can only touch this one repository.

### 3. Import the project into Vercel

1. Sign up at <https://vercel.com/signup> with **Continue with GitHub** (Hobby plan is free).
2. **Add New… → Project**, then import `wesely1996/once-upon-a-time`. Grant Vercel access to that
   repository when GitHub asks.
3. Framework preset: **Next.js** (detected). Leave build settings as they are.
4. Before clicking **Deploy**, open **Environment Variables** and add the values from step 4 below.
   (Or deploy first and add them under *Settings → Environment Variables*, then redeploy.)

### 4. Environment variables (Vercel → Settings → Environment Variables)

Set these for the **Production** environment:

| Name | Value |
|---|---|
| `AUTH_SECRET` | a **new** random value, not the local one: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `UPSTASH_REDIS_REST_URL` | from step 1 |
| `UPSTASH_REDIS_REST_TOKEN` | from step 1 |
| `AUTH_GITHUB_ID` | your OAuth app's Client ID |
| `AUTH_GITHUB_SECRET` | a **new** client secret generated for production in the OAuth app |
| `WRITER_GITHUB_LOGINS` | `wesely1996` |
| `CONTENT_BACKEND` | `github` |
| `GITHUB_CONTENT_TOKEN` | the token from step 2 |
| `GITHUB_CONTENT_REPO` | `wesely1996/once-upon-a-time` |

Never set `AUTH_ALLOW_DEV_WRITER` on Vercel (it's ignored in production anyway).

Preview deployments (one per pull request) don't need any of these: they show the stories, and
sign-in and the writer's desk are simply unavailable there.

### 5. Point GitHub sign-in at the live site

In the OAuth app (GitHub → Settings → Developer settings → OAuth Apps → *Once Upon a Time*):

- **Homepage URL:** `https://<your-project>.vercel.app`
- **Authorization callback URL:** keep `http://localhost:3000/auth/github/callback` and
  **Add callback URL** `https://<your-project>.vercel.app/auth/github/callback`

### 6. Let the publish workflow merge

Repository → **Settings → Actions → General → Workflow permissions**: choose
**Read and write permissions**, then **Save**. (The workflow asks only for `contents` and
`pull-requests` write access, and only on the writer's desk pull requests.)

### 7. Check it

```bash
vercel env pull .env.production.local
```

Optional; or simply open the site and:

1. **Sign in → Sign in with GitHub** lands on the Writer's desk.
2. Create a draft and save: the desk shows "Recent changes are on their way to the site",
   and a pull request appears on GitHub.
3. The **Publish content** check goes green and merges it, and Vercel deploys.

## Costs and limits to know about

- **Vercel Hobby** is free for personal, non-commercial sites. Once subscriptions or payments
  are added, the site needs **Vercel Pro**.
- **Upstash Free:** 256 MB and 500K commands a month per account; far above what this site uses.
- **GitHub Actions:** private repositories get 2,000 free minutes a month. A publish run takes
  about 2 minutes, a full CI run about 6.
