# Going live on arattaexpo.ir

The order matters: the last step is the only one visitors notice, and it can be
undone by putting the old address records back.

## 1. Database update (once)

Two updates are waiting for the hosted database, in this order:

1. `supabase/migrations/20261112140000_access_requests.sql` (sign-in with Google or
   Apple, access requests and their approval)
2. `supabase/migrations/20261230150000_website_inbox_and_news.sql` (requests from
   the website, news published from the portal, pictures for news)

They add tables, functions and a public picture folder, and the first one also replaces the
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

## 3. Domain in Vercel

Project settings, Domains: add `arattaexpo.ir`, then `www.arattaexpo.ir` set to
redirect to `arattaexpo.ir`.

## 4. Address records at the domain's DNS provider

The domain uses the name servers `dns1/dns2/dns3.mrservers.net`, so the records are
edited in the MrServers panel. NIC.ir only has to be opened if the name servers
themselves change, and they should stay as they are.

**First write down every record that is there now**, above all `MX`, `TXT` (SPF, DKIM,
DMARC) and `mail`, `webmail`, `autodiscover`. They carry info@arattaexpo.ir and must
stay exactly the same. If `MX` points to `arattaexpo.ir` itself, give the mail server
its own name first (`mail.arattaexpo.ir` with the old address `65.109.241.227`) and
point `MX` there, otherwise mail stops when the website moves.

| Type | Name | Now | New |
| --- | --- | --- | --- |
| A | `@` | `65.109.241.227` | `216.150.1.1` |
| A | `@` | | `216.150.16.1` |
| CNAME | `www` | look it up | `ba5cca0feca79fb0.vercel-dns-017.com.` |

Vercel shows the values it expects next to the domain; if they differ from this table,
Vercel's are right. Lower the TTL to 300 an hour before, and raise it again after a day.
Remove any `AAAA` record on `@` and `www`, or some visitors keep reaching the old site.

To go back: put `65.109.241.227` on `@` again.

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
