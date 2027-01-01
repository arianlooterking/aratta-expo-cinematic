# Aratta staff platform: foundation

This is the shared backend for the staff portal: one live database for
exhibitions, hall plans, booths, the sales pipeline, invoices and payments,
equipment hand-over, contractor permits, guest travel and team tasks.

| Piece | Where |
| --- | --- |
| Database schema, permissions, live updates, storage | `supabase/migrations/*.sql` |
| Permission and workflow tests (plain Postgres) | `supabase/tests/`, `npm run test:db` |
| Sign-in (email and password; Google and Apple optional) | `/[lang]/staff/sign-in`, `/[lang]/staff/password`, `/auth/callback`, `src/proxy.ts` |
| Access requests from outside the company | `/[lang]/staff/join`, `/[lang]/staff/request`, Team and staff → Access requests |
| Team and staff: people, profiles, teams, roles, history | `/[lang]/staff/team`, `/[lang]/staff/team/[id]` |
| Exhibition settings (dates, venue, rates, VAT, status) | `/[lang]/staff/settings` |
| Typed client, session, live hooks | `src/lib/supabase/*`, `src/lib/platform/*` |
| Workbook importer | `scripts/workbook/`, `npm run import:workbook` |

Without Supabase settings the portal keeps working as the existing local,
browser-only demo. Once the two public variables are set, every staff page
requires an invited, active account.

## What the database holds

- **Exhibitions → halls → booths and plan features.** Geometry is in metres.
  Booth area follows the drawing unless a contract area is typed in
  (`area_is_manual`). Assigning a deal reserves the booth automatically.
- **Companies, contacts and deals.** One deal per company per exhibition, with
  stages `lead → contacted → qualified → proposal → negotiation → won/lost`.
  Logging a call or meeting updates "last contact" and the next follow-up, and
  every stage change is written to the history.
- **Invoices, lines and payments.** Lines are per service (space, booth build,
  flooring, partition, equipment, sponsorship) with discounts. VAT is per
  invoice. `invoice_totals` and `deal_balances` give the total, paid and
  balance. Status `registered` means the invoice was submitted to the tax
  system (ارسال سامانه). Payments are voided, not deleted.
- **Inventory and equipment orders.** Each order moves through
  requested → reserved → prepared → delivered → collected (or issue).
  `inventory_allocation` shows what is promised and what is still out at booths.
  Sales can record a company's furniture on its deal before it has a booth
  (`booth_id` empty); when the company gets a booth the lines move onto it,
  and if the booth goes to someone else, lines that never went out go back to
  the company. `deals.furniture_confirmed_at` marks the list as agreed.
  `/staff/equipment` is the store room: stock, what is out and what runs short,
  with Excel in and out. A booth's delivery and collection hour sits on its
  lines (`delivery_due_at`, `pickup_due_at`) and orders the handover page.
- **All exhibitions.** `/staff/exhibitions` lists every exhibition by year with
  small hall maps; a map opens that hall (`/staff/map?hall=<id>`).
- **Ready questions.** The assistant page answers nine everyday questions from
  the rows already loaded (`src/lib/portal/answers.ts`), without any AI.
- **Booth work steps.** `booths.steps` holds the steps ticked on the floor
  (`build`, `power`, `handover`, `clearance`) with who and when. Together with
  the furniture list, delivery and collection (worked out from the equipment
  lines) they make the booth's progress, shown on the map's "Work" layer.
- **Problems.** One tap on any step, furniture line or company raises a row in
  `problems` (step, optional note, optional assignee). The booth is red on
  every map layer until someone marks it resolved. Booth managers, the deal's
  salesperson and the assignee are notified; whoever raised it hears when it
  is fixed.
- **Build permits** for booth-builders with their clearance guarantee,
  insurance and documents. **Guest travel** covers flights and hotels.
- **Tasks with comments.** Assigning a task, changing its status or commenting
  notifies the right colleague (`notifications`, live in the app).
