# Going live on arattaexpo.ir

The order matters: changing the name servers is the only step visitors notice, and it can
be undone.

**State on 30 December 2026, 22:35 UTC:** steps 1 to 4 are done. `https://arattaexpo.ir`
opens the new site with a valid certificate and `www` leads to it. Of step 5 only the Site
URL is left. Some connections keep the old address for a few hours after the move and show
the old website until then.

## 1. Database update (once)

Run on the hosted database on 30 December 2026, 22:27 UTC. A new database needs these four
as well, in this order:

1. `supabase/migrations/20261112140000_access_requests.sql` (sign-in with Google or
   Apple, access requests and their approval)
2. `supabase/migrations/20261230150000_website_inbox_and_news.sql` (requests from
   the website, news published from the portal, pictures for news)
3. `supabase/migrations/20261230190000_service_alerts.sql` (the people responsible are told
   when a booth is sold, needs furniture or needs another service)
4. `supabase/migrations/20261230210000_pictures_and_request_alerts.sql` (profile pictures
   and a notification to owners and admins for every new access request; it also switches
   **Allow access requests** on)

They add tables, functions and two public picture folders, and replace the functions that
hand out a starting password and connect a new account to its colleague. If a confirmed
account already exists for a colleague's email, it is connected to that colleague. Nothing
is deleted. Run them as one transaction in Supabase's SQL editor, so that either all of it
is saved or none of it. Without them the website's forms work by email, nobody outside
the company can ask to join and the portal's Website page says that it isn't connected yet.

## 2. The app at Liara

The site runs at Liara (platform Next.js, 2 GB of memory for the build; running takes about
160 MB). `liara.json` holds the port, the build location, the health check and the daily
job, and `deploy/liara.env` the public settings that the build needs.

- **Variables in Liara's console, Settings:** `ARATTA_HOST` = `liara`. It makes
  `npm run build` build only the small Next.js server. Secrets go there too, entered by the
  owner and never in a file: `SUPABASE_SERVICE_ROLE_KEY` for AI agents and
  `ASSISTANT_URL`, `ASSISTANT_MODEL`, `ASSISTANT_KEY` for the assistant (`docs/assistant.md`).
- **The 15 minute limit:** Liara stops a deployment that takes longer, sending the finished
  package from Germany to Iran included. The old version then simply keeps running. The longest
  part comes after the installation, most likely storing the packages: 4 to 8 minutes of silence
  on 31 December 2026, so two similar deployments took 11 and more than 15 minutes. That is why
  `.npmrc` leaves out the tools (0.7 GB instead of 1.4 GB; `npm ci --include=dev` brings them
  back for work on the code), and why the build there skips the second type check, leaves out
  pictures no page shows and packs the others once (`scripts/build.mjs`). The setting
  `NPM_CONFIG_OMIT` in the console had no effect. The deployment's log says how many packages
  were added: about 300 is right, about 765 means the tools came along.
- **Publishing:** the app is connected to this repository. New deployment, GitHub, manual
  deployment publishes the newest commit of the chosen branch. Automatic publishing is off,
  so unfinished work never reaches visitors by itself. The old version keeps answering until
  the new one passes its health check.
- **Never add `envs` to `liara.json`:** it replaces every variable entered in the console.
  With GitHub, Liara also reads the file more strictly than its command line tool does: the
  health check has to be a list, not one string (`tests/liara-settings.test.mjs`).
- The address `arattaexpo.liara.run` stops working a week after the first deployment, so the
  domain has to be connected before that.
- A failed deployment shows its reason in the app's history, or through the deployment
  entry that Liara leaves on the commit in GitHub.
- When manual deployment stops at once with an error and the page shows "خطا در اتصال به
  Github", Liara's link to GitHub has run out. The account's owner signs out of Liara and
  signs in again with GitHub. The live site keeps running meanwhile.

## 3. Address records

The name servers move from MrServers (`dns1/dns2/dns3.mrservers.net`, no access) to Liara
(`ns1.liara.zone`, `ns2.liara.zone`), and Liara's DNS holds every record. Name servers are
changed at NIC.ir.

**Mail comes first.** Read from public DNS on 30 December 2026, before the move:

| Type | Name | Value | What it means |
| --- | --- | --- | --- |
| A | `@`, `ftp` | `65.109.241.227` | old website and mail server, the same machine |
| MX | `@` | `0 arattaexpo.ir.` | mail follows the website's address |
| CNAME | `mail`, `www` | `arattaexpo.ir.` | both follow it too |
| TXT | `@` | `v=spf1 ip4:65.109.200.149 ip4:138.201.141.102 +a +mx ~all` | allowed senders |
| TXT | `default._domainkey` | public key | signature on outgoing mail (DKIM) |

