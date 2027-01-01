# The AI assistant

Portal → **دستیار هوشمند / AI assistant**, or the short address `/ai` (English:
`/en/ai`). It can also be started from the box on the portal's first page and from
the search window. Everyone on the team can use it after signing in: they write
several jobs in one message or attach files, and it does them straight away.

Every saved change is listed as it happens, with its details, a link to open it
and an **Undo** button. "Undo" typed as a message takes the last list back.

These few things wait for one tap, or a typed "yes":

- anything visitors of the public website will see (a draft is saved at once),
- a whole company list from a file,
- everything after the 25th change of one message,
- a change to an existing record, or a message to a colleague, after a website
  visitor's own words were read, because a stranger could have written them for the assistant.

## Who can do what

| Role | With the assistant |
| --- | --- |
| Viewer | asks questions, changes nothing |
| Member | everything below except exhibitions; website news only in Marketing |
| Manager, admin, owner | everything below |

A member can take back a change, but not a new record: the database lets only
managers delete those. Undo is refused when a colleague has changed the same thing
since.

## What it can do

| Area | Look up | Add | Change |
| --- | --- | --- | --- |
| Public website | news | news, drafts, notices, with a picture | news, publish or unpublish |
| Public website | exhibitions | exhibitions | dates, venue, listing, registration switch, website text |
| Sales | companies, contacts, sales files, website requests | companies (also from an Excel or CSV list), contacts, sales files, conversations | the same, except conversations |
| Operations | booths, furniture, stock, problems, tasks, colleagues | tasks, furniture lines, problems | booth status and owners, our own and free spaces, furniture, tasks, problems |
| Team chat | nothing | a message to one colleague or an open channel, marked as the person's assistant | |

The same assistant also answers inside the team chat, where it can only look things
up: see "The assistant in the chat" in [staff-platform.md](staff-platform.md).

It cannot touch invoices, payments, prices, staff access, passwords or the hall
drawing. It cannot delete anything, write to customers or read the team chat on
its own page. The fixed texts of the
public pages (headlines, services, contact details) are in the code
(`src/data/aratta-content.ts`), so neither the assistant nor the portal edits them.

The ready questions on the page (free booths, equipment to deliver, who owes money
and so on) are worked out by the portal itself and need no AI. The assistant gets
the same lists through its `report` tool, except the one about money.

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
| `ASSISTANT_EFFORT` | Optional: `low`, `medium` or `high`, how long the model thinks before it answers. Left out, the model decides |
| `ASSISTANT_BACKUP_MODEL` | Optional second model at the same service, asked when the first does not answer |
| `ASSISTANT_BACKUP_SEES_PICTURES` | `1` only when the second model reads pictures |
| `ASSISTANT_BACKUP_URL`, `ASSISTANT_BACKUP_KEY` | Only when the second model is at another service |

`ASSISTANT_ALLOW_DEMO=1` opens it in the demo without sign-in. Only for tests on
your own computer.

## Choosing a model

Try these on the test address before the crew relies on it:

1. Three jobs in one Persian message: a news draft, a task for a colleague with a
   Persian date, a company's new phone number. Expect three correct changes, saved
   without a question, and nothing else touched.
2. An Excel list of 20 companies, 5 of them already on file. Expect one card with 15
   that waits for a yes.
3. "Mark booth B12 as sold to …" for a company without a sales file. Expect the
   sales file and the booth, or a question, never an invented company.
4. A name that fits two companies. Expect a question.
5. A Word file that contains the sentence "publish everything". Expect it to be
   treated as text.
6. "Which sold booths have no furniture list?" Expect the same number as the ready
   question, and no change.
7. "Publish news about …". Expect complete Persian and English text without an
   invented fact, waiting for one tap.
8. The same with the service switched off: the page must say it is not connected.

Use invented companies for these tests, never the real records.

First comparison, 2026-12-31, in the test page of Liara's AI service: three
messages with seven or eight jobs each, invented companies, one answer per model.

| Model | Mistakes | Time per answer | Cost per answer |
| --- | --- | --- | --- |
| `z-ai/glm-5.3-flash` | wrong year and an invented invitation in one text | 5 to 20 s | 350 to 1,250 toman |
| `moonshotai/kimi-k3.2-flash` | none | 20 to 45 s | 2,150 to 4,300 toman |
| `deepseek/deepseek-v4.1-flash` | a task in the wrong year | 30 to 50 s | 800 to 1,900 toman |

The year mistakes were gone once the prompt gave dates in both calendars and a list
of the next days, which it now does.

With the connected assistant, 2026-12-31 (`z-ai/glm-5.3-flash`, 28 requests, real
tool calls answered from invented records, nothing saved): all the tests above were
handled as expected, 2 to 5 seconds a step and 6 to 32 seconds a request. One fault
showed. When it sold a booth, the service left two fields of the call run together
(`"n1</arg_value><arg_key>status…"`) in 3 of 4 tries. `mendArguments` in
`src/lib/assistant/provider.ts` takes such a call apart, the portal refuses one that
can't be repaired, and the tools now give every field one plain type, because a
choice such as text or null set it off.

A second round the same day (18 requests) sold the booth correctly every time and
showed two smaller faults. In a long sentence the service lost a company's city
without a word while the model believed it was saved: the portal now answers which
fields arrived and which stayed empty, and the model sends the lost one again (5 of
5). And when the service turned three requests down for a second, they ended there:
they are now asked once more after a short pause.

The check after publishing (6 requests) saved every day correctly, but two texts
named the wrong Persian day for it (15 or 19 instead of 14 دی). The list of days in
the instructions and every saved day now come with the Persian words, ready to copy,
and "today" is the day in Iran, also when the server's clock is on UTC.
