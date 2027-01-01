# Backup copies of the portal's data

There are three, and they don't replace each other.

| Copy | Made by | Holds | Kept |
| --- | --- | --- | --- |
| Cloudflare | By itself, every night from 03:00 Tehran time | Every table, chats and the history of changes, and the list of users | 14 days; the first day of each month 400 days |
| Portal → System check → Download a backup | An administrator, by hand | The office's records, for reading in Excel too | As long as you keep the file |
| The history inside the database | By itself, with every change | Who changed what, old and new value | As long as the database lives |

Not in any of them: pictures and uploaded files, and passwords. After a rebuild
everyone signs in with Google as before, or sets a new password.

## The nightly copy

A small Cloudflare Worker, `aratta-backup`, reads the database and writes into the
private KV store `aratta-backups`. Its program is `scripts/cloudflare-backup/worker.js`.
Nothing in it can be read or started from the internet.

- Schedule: `30-38/2 23 * * *` (UTC). Five short runs, two minutes apart, because
  Cloudflare's Free plan gives a run 10 ms of computing and 50 requests.
- Settings of the Worker: the KV binding `BACKUPS`, the variable `SUPABASE_URL` and the
  secret `SUPABASE_SECRET_KEY`. The secret is a Supabase secret key made only for this
  (Project Settings → API Keys), so it can be withdrawn without touching the website.
  It opens all data: it belongs in that one field and nowhere else.
- Space: about 15 MB a day, 1 GB is free. Writes: well under the 1,000 a day that are free.
- New tables are found by themselves, as long as they have an `id` column like all others.
  Lists that the database works out from tables (views) are left out and named in `latest/0`.
- Three tables refuse this key on purpose and show up as problems: `access_requests`,
  `access_settings`, `access_request_signups`.

To try the program after a change: `node scripts/cloudflare-backup/try.mjs`. It uses a
made-up database on your own computer.

## Is it working?

Cloudflare → Storage & databases → KV → `aratta-backups` → KV pairs. The keys `latest/1`
to `latest/4` say for the last night which day it was, how many rows each table had, and
any problem. The day should be yesterday or today (UTC).

## Getting data back

One wrong change does not need this. Open the record's history in the portal first.

Keys look like `daily/2027-01-01/companies/1`, `/2` and so on, each a JSON list of up to
1,000 rows. Copy one from the KV page, or fetch it with Cloudflare's own tool:

```
npx wrangler kv key get "daily/2027-01-01/companies/1" --namespace-id <id of aratta-backups> --remote > companies-1.json
```

Before you change anything in the live database, download a backup from the portal.

**A few rows back into a table that still exists.** In Supabase → SQL Editor, with the
rows pasted between the two `$rows$` marks. Rows that are still there stay as they are:

```sql
insert into public.companies
select * from json_populate_recordset(null::public.companies, $rows$[ ... ]$rows$)
on conflict do nothing;
```

`audit_log` numbers its rows itself, so there it is
`insert into public.audit_log overriding system value select ...`.

**Everything into an empty database.** Make a new Supabase project, then:

1. Run the files of `supabase/migrations` in the order of their names.
2. Create the users from `daily/<day>/_users/1` with the same `id`, because every record
   points to them. Supabase's admin call `createUser` accepts an `id`.
3. Load the tables with the statement above. Put this line first in the same run, so that
   the order of the tables does not matter and no alerts go out:
   `set session_replication_role = replica;`
4. Compare the number of rows with `latest/1` to `latest/4`.
5. Put the new address and keys into the website's settings at the host, see `launch.md`.
