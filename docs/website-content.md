# Website content from the staff portal

Colleagues who may edit the website change its home page from the portal, at
**وب سایت → صفحه اول و بخش ها** (`/fa/staff/website?tab=content`) and
**عکس و فیلم** (`?tab=media`). No programmer and no new deployment is needed.

## What can be changed

- **Order and visibility** of every home page section below the 3D opening
  (arrows or drag, eye to hide). The opening is always first, the footer last.
- **Texts** of the built-in sections, Persian and English side by side: the
  opening (title, line, buttons, the words of each build step, figures), about,
  services, the exhibitor journey steps, registration, news heading, gallery
  pictures, common questions and contact address and numbers.
- **Added sections**, placed anywhere: text and picture (or film), a film or
  large picture, a photo gallery, a timeline (history, show-day programme,
  project stages), figures, and a call to action with one or two buttons. Each
  has its own colour.
- **Media library**: pictures (made lighter in the browser) and MP4/WebM films
  up to 50 MB, with a still taken from the film and a description in both
  languages. A file still shown on the site cannot be deleted.

Sections filled from the portal's own records (upcoming and held exhibitions,
news posts, partners) keep their data from there; only their place and
visibility are set here.

## Draft, preview, publish, undo

Every change is a draft first; visitors keep seeing the published copy.
**پیش نمایش** (`/fa/preview`, staff only, not indexed) shows the home page
with all drafts. **انتشار همه** publishes, and the site shows it at once (the
`website-content` cache tag) or within ten minutes. Each published copy is kept
in `website_content_versions`; **نسخه های قبلی** puts an earlier one back in
the form. The editor warns about texts written in one language only.

## Who may edit

Managers and above, members of the marketing department, and anyone an
administrator switches on under **تیم → a colleague → ویرایش سایت**
(`staff_members.website_editor`). The database enforces the same rule
(`can_manage_website()`); everyone on staff can look.

## How it is built

- `src/lib/website-content.ts`: the sections, fields, cleaning and the rules
  that lay changes over the texts in the code (pure, tested in
  `tests/website-content.test.mjs`).
- `supabase/migrations/20270101180000_website_content.sql`: tables, rules, the
  public view `website_live_content` (published copies only) and 50 MB films in
  the `website` bucket. Tests: `supabase/tests/website_content.test.sql`.
- `src/lib/website-content-source.ts` reads the view for the public pages and
  the drafts (with the colleague's own session) for the preview.
- Portal screens: `src/components/portal/website/content/`.

If the table is missing or the database does not answer, the website shows the
texts written in the code, exactly as before.
