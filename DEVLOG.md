# Chasely dev log

## Idea scoring (picked from the ROADMAP queue, item 32 "Invoice Chaser")

| Idea | Pain | Buyer clarity | Demo in 30 s | Differs from shipped work | Total /20 |
| --- | --- | --- | --- | --- | --- |
| Invoice Chaser (chosen) | 5 | 5 | 5 | 4 | 19 |
| Contract renewal radar | 4 | 4 | 3 | 4 | 15 |
| Field-service dispatch board | 4 | 4 | 3 | 3 | 14 |

Chosen because late payment is the most universal small-business cash problem, the value is a dollar figure, and "press the autopilot button, watch the queue empty" demos in seconds. No web research pass was run this time.

## Buyer and problem

Owner or ops lead at a 10 to 30 person agency or studio. Tens of thousands sit in overdue invoices, chasing is manual and awkward, nobody owns it.

## Key decision

Keep all logic in one pure domain package used by both the serverless API and an in-browser fallback. It made the "API or browser" label honest, and the same tests cover both paths.

## Bugs worth remembering

- First forecast was spiky and week 0 was inflated: overdue invoices were dated "tomorrow". Fixed by predicting from the remaining wait on the client's usual lateness and spreading each payment over three days.
- The "Reminder sent" confirmation vanished: it lived in the detail panel, which remounts when the invoice leaves the filtered list. Found by the UI test, fixed by lifting the note to the queue page.
- Footer fine print was left over from the previous project ("No real patients"). Caught by looking at the screenshots, not by tests.

## Lesson

Look at every screenshot before writing tests. A visual pass found a copy leftover and a low-contrast label that 80 green tests would never have caught, while the tests found a state bug the eye missed.

## Numbers

82 tests in 4 files (domain, store, API and client fallback, UI flows). Lint, typecheck and build clean. Bundle 264 kB JS (83 kB gzip).