There is no DMARC record, no `webmail`, `cpanel` or `autodiscover` name and no `SRV` record.

Moving `@` alone would take info@arattaexpo.ir down with it. The zone at Liara therefore
gives mail an address of its own:

| Type | Name | Value |
| --- | --- | --- |
| A | `mail`, `webmail`, `ftp` | `65.109.241.227` |
| MX | `@` | `10 mail.arattaexpo.ir` |
| TXT | `@` | `v=spf1 ip4:65.109.241.227 ip4:65.109.200.149 ip4:138.201.141.102 +mx ~all` |
| TXT | `default._domainkey` | the same public key, character for character |
| | `@`, `www` | the app; Liara writes these when the domain is added to it |

Before changing the name servers, compare this zone with public DNS once more: records may
have changed since. After the change:

- Some senders still remember the old records for up to four hours. Their mail can arrive
  late; it is sent again, not lost.
- Phones and computers with a mail app must use `mail.arattaexpo.ir` as the server. Those
  set to `arattaexpo.ir` stop working. Webmail is at `https://mail.arattaexpo.ir:2096`.

**To go back:** put `dns1/dns2/dns3.mrservers.net` back at NIC.ir. Changes of name servers
under `.ir` can take up to 72 hours to be seen everywhere, so for a problem with the website
alone it is quicker to point `@` at `65.109.241.227` in Liara's DNS.

**Keep the old hosting account paid.** The mailboxes live on that machine even after the
website has left it.

## 4. Domain in the app

Liara, the app, Domains: add `arattaexpo.ir` and `www.arattaexpo.ir`, turn on the free
certificate for both and let `www` redirect to the plain address. The certificate is issued
once the name servers have changed.

The list of domains can keep saying that it waits for the DNS change. Open the domain's own
page and press the button that checks the records ("بررسی وضعیت رکوردها"), then the one that
requests the certificate ("تهیه‌ی گواهی SSL"). It took under a minute per name, and the
certificate renews itself.

## 5. Sign-in addresses in Supabase

Authentication, URL configuration: set the Site URL to `https://arattaexpo.ir` and add
`https://arattaexpo.ir/**` and `https://arattaexpo.liara.run/**` to the redirect list. Keep
the entries that are already there. Without them, signing in with Google ends on the old
address.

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
- `.github/workflows/site-watch.yml` does that every 15 minutes from outside Iran and
  GitHub emails the owner when the site or its database stays silent. It starts once
  the file is on the repository's default branch. By hand:
  `node scripts/check-site.mjs https://arattaexpo.ir`.
- A host's own restart check must use `/api/version`. The site works without the
  database, so restarting it when the database is silent only adds an outage.
- **Portal → System check → Download a backup** saves the office's records as JSON
  and CSV. Take one every week and before a big change. It is a copy to read and
  to rebuild from, not a one-click restore. Chats, passwords and pictures are not in it.
  The overview reminds administrators once a week, on a computer.

## The page hangs, but the site is up

Seen on 1 January 2027 from a home connection in Istanbul. Each connection to
`arattaexpo.ir` or `www.arattaexpo.ir` answered the first requests (2 to 4) and then
went silent, so pages hung or ended with `ERR_CONNECTION_RESET`. The app, its logs and
single requests from about 55 of 59 places were fine, and so was
`arattaexpo.liara.run` on the same IP address.

- It follows the host name in the TLS handshake (SNI), not the `Host` header, and the
  number of requests, not the time. With the name `arattaexpo.ir` against the old host
  in Germany nothing is cut. So the cut is at Liara's entry server or on the route into
  Iran. Nothing in this repository causes or cures it.
- The same afternoon Liara put a notice on its console: limits set by the country's
  internet infrastructure disturb some services' international access and some
  operators' users. Look for that notice first. It can also break the link to GitHub
  that publishing needs.
- To see it: `node scripts/check-site.mjs` prints a warning with the number of answers.
  A single `curl` looks healthy and proves nothing.
- Only Liara can act on it: a support ticket with those facts. Until then
  `https://arattaexpo.liara.run/fa` opens the same site, for as long as that address lives.

## Where it runs

The public address runs at Liara. The branch's test address runs at Vercel, where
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
