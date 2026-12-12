# Vercel: the staging site

The staging site runs on demo data only: never real student data. Real student data runs only on
the production project, after the pilot checklist is met.

## What is set up (13 December 2026)

- **Project:** `hingaweb-staging` in the `deraj2` scope, linked to this folder (`.vercel/`, which
  git ignores). No Git repository is connected, so a push deploys nothing. Every deployment is made
  with the CLI.
- **Address:** <https://hingaweb-staging.vercel.app>, an alias on the current preview deployment.
- **Builds:** `npm run build:vercel` (`scripts/vercel-build.js`). A preview runs `npm run build`. A
  production deployment runs `npm run build:pilot`, which refuses while any placeholder or
  provisional value remains. The first CLI deploy went to production and was refused this way; it
  stays in the deployment list as "Error".
- **Environment variables, Preview only:**

  | Variable                        | Value                                      |
  | ------------------------------- | ------------------------------------------ |
  | `VITE_SUPABASE_URL`             | `https://tjlxojwqjjgomgeglxdf.supabase.co` |
  | `VITE_SUPABASE_PUBLISHABLE_KEY` | hingaweb-staging's publishable key         |
  | `VITE_DEMO_CONTENT`             | `true` (see below)                         |

  `VITE_DEMO_CONTENT=true` shows the real hotlines, labelled by network (NCMH 1553, 0917 899 8727
  and 0919 057 1553, then 911), and fictional office details that each say they are a sample
  (`docs/demo.md`).

  Nothing is set for Production or Development. Never add a secret key, the `service_role` key, or
  any other secret: every `VITE_` variable is built into the public JavaScript.

- **Deployment Protection:** Vercel Authentication off (decided 12 December), password protection
  off. Anyone with the address can open the site.
- **Node.js:** 24.x, as in `package.json`.
- **`vercel.json`:** the CSP allows connections only to the hingaweb-staging Supabase address. The
  file is shared with production, so a production site on another Supabase project needs that
  project's address there instead.
- **Search engines:** `vercel.json` sends `X-Robots-Tag: noindex` on the host
  `hingaweb-staging.vercel.app` only, so a production address is not affected. Vercel adds the same
  header on each deployment's own address.
- **`.vercelignore`:** keeps `.env` files, `.dev-totp.json`, `.staging-accounts.json` and
  `supabase/.temp` out of every upload.

## Redeploy

From the repo root, on the branch to deploy, with everything committed:

```powershell
npx vercel deploy --yes --environment preview
npx vercel alias set <the new deployment's address> hingaweb-staging.vercel.app
```

- Always pass `--environment preview`. Without it the CLI can make a production deployment, which
  `build:pilot` refuses.
- Then open <https://hingaweb-staging.vercel.app>: the landing page, `/help` with the network off,
  and `/staff/login`. Phones that opened the site before get the new version the next time they
  open it online (the service worker updates itself).

## Do not

- Do not run `npx vercel env pull`. It writes the project's Development variables over
  `.env.local`, and the local stack's settings would be lost.
- `npx vercel link` writes a short-lived `VERCEL_OIDC_TOKEN` into `.env.local`. Nothing in the app
  uses it, so you can delete that line.
- Do not set `VITE_DEMO_CONTENT` for Production.
