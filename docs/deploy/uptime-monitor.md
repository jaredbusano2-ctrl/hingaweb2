# Uptime monitor (availability, 2.1.6.4.1)

An outside service checks the site and the database every 5 minutes and emails you when either
stops answering. Its monthly numbers are the availability report (`docs/runbook.md`, section 4).
Each database check is also a request to Supabase, so the monitor keeps the free project from
pausing, together with the daily GitHub keep-alive (runbook, section 1).

## 1. Choose a service

Any uptime service with a free plan that has:

- HTTP(S) checks every 5 minutes;
- email alerts;
- a monthly uptime percentage you can read or export.

For example UptimeRobot or Better Stack. Read the plan's current terms before you sign up. Sign up
with the custodian's school email.

## 2. Add two checks

| Check    | Address                                                                        | Expect   |
| -------- | ------------------------------------------------------------------------------ | -------- |
| Site     | `https://hingaweb-staging.vercel.app/help`                                     | HTTP 200 |
| Database | `https://tjlxojwqjjgomgeglxdf.supabase.co/rest/v1/resources?select=id&limit=1` | HTTP 200 |

- **Site:** if the service offers a keyword check, use the keyword `HingaWeb` (the page title).
- **Database:** it needs hingaweb-staging's publishable key (Supabase → Project Settings → API
  Keys → Publishable key). Give it in one of two ways:
  - as a request header named `apikey` whose value is the key, if the service allows headers;
  - otherwise at the end of the address: `&apikey=` followed by the key.

  Both ways were tested on 13 December 2026: HTTP 200 with the key, 401 without it.

The publishable key is public: it is in the site's JavaScript. Never put the secret key, the
`service_role` key or the database password in a monitor.

Settings for both checks:

- interval 5 minutes, timeout 30 seconds;
- alert after 2 failed checks in a row, because one failure is often a network blip;
- alerts go to the custodian's email (add the adviser if they want them);
- no public status page: it would publish the project's addresses.

## 3. When an alert comes

- **Site down:** look at the Vercel status page (<https://www.vercel-status.com>) and the Vercel
  dashboard (hingaweb-staging → Deployments).
- **Database down:** open the Supabase dashboard. If the project says **Paused**, press
  **Restore** (runbook, section 1). Otherwise look at <https://status.supabase.com>.
- Write each outage in the availability log: when it started and ended, and the cause (Vercel,
  Supabase or a change of ours).

## 4. Every month

Record each check's uptime % for the month (runbook, section 4). Outages caused by Vercel or
Supabase stay in the numbers and are also listed separately. Target: 99.0 % for each, not counting
announced maintenance.

## 5. When the pilot moves to its own project

Change both checks: the site to the production address, and the database to the production
project's address and publishable key. Keep the staging checks only while staging stays up.