- **Teams.** Named groups of staff (sales, finance, a hall's handover crew),
  permanent or for one exhibition, with a lead who is always listed first.
  Managers create and edit any team; a member who leads a team can change who
  is on it but not hand it over. Removing someone takes them off every team.
- **Staff profiles** carry job title, phone, departments, start date, an
  "about" note and skills. Anyone edits their own details through
  `update_my_profile`; admins edit everyone else's. A colleague's sign-in email
  is locked once they have signed in.
- **Audit log.** Every insert, update and delete records who changed what.
  Managers read it on the Team → History tab, on each profile and in settings.

## Signing in

Staff sign in with their email and a password. Nothing is emailed, so this
needs no email service and no Google or Apple setup.

- An owner or admin adds a colleague in **Team and staff → Invite colleague**.
  Whoever is added there is approved already and never sends an access request.
- **A Gmail address** needs no password: the colleague presses **Continue with
  Google** with that same account. After saving, one button copies a ready
  invitation to send by any channel.
- **Any other address** gets a **starting password** (generated, editable).
  After saving, the portal shows the sign-in link, the email and the password
  with one button to copy all three; the admin passes them on by any channel.
- On their first visit a manager, member or viewer without a name or mobile
  number fills those in and picks a picture (`/fa/staff/welcome`), once.
  Owners and admins are never held back by it.
- The colleague signs in and is taken straight to **Choose your own
  password**. The portal stays closed until they do, so the starting password
  is only ever used once.
- Anyone changes their password later from the account menu → **Change
  password**. A forgotten password is replaced by an owner or admin from the
  colleague's page → **New password** (same rules as changing access: not for
  yourself, and only an owner for another owner).
- In the database this is `staff_set_password` (admins), `password_change_pending`
  (the first-sign-in step) and `staff_account_set_password` (not callable
  through the API; used for the first owner), all in
  `supabase/migrations/20261112120000_password_sign_in.sql`.

Google and Apple buttons appear on their own as soon as the provider is turned
on in Supabase (see "Turning on Google and Apple sign-in" below). The site
reads the project's public auth settings and checks again every five minutes.
`NEXT_PUBLIC_SIGN_IN_PROVIDERS` overrides that when it is set (`google`,
`apple`, `google,apple`, or `none` to hide both). An invited colleague who
signs in with Google or Apple using the invited email is linked to their staff
record straight away, as long as the provider says the email is verified. An
account that first used Google can be given a password later and keeps both.

## Everyday work

- **Everyone opens on My desk** (`MyHome.tsx`): their own tasks in the order they
  are due, each with **Start**, **Done** and **I'm stuck**; problems given to
  them; follow-ups due; the booths they look after; tasks nobody has yet. Below
  that what waits in their own section, then what other sections need help with,
  one of each in turn. A switch at the top opens the exhibition overview.
- **Each person arranges their page**: cards move, hide and come back, sections
  are chosen, and the pages they open most stand as shortcuts. The page also
  offers a change when their use suggests one ("you open the store room every
  day, put it here?"). That is counting, not AI. The arrangement and the counts
  stay on the device (`aratta.portal.home.*`, `aratta.portal.usage.*`).
  The rules are in `src/lib/portal/home-feed.ts`.
- **I'm stuck** asks what is in the way, saves it as a note on the task and
  marks the task as blocked. The one who gave it is notified.
- **The overview** shows managers who has work and who doesn't.
  **Give work** is there, on every row of the team page and on each profile:
  what (ready-made jobs for the phase of the exhibition, or typed), who (several
  people get a task each) and by when.
- Every task has notes. The one doing it and the one who gave it are notified.
- The team page lists colleagues without a department and sets one with a tap;
  Sales and Finance also open the invoices.

## Spaces nobody pays for

A free booth on the hall map can be marked **our own space** (organisers' office,
reception, meeting room, store, prayer room and so on) or **given free of charge**
(charity, public body, sponsor, guest), with a name. Such a booth is closed for
sale, has its own colour and place in the legend, and counts neither as free nor
as sold. It is a `blocked` booth whose `zone` says what it is for
(`src/lib/portal/space-use.ts`), so the database needed no change. Whoever may
change booths may set it; a booth that belongs to a company can't be marked.

## On the home screen

The portal installs as an app from the browser: one tap on Android, three steps
in Safari on an iPhone. The first page offers it on phones and explains the steps
(`components/native/InstallSteps.tsx`); inside Telegram or Instagram, where it
can't be installed, it says to open the link in the browser. Opened from the home
screen it has its own start picture, no browser bars, the number of unread
messages and notices on its icon, and "refresh" in the person's menu. Alerts while
it is closed come only to the store apps, not to this one.

## Getting around

- **Search** (`⌘K`, `Ctrl K` or `/`) is also the menu: with nothing typed it
  lists the pages opened last and then every page; typing a page's name
  ("حسابداری", "انبار") opens it, as well as booths, companies, store items and
  exhibitions. A few jobs are found the same way (new invoice, enter a cost,
  cheques, profit).
- **Menu sections have their own colour** (operations green, sales blue,
  finance gold, team violet) and fold with a tap on their name. The section of
  the open page always stays open; a folded section shows how many things wait
  in it. A thin coloured line at the top shows a page is on its way.

## Accounting

Six tabs, all for the selected exhibition:

- **Receivables, Invoices, Payments**: as before. Each company in Receivables
  has a **statement** (`/staff/accounting/statement/<company>`): issued invoices
  and payments oldest first with the balance after each line, to print (with
  stamp lines) or take to Excel. The company page links to it too.
- **Cheques**: payments recorded as "cheque". The payment form asks for the
  cheque's due day (coming days, not past ones). Grouped as past due (the last
  two weeks: did it clear?), this week, within a month, later, bounced and
  cleared. **Bounced** voids the payment with the reason "چک برگشتی", so the
  amount is owed again and the cheque stays on record.
