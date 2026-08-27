# Deploying to Vercel

The site is a static Vite build. No server, no environment variables, no
database. Vercel detects everything on its own.

## 1. Push to GitHub

Create an empty repo on github.com first — **no** README, .gitignore or licence,
this project already has them. Then:

```bash
cd ~/portfolio/portfolio-site
git init
git add -A
git commit -m "portfolio"
git branch -M main
git remote add origin https://github.com/aniket-311211/portfolio.git
git push -u origin main
```

Expect the push to take a minute or two — about 31 MB of video, images and the
3D model go with it. That is well inside GitHub's limits.

## 2. Deploy

1. **vercel.com** → sign in **with GitHub**.
2. **Add New… → Project** → import the `portfolio` repo.
3. **Project Name** decides your URL: `<name>.vercel.app`. Pick it deliberately —
   `aniket-khatua` gives `aniket-khatua.vercel.app`. It can be renamed later in
   Settings, and the old URL keeps redirecting.
4. Framework preset should already read **Vite**. Build command `npm run build`,
   output directory `dist`. Leave them alone.
5. **Deploy.**

First build takes 2–4 minutes, mostly uploading assets. Later ones are faster.

## 3. The origin is handled for you

`canonical`, `og:url` and `og:image` need absolute URLs. Rather than hard-coding
one, `vite.config.js` reads Vercel's `VERCEL_PROJECT_PRODUCTION_URL` at build
time and stamps it into `index.html`. Nothing to edit — and if you attach a
custom domain later, the next build picks that up automatically.

To build with a specific origin anywhere else:

```bash
SITE_ORIGIN=https://example.com npm run build
```

## 4. Check these once it's live

- Scroll the whole page. Four sections load lazily, so confirm the drum, the
  skills orrery, the stage gallery and the phoenix all appear.
- Open a project on the drum → the shatter → the demo reel, then go back.
- Press play on the music dock.
- Open it on a phone.
- Paste the URL into WhatsApp or LinkedIn and confirm the preview card shows
  the photo. If it's blank, re-scrape at
  https://developers.facebook.com/tools/debug/ and
  https://www.linkedin.com/post-inspector/
- Run Lighthouse (Chrome DevTools → Lighthouse → Mobile) as a baseline.

## 5. Updating it later

```bash
cd ~/portfolio/portfolio-site
# edit — most content lives in src/data/content.js
npm run dev            # check at localhost:5173
git add -A
git commit -m "what changed"
git push
```

Every push to `main` goes live in about a minute. Pushes to any other branch get
their own preview URL, which is the safe way to try something risky:

```bash
git checkout -b try-something
git push -u origin try-something
```

If a deploy ever goes wrong: Vercel → Deployments → pick the last good one →
**Promote to Production**. Instant rollback.
