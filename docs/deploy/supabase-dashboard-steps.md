# Supabase dashboard steps: hingaweb-staging

For whoever sets up the hosted Supabase project for staging. These are the settings the CLI does
not push (`supabase db push` sends only the migrations).

- **Project:** hingaweb-staging (Singapore).
- **Demo data only.** Real student data never runs on staging or on a Vercel preview. It goes
  only on the production project, after the staging-to-pilot checklist in the runbook is met.
- **Fixed address:** `https://hingaweb-staging.vercel.app`. It is the only origin used for the Site
  URL, the redirect URLs, `ALLOWED_ORIGIN`, `SITE_URL` and the Content Security Policy.
- **Secrets:** type each secret straight into its dashboard field or a terminal prompt. Never paste
  one into chat, a file, a commit or Vercel. The browser gets only the project URL and the
  publishable key.

Each setting lists its key in `supabase/config.toml` (the local stack), so the hosted value can be
checked against the repo. Dashboard labels move from time to time: if one is not where this page
says, search the Authentication settings for it.

## 1. URL configuration

Authentication → URL Configuration

| Setting       | Value                                                  | config.toml                             |
| ------------- | ------------------------------------------------------ | --------------------------------------- |
| Site URL      | `https://hingaweb-staging.vercel.app`                  | `auth.site_url` (local: localhost:5173) |
| Redirect URLs | `https://hingaweb-staging.vercel.app/**`, and no other | `auth.additional_redirect_urls`         |

Staff invitations (the `admin-accounts` function) link to `/staff/setup` on this address. Students
sign in with a 6-digit code, so they never follow a link.

## 2. Email sign-in

Authentication → Sign In / Providers → Email (and "User Signups" on the same page)

| Setting                    | Value                                | config.toml                         |
| -------------------------- | ------------------------------------ | ----------------------------------- |
| Email provider             | On                                   | `auth.email.enable_signup`          |
| Allow new users to sign up | On (students register themselves)    | `auth.enable_signup`                |
| Confirm email              | On                                   | `auth.email.enable_confirmations`   |
| Secure email change        | On                                   | `auth.email.double_confirm_changes` |
| Secure password change     | Off                                  | `auth.email.secure_password_change` |
| Minimum password length    | 12 (staff passwords)                 | `auth.minimum_password_length`      |
| Password requirements      | No required characters               | `auth.password_requirements = ""`   |
| Email OTP expiration       | 600 seconds (the screens say 10 min) | `auth.email.otp_expiry`             |
| Email OTP length           | 6                                    | `auth.email.otp_length`             |

Leave off: phone sign-in, anonymous sign-ins, manual linking, every external (social) provider and
Web3.

## 3. Email sender (Brevo SMTP)

Authentication → Emails → SMTP Settings → Enable custom SMTP

| Setting                   | Value                                                                   |
| ------------------------- | ----------------------------------------------------------------------- |
| Sender email              | An address on a domain verified in Brevo                                |
| Sender name               | HingaWeb                                                                |
| Host                      | `smtp-relay.brevo.com`                                                  |
| Port                      | 587                                                                     |
| Username                  | Your Brevo SMTP login (Brevo → SMTP & API → SMTP)                       |
| Password                  | Your Brevo SMTP key: type it into this field yourself                   |
| Minimum interval per user | 60 seconds, the hosted default (local `auth.email.max_frequency` is 1s) |

The app's "Send a new code" countdown is 60 seconds (`src/features/auth/codeCooldown.js`), so keep
the interval at 60. Brevo's free plan sends up to 300 emails a day, and a class signing in uses
about one email per student.

## 4. Email templates

Authentication → Emails → Templates

| Template       | Subject              | Body                                               |
| -------------- | -------------------- | -------------------------------------------------- |
| Confirm signup | `Your HingaWeb code` | The whole of `supabase/templates/signup-code.html` |
| Magic link     | `Your HingaWeb code` | The whole of `supabase/templates/login-code.html`  |
| Invite user    | Leave the default    | Leave the default (staff invitations)              |
| All others     | Leave the default    | Leave the default                                  |

Both HingaWeb templates use only `{{ .Token }}`, the 6-digit code. A new student gets "Confirm
signup", and a returning student gets "Magic link" (`config.toml`: `auth.email.template.*`).

Save section 3 first. On the free plan, Supabase refuses any template change while its built-in
sender is on (`entitlement_required`, found on 14 December).

## 5. Multi-factor (staff)

Authentication → Multi-Factor

| Setting                  | Value                     | config.toml                     |
| ------------------------ | ------------------------- | ------------------------------- |
| TOTP (authenticator app) | Enabled: enrol and verify | `auth.mfa.totp`                 |
| Phone                    | Disabled                  | `auth.mfa.phone`                |
| Maximum factors per user | 10                        | `auth.mfa.max_enrolled_factors` |

Staff screens need a TOTP code. Students never use MFA.

## 6. Rate limits

Authentication → Rate Limits

A class signs in from one school network, so the whole class shares each per-IP limit. Raise the
two sign-in limits from the hosted default:

| Setting                                 | Value     | config.toml                           |
| --------------------------------------- | --------- | ------------------------------------- |
| Sign-ups and sign-ins, per 5 min per IP | 300       | `auth.rate_limit.sign_in_sign_ups`    |
| Token verifications, per 5 min per IP   | 300       | `auth.rate_limit.token_verifications` |
| Token refreshes, per 5 min per IP       | 150       | `auth.rate_limit.token_refresh`       |
| Emails sent, per hour, whole project    | See below | `auth.rate_limit.email_sent`          |

Emails sent: the default is enough for a few testers. Before a class session, raise it to at least
the class size plus resends. (The local value of 2 applies only to the local mail catcher.)

## 7. Edge Function secrets

Edge Functions → Secrets, or the `supabase secrets set` command in the deployment steps.

| Name             | Value                                 | Without it                               |
| ---------------- | ------------------------------------- | ---------------------------------------- |
| `ALLOWED_ORIGIN` | `https://hingaweb-staging.vercel.app` | The functions answer any origin (`*`)    |
| `SITE_URL`       | `https://hingaweb-staging.vercel.app` | Staff invitations link to localhost:5173 |

Both values are public. Supabase gives the functions `SUPABASE_URL`, `SUPABASE_ANON_KEY` and
`SUPABASE_SERVICE_ROLE_KEY` itself: do not set or copy them.

## 8. API keys for Vercel

Project Settings → API Keys. Only two values go into Vercel:

| Vercel variable                 | Copy from           |
| ------------------------------- | ------------------- |
| `VITE_SUPABASE_URL`             | The project URL     |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The publishable key |

The secret key (`sb_secret_…`) and the legacy `service_role` key never go into Vercel, a `VITE_`
variable, a file or chat. `npm run check:bundle` fails any build that contains one.

## 9. Leave as they are

- Data API: exposed schemas `public` and `graphql_public`, max rows 1000 (`[api]` in config.toml).
- Sessions: access token expiry 3600 seconds, refresh token rotation on, reuse interval 10 seconds.
- CAPTCHA: off (the app has none).
- Leaked-password protection needs a paid plan. Staff passwords are at least 12 characters.

## 10. Check after setup

- Authentication → Users is empty until the demo data step.
- From the staging address, send yourself a sign-up code. The email comes from the Brevo sender
  with the HingaWeb template, and the code works for 10 minutes.
- The RLS check in the deployment steps shows RLS on for every table in `public`.
- `npm run check:staging` (runbook, section 6): every line PASS. Its first part reads sections 1,
  3 and 4 back from Supabase and fails on a local Site URL, a code email with a link, or the
  built-in sender.
