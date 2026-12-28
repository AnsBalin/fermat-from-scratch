# Problem reports

The "Report a problem" form at the foot of every page posts to `/api/report`. This small Cloudflare
Worker answers there, checks the report and emails it to the maintainer. Nothing is stored.

- The form is `site/src/components/Report.astro`. It is built only when `PUBLIC_REPORT_SITE_KEY` is set,
  and shows itself only on `fermatfromscratch.org`, the one address where the Worker runs.
- Against spam: a hidden trap field, Cloudflare Turnstile (without pre-clearance, so it sets no cookie),
  and limits on how many reports are accepted a minute.
- The address that receives reports is a secret in Cloudflare. Keep it out of this repository.

## Settings

| where | name | what |
| --- | --- | --- |
| Cloudflare, Worker secret | `REPORT_TO` | the address that receives reports; must be a verified destination address |
| Cloudflare, Worker secret | `TURNSTILE_SECRET` | the Turnstile widget's secret key |
| `wrangler.jsonc` | `SITE`, `REPORT_FROM` | the site's address, and the sender of the emails |
| Railway, `site` service | `PUBLIC_REPORT_SITE_KEY` | the Turnstile widget's site key (public). Remove it and redeploy to take the form away |

## Setting it up

1. In Cloudflare, under Email Service, onboard `fermatfromscratch.org` for Email Sending, then add and
   verify the receiving address under Email Routing, Destination Addresses. The free plan sends to
   verified addresses only.
2. Create a Turnstile widget for `fermatfromscratch.org`, in Managed mode, with pre-clearance off.
3. From this folder: `npx wrangler deploy`, then `npx wrangler secret put REPORT_TO` and
   `npx wrangler secret put TURNSTILE_SECRET`.
4. Set `PUBLIC_REPORT_SITE_KEY` in Railway and redeploy the site.

A change to this folder reaches readers only when the Worker is deployed again. `npm test` runs its tests.
