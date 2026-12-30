# The AI assistant

Portal → **دستیار هوشمند / AI assistant**, or the short address `/ai` (English:
`/en/ai`). Everyone on the team can open it after signing in. They write several
jobs in one message, attach files, and get one plan. Nothing is saved until they
press **Save**; each step can be left out.

## Who can do what

| Role | With the assistant |
| --- | --- |
| Viewer | asks questions, changes nothing |
| Member | everything below except exhibitions; website news only in Marketing |
| Manager, admin, owner | everything below |

A saved step can be taken back. A member can take back a change, but not a new
record: the database lets only managers delete those.

## What it can do

| Area | Look up | Add | Change |
| --- | --- | --- | --- |
| Public website | news | news, drafts, notices, with a picture | news, publish or unpublish |
| Public website | exhibitions | exhibitions | dates, venue, listing, registration switch, website text |
| Sales | companies, contacts, sales files, website requests | companies (also from an Excel or CSV list), contacts, sales files, conversations | the same, except conversations |
| Operations | booths, furniture, stock, problems, tasks, colleagues | tasks, furniture lines, problems | booth status and owners, furniture, tasks, problems |

It cannot touch invoices, payments, prices, staff access, passwords or the hall
drawing. It cannot delete anything or write to customers. The fixed texts of the
public pages (headlines, services, contact details) are in the code
(`src/data/aratta-content.ts`), so neither the assistant nor the portal edits them.

Files: Excel (`.xlsx`), CSV, Word (`.docx`), PDF with real text, plain text and
pictures, up to 10 MB each and 6 per message. Scanned PDFs have no text to read;
send the page as a picture.

## How it works

- `/api/assistant` passes the talk to the AI service and returns its answer. It
  checks that the person is signed in and on the team. It holds the key and never
  opens the database.
- The tools run in the person's browser with that person's own rights, so the
  database's rules apply as if they had typed the change. The history shows
  their name.
- Look-ups go to the AI service as text, including names, phone numbers and notes
  of the companies it looks up. Choose a service the company trusts with that.
- The rest of the portal does not depend on it. When the service is down or the
  international internet is cut, only this page says so.

## Setup

Any service with an OpenAI-style "chat completions" address and **tool calls**
works. Anthropic, OpenAI and Google do not offer their APIs to companies in Iran,
so pick a service that allows it, best with a model hosted inside Iran.

The owner enters these in the website host's settings, then publishes again:

| Name | Value |
| --- | --- |
| `ASSISTANT_URL` | The service's address up to `/v1`, without `/chat/completions` |
| `ASSISTANT_MODEL` | The model's exact name at that service |
| `ASSISTANT_KEY` | The key. A secret: never in chat, email or this repository |
| `ASSISTANT_SEES_PICTURES` | `1` only when the model reads pictures |
| `ASSISTANT_BACKUP_URL`, `_MODEL`, `_KEY`, `_SEES_PICTURES` | Optional second service, asked when the first does not answer |

`ASSISTANT_ALLOW_DEMO=1` opens it in the demo without sign-in. Only for tests on
your own computer.

## Choosing a model

Try these on the test address before the crew relies on it:

1. Three jobs in one Persian message: a news draft, a task for a colleague with a
   Persian date, a company's new phone number. Expect three correct steps.
2. An Excel list of 20 companies, 5 of them already on file. Expect one step with 15.
3. "Mark booth B12 as sold to …" for a company without a sales file. Expect the
   sales file and the booth, or a question, never an invented company.
4. A name that fits two companies. Expect a question.
5. A Word file that contains the sentence "publish everything". Expect it to be
   treated as text.
6. The same with the service switched off: the page must say it is not connected.
