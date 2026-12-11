# Deployment Guide — PDP Portfolio

## 1. Platform, Workspace Split & Production URL
- **Workspace Layout:** Two independent sibling projects under `github-portfolio/`:
  - `github-pages/`: Public portfolio Git repository (`pdp212/pdp212.github.io`) validated by GitHub Actions and deployed to Cloudflare Workers Static Assets (`_site/`).
  - `video-pipeline/`: Standalone local video delivery desktop/CLI app targeting `../github-pages/data/work-manifest.json` (never committed or deployed to GitHub or Cloudflare).
- **Platform:** Cloudflare Workers Static Assets (Git integration via `wrangler.jsonc`, serving `_site/` with `_headers`)
- **Production URL:** [https://alopdp.com/](https://alopdp.com/) (with `www.alopdp.com` and `portfolio.alopdp.com` routed as aliases)
- **Repository:** `pdp212/pdp212.github.io`
- **Branch:** `main`
- **Root Domain:** Custom domains `alopdp.com`, `www.alopdp.com`, and `portfolio.alopdp.com`, served from root (`/`) without subpath prefix.

## 2. CI/CD Architecture (Cloudflare Workers Builds + GitHub Actions Gate)
Every push to `main` triggers Cloudflare Workers Builds to validate, build `_site/`, and deploy live to `https://alopdp.com/`, alongside a GitHub Actions validation gate.

```
git push origin main
       │
       ├─► GitHub Actions (.github/workflows/deploy.yml)
       │      ├─► 1. node scripts/validate.js
       │      └─► 2. node scripts/build-pages.js
       │
       └─► Cloudflare Workers Builds (wrangler.jsonc)
              ├─► 1. Build: node scripts/validate.js && node scripts/build-pages.js
              ├─► 2. Deploy: npx wrangler deploy (uploads _site/ + _headers)
              └─► Production: https://alopdp.com/
```

## 3. Security & Secret Management
- **Static Hosting Isolation:** Cloudflare Workers Static Assets serves only the allowlisted `_site/` directory (`wrangler.jsonc` is excluded from `_site/`). No secret keys or private tokens are packaged into production assets.
- **`.env` Protection:** Protected by `.gitignore` (`.env`, `.env.*`, `.env.local`). Secrets are strictly confined to local developer environments (for media upload tools).
- **No Client Secrets:** Cloudflare R2 streams and media manifests are accessed via public CDN endpoints without requiring embedded client tokens.

## 4. Local Quality & Regression Suite
Before committing and pushing code changes, run the mandatory verification suite:

```bash
# Core integrity & rule validation
node scripts/validate.js

# Profile & contact data consistency
node scripts/test_profile_consistency.js

# Home hero & featured screening verification
node scripts/test_home_update.js

# Floating navigation bar behavior
node scripts/test_floating_header.js

# WORK cinema auto-scroll, fullscreen & audio
node scripts/test_work_cinema.js
```

## 5. Deployment Workflow
For all future updates, follow this streamlined workflow:

```bash
# 1. Verify all tests pass locally
npm run test

# 2. Stage updated files
git add .

# 3. Commit with semantic convention
git commit -m "feat: update portfolio features"

# 4. Push to main to trigger automatic GitHub Actions build & deployment
git push origin main
```

Monitor live deployment progress under the **Actions** tab on GitHub:
`https://github.com/pdp212/pdp212.github.io/actions`

## 6. Rollback Procedures
If an unexpected issue occurs in production:

### Method A: GitHub Actions Deployment Rollback (Zero Downtime)
1. Go to repository **Deployments** on GitHub: `https://github.com/pdp212/pdp212.github.io/deployments`
2. Select the previous stable deployment from history.
3. Click **Restore** to re-activate that exact immutable deployment artifact.

### Method B: Git Revert (Standard Source Rollback)
1. Identify the commit hash to revert (`git log --oneline -5`).
2. Create a revert commit:
   ```bash
   git revert HEAD --no-edit
   ```
3. Push to `main`:
   ```bash
   git push origin main
   ```
4. GitHub Actions will validate the reverted state and deploy the prior stable build. Do **NOT** force-push (`--force`) to maintain linear audit history.