- **Costs** (`expenses` table, migration `20270101090000_exhibition_expenses`):
  what the exhibition cost, in nine kinds, paid or still to pay. Only people who
  may handle money see them; admins delete. Until the database has the table
  the tab says so and nothing else changes (backups stay whole).
- **Profit and report**: sales without VAT minus costs, cash in hand (received
  minus costs paid), money received per Persian month (cheques not yet due are
  left out; a table view is one tap away), how people paid, and sales per
  owner of the sales file. Logic in `src/lib/portal/accounts.ts`.

## Contracts

`/staff/contracts` (menu, search, the company page and the booth on the hall map)
lists every company with a booth in the selected exhibition; the ones without a
signed contract come first. Opening one shows the contract, ready to print or save
as PDF on A4:

- **Filled in by itself**: both parties, booth, hall, size, area × rate (or the
  booth's special price from the map), VAT, the amount in words, the exhibition's
  dates and place, and the last days for withdrawing and for naming a builder.
  Details the company has no record of print as dotted lines.
- **Chosen on the page**: Persian or English, Iranian or foreign exhibitor (euro),
  number, date, discount, paying at once or in instalments (they must add up before
  it prints), who signs, which articles to leave out, and other agreements.
- **Mark as signed** sets the booth to "contracted", the sales file to "won" and
  adds a note with the number and the amount to the company's history.

The articles follow the official JIMEX 1405 registration form; for any other
exhibition the page says so and asks for a check. The wording is in
`src/lib/portal/contract.ts`. Nothing new is stored in the database: what is typed
on the page stays on that device, so a contract printed later from another device
starts from the portal's data again. The signed paper is the record.

## People outside the company: access requests

- The sign-in page links to **Request access** (`/fa/staff/join`). There a
  person either continues with Google or Apple, or creates an account with an
  email, a password (at least 10 characters) and their details.
- After a first Google or Apple sign-in, someone who is not staff fills in a
  short profile: full name and mobile (required), company, job title and why
  they need access. They then see "Your request is with the admins", or the
  decision and the reason once an admin has decided.
- They also choose a picture: one of the built-in ones, a photo of their own, or their
  Google picture. It becomes their picture in the portal when they are approved. Photos are
  cut square and made small on the device, then kept in the public folder `avatars`.
- Every owner and admin gets a notification for each new request, which opens it. The
  notification goes away for everyone once somebody has decided.
- Owners and admins find them in **Team and staff → Access requests** (the
  menu shows how many are waiting). Each request shows how the person signed
  up; an email and password sign-up is marked **Email not verified**, because
  nothing checked the address. When the email matches a colleague who was
  already invited, the card says so and approving links the account to that
  record. **Approve** sets the role, departments and teams (an admin cannot
  make an owner); **Decline** takes an optional reason the person will see.
- The owner's **Allow access requests** switch is on the same tab. When it is
  off, the request page says registration is closed and the database refuses
  new requests. Requests already waiting can still be decided.
- Limits, enforced in the database: 20 email and password sign-ups an hour,
  200 waiting requests in total. Above that the page says to try again later.
  A sign-up with an email that already has an account gets the same answer and
  changes nothing.
- An email and password sign-up is never linked to an invited colleague by
  itself. If an admin later gives that colleague a starting password, the
  unverified account is deleted first, so whoever made it loses it.
- Approvals and declines are in the change history with who and when. The
  database side is `supabase/migrations/20261112140000_access_requests.sql`, with pictures
  and notifications in `supabase/migrations/20261230210000_pictures_and_request_alerts.sql`.

## Turning on Google and Apple sign-in

Only the Supabase project owner can do this. The callback address both
providers need is your Supabase project URL followed by `/auth/v1/callback`.
The project URL is the value of `NEXT_PUBLIC_SUPABASE_URL` (Supabase →
Project Settings → API → Project URL), so the callback looks like
`https://<project-ref>.supabase.co/auth/v1/callback`.

### Google

1. Open [Google Cloud Console](https://console.cloud.google.com/) and pick or
   create a project for Aratta.
2. APIs & Services → **OAuth consent screen**: choose **External**, enter the
   app name (Aratta Staff), a support email and the site's domain, and publish
   the app (otherwise only listed test users can sign in).
3. APIs & Services → **Credentials** → Create credentials → **OAuth client ID**,
   type **Web application**.
4. Under **Authorised redirect URIs** add the Supabase callback
   (`https://<project-ref>.supabase.co/auth/v1/callback`). Save, then copy the
   **Client ID** and **Client secret**.
5. In Supabase → Authentication → **Sign In / Providers** → **Google**: turn it
   on, paste the Client ID and Client secret, and save.

### Apple

Needs a paid Apple Developer account.

1. In [Apple Developer](https://developer.apple.com/account) → Certificates,
   Identifiers & Profiles → **Identifiers**, open the App ID of the staff app
   (`ir.arattaexpo.staff`, or create one) and tick **Sign in with Apple**.
2. Identifiers → **+** → **Services IDs**: create one (for example
   `ir.arattaexpo.staff.web`), tick **Sign in with Apple** → Configure: choose
   the App ID from step 1, add the Supabase domain (`<project-ref>.supabase.co`)
   under Domains, and the Supabase callback
   (`https://<project-ref>.supabase.co/auth/v1/callback`) under Return URLs.
3. **Keys** → **+**: create a key with **Sign in with Apple** enabled, download
   the `.p8` file (you can only download it once) and note the **Key ID**. Your
   **Team ID** is at the top right of the developer account.
4. In Supabase → Authentication → **Sign In / Providers** → **Apple**: turn it
   on, enter the Services ID as the Client ID, and for the secret key use the
   generator linked from that form (Supabase docs), which builds it from the
   Team ID, Key ID, Services ID and the `.p8` key. Save. Apple's secret expires
   after at most six months: set a reminder to generate a new one.
5. Staff should choose **Share My Email** so the address matches their invite.
   If someone hides their email, their request shows an `@privaterelay.appleid.com`
   address; approve it as usual.

### Both: URL configuration in Supabase

Without these, Supabase sends people back to its default Site URL (often
`http://localhost:3000`) instead of the site.

1. Authentication → **URL Configuration** → **Site URL**: the production site,
   `https://arattaexpo.ir`.
2. **Redirect URLs**, add each of:
   - `https://arattaexpo.ir/**` and `https://arattaexpo.liara.run/**`,
   - `https://aratta-expo-cinematic-*.vercel.app/**` for Vercel preview
     deployments,
   - `ir.arattaexpo.staff://auth/callback` for the iOS and Android apps,
   - `http://localhost:3000/auth/callback` for local development.
3. Authentication → Sign In / Providers: keep **Allow new users to sign up**
   on, or people outside the company cannot sign in with Google or Apple for
   the first time. Email and password self-registration does not use it.
4. Open the sign-in page: the buttons appear within five minutes. If they
   should not show yet, set `NEXT_PUBLIC_SIGN_IN_PROVIDERS=none` in Vercel.

## Roles

| Role | Can |
| --- | --- |
| owner | everything, including other owners |
| admin | invite, change and remove staff |
| manager | create exhibitions, delete records, read the audit log |
| member | daily work: CRM, map, equipment, tasks. Members in **sales** or **finance** can also issue invoices and record payments |
| viewer | read only |

People can't change their own role, only owners can touch owner accounts, and
the last active owner can't be removed.

## Setting it up

1. **Create the Supabase project** and apply the migrations in order. With the
   Supabase CLI: `supabase link` then `supabase db push`. You can also paste
   each file into the SQL editor.
2. **Add the first owner.** In the SQL editor, with your own email and a
   starting password of at least 8 characters:
   `insert into public.staff_members (email, role, departments) values ('you@example.com', 'owner', '{executive}');`
   `select public.staff_account_set_password('you@example.com', 'a-starting-password');`
   Sign in with those and choose your own password. After that, owners and
   admins add everyone else from **Team and staff** (see "Signing in" above),
   or approve their access requests.
3. **Optional: Google and Apple sign-in.** Follow "Turning on Google and Apple
   sign-in" above, including the URL configuration.
4. **Environment variables.** Set `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel (see `.env.example`).
   Add `ANTHROPIC_API_KEY` to let the new-exhibition form read halls out of an
   uploaded venue map.

### Notes on the hosted database

- A hosted Supabase project gives signed-in accounts every privilege on new
  tables and views in `public`. Row level security covers the tables. A view
  that reads with its owner's rights (only `website_exhibitions`, the public
  calendar) must have those privileges taken back, which
  `20261112130000_tighten_default_grants.sql` does. `scripts/db-test.sh` sets
  the same defaults locally, so a new view or table that forgets this fails
  the tests.
- On the live project the old four-argument `update_my_profile` was renamed to
  `update_my_profile_legacy` and closed to every API role instead of being
  dropped, because Supabase asks the project owner to confirm a drop. A fresh
  install drops it. To remove it from the live database, run
  `drop function public.update_my_profile_legacy(text, text, text, text);`
  in the SQL editor.

## New exhibitions: Persian dates, venue map and halls

Every date field in the portal uses the Persian (shamsi) calendar picker in
`src/components/portal/DatePicker.tsx`; a toggle inside it switches to
Gregorian. Values are still stored as Gregorian `yyyy-mm-dd`, so nothing in
the database or reports changes. The conversion lives in `src/lib/jalali.ts`
and is tested day by day against the platform's own Persian calendar.

The new-exhibition form takes an optional venue map (photo, sketch, scan or
PDF, up to 10 MB). It is saved to the private `hall-plans` bucket under
`<exhibition id>/venue/` and linked in `exhibitions.venue_plan_path`. When
`ANTHROPIC_API_KEY` is set, `/api/staff/venue-halls` sends the file to Claude
and returns the halls it finds (names, sizes when the drawing gives them,
where each hall sits on the page, a rough booth count). Nothing is saved until
staff press Create: they can rename, resize, add or remove halls first. For
image maps, each hall's part of the image is cut out and set as that hall's
tracing background. Sizes the drawing doesn't give default to 60 × 36 m (or
follow the outline's shape when one side is known) and can be changed later
in hall settings.

### Ready plan files

A drawn hall plan can arrive complete: the new-exhibition form and "New hall"
on the map both open a `.json` file with halls, booths, columns and doors in
metres (`src/lib/portal/hall-plan.ts`). It is read in the browser; a file that
doesn't fit is refused whole, and a hall whose booths didn't save is removed
again.

```json
{
  "format": "aratta-hall-plan",
  "version": 1,
  "note": "shown before the halls are created",
  "halls": [
    {
      "name_fa": "سالن نمونه", "name_en": "Sample hall", "width_m": 20, "depth_m": 12,
      "booths": [
        { "code": "1", "x": 0, "y": 0, "width": 8, "depth": 6, "area_m2": 33, "open_sides": 2, "status": "held",
          "outline": [[0, 0], [8, 0], [8, 3], [3, 3], [3, 6], [0, 6]], "notes": "optional" }
      ],
      "features": [{ "kind": "column", "x": 9, "y": 9, "width": 1, "depth": 1 }]
    }
  ]
}
```

`outline` is only for booths that aren't rectangles; the map draws the shape and
puts the company name in its widest part. `area_m2` is the area written on the
drawing and wins over the drawn one. Plan files can hold company names, so they
belong in the project's files, not in this public repository.

## Importing the Excel workbook

The importer reads Aratta's "CRM of Exhibitions" workbook: hall drawings
(merged cells become booths, fill colours become sales status), proforma
invoices, booth-build and flooring sales, equipment rental sheets, CRM
follow-up columns per salesperson, clearance guarantees, flight lists and
contact lists.

```bash
# 1. Guess what every sheet is. Review imports/plan.json by hand.
npm run import:workbook -- plan "CRM of Exhibitions.xlsx"

# 2. See exactly what would be imported, with warnings.
npm run import:workbook -- preview "CRM of Exhibitions.xlsx" --plan imports/plan.json

# 3. Write it. Safe to repeat: every row has an import key and updates in place.
SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… \
  npm run import:workbook -- apply "CRM of Exhibitions.xlsx" --plan imports/plan.json
```

Before applying, set these in the plan:

- `exhibitions[]`: fix slugs and names, and give sheets marked `-unknown` a year.
- `sheets[].exhibition`: assign sheets the importer couldn't place (the flight
  list, guarantees and the general CRM). Set `kind` to `skip` to leave a sheet out.
- `salespeople`: map each name to that person's staff email so deals and
  follow-ups get the right owner. Unmapped names are kept in the notes.
- `currency` (default `IRR`) and `vatRate` (default `0.1`).

The workbook contains personal phone numbers. `imports/` and `*.xlsx` are
git-ignored. Keep both off shared drives and out of the repository.

## Upcoming exhibitions on the website

The landing page and the exhibitions page show an "upcoming" calendar.

- In the portal, **Upcoming work** (`/fa/staff/upcoming`) lists every
  exhibition with two switches for managers: **Show on website** and
  **Booth inquiries open**, plus an optional one-line intro per language.
- The website reads only the `website_exhibitions` view
  (`supabase/migrations/20261103090800_website_calendar.sql`) with the
  publishable key. It exposes listed, non-archived exhibitions and only their
  names, venue, city, dates, colour and the two switches. Prices, notes,
  booths and companies never leave the staff side.
- Pages refresh the calendar every ten minutes. Without Supabase settings, or
  if the request fails, the site shows Aratta's recurring series
  (`src/data/exhibition-series.ts`) as "dates to be announced", never with
  a made-up date.
- Every button on the public calendar, booth request and equipment request
  only prepares an email draft or a calendar file. Nothing is booked or paid
  through the website.

The same page gives staff one agenda across all exhibitions: milestones
(build-up, opening, last day, hall cleared), tasks, deal follow-ups,
equipment deliveries and pickups (merged per exhibition and day) and unpaid
invoices due (finance roles only). Overdue work is pinned on top, and the
"Add to my calendar" button exports the visible agenda as an `.ics` file.

## Learning, badges and the work record

`/fa/staff/learn` teaches the portal to someone who has nobody next to them.

- **Lessons** (`src/lib/portal/lessons.ts`): each is a guided tour on the real
  page, two short questions and, for most, a practice. A newcomer gets the first
  one by itself; after that a strip on each page offers the lesson of that page,
  and the question mark in the top bar starts it any time. All can be repeated.
  People only see the lessons of work they may do.
- **Practice** runs on the same pages with sample data that lives in memory
  (`DemoStore` with `keep: false`). Nothing reaches the database, nobody is
  notified, and it is gone when the practice ends. The person's own portal stays
  available as `home` in `usePortal()`.
- **Badges**: one per section of lessons, three for learning as such, nine for
  work. Work badges count records the portal has anyway (tasks, calls, sales,
  handovers, problems), never anything typed in for the purpose.
- **Work record** (`src/lib/portal/achievements.ts`): keeping deadlines counts
  only tasks given by someone else, with a deadline that has come. Below five of
  them no percentage is shown. Rows loaded from the old workbook (`import_key`)
  count for nobody. Managers see everybody's, in order of name and not as a
  ranking, can print it, and can send a thank-you note that stays on it. An
  employee sees their own; only the number of deadlines they moved back
  themselves is for managers, and the page says so. Nothing here changes or
  suggests pay.

Progress is kept on the device and, once `20270101150000_learning_and_recognition.sql`
has run, in `learning_progress`, so it follows the person to another device.
Without those tables the lessons work all the same; thank-you notes and
colleagues' lessons need them.

To add a lesson: an entry in `lessons.ts`, a `data-tour` mark on each spot it
lights up, and for a practice a check in `practice.ts`.
`tests/portal-learning.test.mjs` holds every lesson to that.

## Team chat

`/fa/staff/chat` is a Slack-style chat inside the portal and the phone apps (the
apps load the same pages, so nothing extra is needed there).

- Channels everyone can read (#گفتگوی عمومی, #فروش, #اجرا و سالن, #هشدارها are
  made by the migration and every active colleague joins them), private channels
  for the people added, and direct messages between two colleagues. Managers
  cannot read other people's direct messages.
- @mentions, photos and files (stored in the private `documents` bucket under
  `chat/`), reply-to, edit and remove your own message (managers can remove any),
  mute a conversation, unread and @ badges on the menu and tab bar.
- Unread counts live on `chat_members`, so each device only listens to its own
  rows. Direct messages and @mentions create a `notifications` row, which the push
  function sends to phones.
- Booth problems (the red flag) post into #هشدارها automatically when the
  `problems` table exists.
- **Requests**: **+** in a chat, then "ask a colleague for something" makes a task
  and shows it in the conversation as a card with its state, its deadline and
  Start and Done for whoever has it. Any message can be turned into a task.
- In a conversation of two, "seen" stands under the last message the other has read.

### The assistant in the chat

Where the [AI assistant](assistant.md) is connected:

- The **star** beside the box, or `@دستیار`, asks your own assistant. The answer
  comes as a message everyone in that chat can read.
- **A colleague's assistant** answers for someone who hasn't: what the portal
  shows about their tasks and booths. It never decides, promises or gives a price
  for them, and says when they have to answer themselves.
- **Suggest a reply** writes a draft into the box. Nothing is sent by itself.
- On its own page the assistant can **write to a colleague** when asked to.

Words of an assistant show its person's picture with a star, the label "AI" and,
when somebody else asked, by whose request. They are saved as a message of the
person who asked (`entity_type = 'assistant'`, `entity_id` = whose assistant), so
the database always knows who is behind it and its rules stay as they are
(`src/lib/portal/chat-ai.ts`).

Inside the chat the assistant can only look things up, in the browser and with the
rights of the person who asks. It never sees website visitors' requests there. The
last 20 messages of that conversation go to the AI service, and the box says so.

### AI agents in the chat

Agents (Grok, ChatGPT, Claude…) can post into and read the open channels. They
never see direct messages or private channels.

1. Vercel env `SUPABASE_SERVICE_ROLE_KEY` (server only, never `NEXT_PUBLIC_`).
2. Vercel env `CHAT_AGENT_TOKENS`, one `Name=token` per agent, comma separated,
   each token at least 24 random characters, e.g.
   `Grok=…,ChatGPT=…`. The name is what the team sees on the message.
3. The agent calls:

```bash
# post (channel defaults to "alerts"; link must start with /staff/)
curl -X POST https://<site>/api/chat/agent \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"channel":"operations","text":"سه غرفه هنوز برق ندارند","link":"/staff/map"}'
# read the last 30 messages of a channel
curl "https://<site>/api/chat/agent?channel=general&limit=30" -H "Authorization: Bearer <token>"
```

Database-side, `chat_post_as_bot(channel, bot, text, …)` does the same and is only
callable by the service role and by triggers.

## Tests

```bash
npm test                                            # unit tests incl. importer and live merge
PGHOST=… PGPORT=… PGUSER=postgres npm run test:db   # migrations + permission tests on local Postgres
```

## If Supabase cloud is unreachable from Iran

The schema is standard Postgres, and Supabase is open source. If reaching the
hosted service from Iran becomes a problem, the same stack can run self-hosted
(Docker) on an Iranian provider. The importer also writes straight to Postgres
with `--database-url`.
