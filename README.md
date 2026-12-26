# Chasely

[![CI](https://github.com/akx-vishnu/chasely/actions/workflows/ci.yml/badge.svg)](https://github.com/akx-vishnu/chasely/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Get paid sooner without the awkward emails.** Chasely scores every client by how they really pay, drafts the right reminder for the day, tracks promises to pay and forecasts the next eight weeks of cash.

**Live demo: https://chasely-akshaj.vercel.app** (no sign-up, synthetic data)

![Chasely landing page](docs/landing.png)

## The problem and the buyer

The buyer is the owner or ops lead of a 10 to 30 person agency, studio or consultancy. There is no finance team. Invoices go out on net 30 or net 45, and a third of them are paid late. Chasing is done by hand from a spreadsheet, usually on a Friday afternoon, and it feels awkward, so it slips. In the demo books that means **$197,050 overdue (45% of receivables) and 97 days to get paid**.

Chasely answers three questions every Monday:

1. Who do I nudge today, and how hard? (a ranked queue, with tone picked by invoice age and client reliability)
2. Who promised to pay, and did they? (promise tracking with a broken-promise penalty)
3. What cash can I count on over the next eight weeks, with and without chasing? (a forecast with a slider for how much a reminder helps)

## What is in it

| Screen | What it does |
| --- | --- |
| Landing | Pitch, how it works, ROI calculator, pricing, link into the demo |
| Overview | Receivables, aging buckets, who to chase first, 4-week cash, activity feed |
| Chase queue | Ranked invoices, four reminder tones, editable draft, send, copy, mark paid, log a promise, CSV export, autopilot |
| Clients | Reliability score from history, late rate, broken promises, printable statement |
| Forecast | 8 weeks with and without chasing, adjustable reminder effect |
| Settings | Company, sender, late fee, call threshold, cadence |

![Overview](docs/overview.png)
![Chase queue](docs/chase.png)
![Forecast](docs/forecast.png)

## Architecture

```mermaid
flowchart LR
  UI[React UI<br/>hash routes + useReducer] -->|POST ledger| API[Vercel functions<br/>api/queue, forecast, draft, summary]
  UI -.->|API unreachable| Local[Same domain code<br/>runs in the browser]
  API --> Domain
  Local --> Domain
  Domain[Pure domain package<br/>reliability, aging, forecast,<br/>queue, messages, validate]
  UI --> Store[(localStorage<br/>chasely-v1)]
```

The domain code in `src/domain` is pure TypeScript with no framework imports. The serverless handlers in `api/` and the UI both call it. Each screen asks the API first and falls back to running the same functions locally, and the interface shows which one answered ("Ranked by the API in 41 ms" or "Ranked in your browser").

## Decisions

- **Reliability from history, not a flat rule.** Score = 100 minus 2.2 per average day late, 20 times the late rate, 8 per broken promise, blended with a small prior so a new client is not a perfect 100. It is explainable on the Clients screen.
- **The forecast is a model, and says so.** Each open invoice is expected on the client's usual lateness, spread over a few days, weighted by the chance they pay. Chasing shortens the wait by a share you control. That share is an assumption, not a measured result.
- **Tone follows age and reliability.** Heads-up before the due date for clients who pay late, friendly up to 14 days, firm to 30, final after that. Large final-stage invoices are flagged for a phone call instead.
- **One shared domain package** so the API and the offline fallback cannot drift apart. Tests run the handlers and the browser path against the same ledger.
- **Deterministic seed and simulated replies.** A seeded RNG (mulberry32) builds the demo books and drives autopilot replies, so every run and every test is reproducible.

## Real vs mocked

| Real | Mocked |
| --- | --- |
| Reliability scoring, aging, DSO, forecast, tone selection, draft writing, validation | Clients, invoices and payment history are synthetic |
| Serverless API with input validation and error codes | Sending is simulated: nothing is ever emailed to a client |
| State kept in the browser between visits | Client replies during autopilot are simulated |
| CSV export and printable statements | Pay links point to a placeholder domain; no accounting sync or payments |
| ROI calculator | Pricing is illustrative |

## Run it

```bash
npm ci
npm run dev        # http://localhost:5173
npm test           # 82 tests (domain, store, API handlers, UI flows)
npm run lint       # oxlint
npm run build      # typecheck + production build
```

Stack: React 19, TypeScript (strict), Vite, Vitest with Testing Library, oxlint, GitHub Actions, Vercel.

## Want something like this built?

I build focused finance, booking and operations tools for small teams.

Built by [Akshaj V Nair](https://akshajvnair.vercel.app) · [GitHub: akx-vishnu](https://github.com/akx-vishnu) · [Hire me](https://akshajvnair.vercel.app)
