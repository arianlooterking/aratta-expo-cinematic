# Going live on arattaexpo.ir

The order matters: the last step is the only one visitors notice, and it can be
undone by putting the old address records back.

## 1. Database update (once)

Two updates are waiting for the hosted database, in this order:

1. `supabase/migrations/20261112140000_access_requests.sql` (sign-in with Google or
   Apple, access requests and their approval)
2. `supabase/migrations/20261230150000_website_inbox_and_news.sql` (requests from
   the website, news published from the portal, pictures for news)

A third one waits for its own approval:
`supabase/migrations/20261230190000_service_alerts.sql` (the people responsible are told
when a booth is sold, needs furniture or needs another service). It changes no table and
does not depend on the other two.

The first two add tables, functions and a public picture folder, and the first one also replaces the
functions that hand out a starting password and connect a new account to its colleague. If a
confirmed account already exists for a colleague's email, it is connected to that colleague.
Nothing is deleted. Until they run, the website's forms work by email and the portal's
Website page says that it isn't connected yet.

## 2. Settings in Vercel

| Name | Value | Needed for |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://arattaexpo.ir` | links in search results, the sitemap, shared previews |
| `SUPABASE_SERVICE_ROLE_KEY` | from Supabase, Settings, API keys | AI agents only; everything else works without it |

`NEXT_PUBLIC_SITE_URL` is read while building, so publish once more after changing it.

## 3. Domain at the host

The host is not decided yet (Liara is the preferred one). Add `arattaexpo.ir` and
`www.arattaexpo.ir` there first, with `www` redirecting to the plain address, and write
down the address records the host asks for. In Vercel that is Project settings, Domains.

## 4. Address records at the domain's DNS provider

The domain uses the name servers `dns1/dns2/dns3.mrservers.net`, so the records are
edited in the MrServers panel. NIC.ir only has to be opened if the name servers
themselves change, and they should stay as they are.

**Mail comes first.** Read from public DNS on 30 December 2026:

| Type | Name | Value | What it means |
| --- | --- | --- | --- |
| A | `@` | `65.109.241.227` | old website and mail server, the same machine |
| MX | `@` | `0 arattaexpo.ir.` | mail follows the website's address |
| CNAME | `mail`, `www` | `arattaexpo.ir.` | both follow it too |
| TXT | `@` | `v=spf1 ip4:65.109.200.149 ip4:138.201.141.102 +a +mx ~all` | allowed senders |
| TXT | `default._domainkey` | present | DKIM signature, stays as it is |

Moving `@` today would take info@arattaexpo.ir down with it. Every record lives four hours
in other servers' memory (TTL 14400), so each step below needs that long to settle.

**Step A, at least a day before the move. The website does not change.**

1. Export or photograph the whole zone. The table above holds only what public DNS answers.
2. Lower the TTL of `@`, `www`, `mail` and `MX` to 300. Wait four hours.
3. Replace the `mail` CNAME with an A record: `mail` to `65.109.241.227`. A mail server's
   name may not be a CNAME, so this has to come before the next line.
4. Change `MX` to `0 mail.arattaexpo.ir.`
5. In SPF, add `ip4:65.109.241.227` and leave the rest.
6. Send a mail in and a mail out from two other providers. Check that phones and computers
   with a mail app use `mail.arattaexpo.ir`, not `arattaexpo.ir`, and accept its certificate.

To go back from step A: put `MX` and the `mail` CNAME back as in the table.

**Step B, the move.** Only after step A has worked for a day.

| Type | Name | Now | New, if the host is Vercel |
| --- | --- | --- | --- |
| A | `@` | `65.109.241.227` | `216.150.1.1` and `216.150.16.1` |
| CNAME | `www` | `arattaexpo.ir.` | `ba5cca0feca79fb0.vercel-dns-017.com.` |

For another host, use the values it shows next to the domain; they win over this table.
Remove any `AAAA` record on `@` and `www`. Leave `mail`, `MX` and every `TXT` alone.

To go back from step B: put `65.109.241.227` on `@` and `arattaexpo.ir.` on `www` again.
With the TTL at 300 that takes minutes. Raise the TTL again after a quiet week.

**Keep the old hosting account paid.** The mailboxes live on that machine even after the
website has left it.

## 5. Sign-in addresses in Supabase

Authentication, URL configuration: set the Site URL to `https://arattaexpo.ir` and add
`https://arattaexpo.ir/**` to the redirect list. Keep the entries that are already there.

## 6. Check after the move

- `https://arattaexpo.ir` opens the new site, with a valid certificate, from Iran
  without a VPN and from outside.
- `https://www.arattaexpo.ir` ends up on `https://arattaexpo.ir`.
- An old address still works, for example `/contact-us/` and `/نمایشگاه-ها/`.
- An email to info@arattaexpo.ir arrives, and a reply from it arrives too.
- A test request from the contact form appears in the portal under Website.
- Signing in to `/fa/staff` works.
- `https://arattaexpo.ir/sitemap.xml` lists `arattaexpo.ir` addresses. Then submit it in
  Google Search Console.

## Watching it, and backups

- **Portal → System check** (administrators) shows what is connected and what is
  still off: database, sign-in with Google and Apple, website requests, news,
  phone alerts, the assistant.
- `/api/health` gives the same yes and no answers without sign-in. It answers 200
  while the site and its database work and 503 when the database is silent. Point
  an uptime watcher there.
- A host's own restart check must use `/api/version`. The site works without the
  database, so restarting it when the database is silent only adds an outage.
- **Portal → System check → Download a backup** saves the office's records as JSON
  and CSV. Take one every week and before a big change. It is a copy to read and
  to rebuild from, not a one-click restore. Chats, passwords and pictures are not in it.

## Where it runs

`vercel.json` keeps the server functions in Frankfurt (`fra1`), next to the database.
Moving the database to another region means changing that line too.

## What keeps itself current

- The calendar moves an exhibition to "just held" on the day after it ends, and
  registration closes by itself.
- News and exhibition switches in the portal reach the website at once.
- Open portal pages notice a new version and offer it, or take it when idle.
- A daily job (`/api/cron/daily`) reads the database, which keeps a small plan awake
  over quiet weeks. It runs on the production site only. Supabase's free plan can still
  pause a project it considers inactive; a paid plan never pauses.
