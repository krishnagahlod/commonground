# Way In (formerly CommonGround)

**Find who is hiring, the person there you share the most with, and send a short, true email.** A golash app (wayin.golash.in, in progress on the `platform` branch).

> The version submitted to Proofr on 7 Dec 2026 is preserved at the tag [`proofr-submission`](https://github.com/krishnagahlod/commonground/tree/proofr-submission) and stays live at https://commonground-krishna.vercel.app.

**New on this branch**
- **IIT Bombay placement rules** (`src/lib/rules.ts`). Companies that recruit at IITB are flagged, using names only from `src/data/campus-iitb.json`, built by `scripts/build-campus.mjs`. That file is private and not in this repo; without it, the app says it can't flag them. Until 31 Mar 2027, registered students must confirm Placement Office permission for each company before a send or a scheduled send. Logging an offer reminds you to report it within one working day.
- **Opt-out page** at `/opt-out` and a suppression list in the shared golash Supabase project (Opportunity OS migration 0029). Only SHA-256 hashes are stored. Every email gets a footer line linking to the page.
- **Guessed addresses stay on the device.** `db.json` ships only addresses that founders published themselves. Guesses are built in the browser (`localAddress`), and the Gravatar check runs there too.

---


**Warm cold emails to founders of Indian startups.** Upload your CV, see 323 founders across 190 Indian startups ranked by what you actually share with them (school, employer, sector, skills), open each person's profile, review a short email built only from true, sourced facts, send it, and track what happens next.

Built for the Proofr founding-engineer assignment, with [Mapped](https://mpped.com) as the reference.

- **Live:** https://commonground-krishna.vercel.app (add `?demo` to load a demo profile)
- **Methodology doc:** [docs/METHODOLOGY.md](docs/METHODOLOGY.md)

## The flow

| Step | What happens | Where |
| --- | --- | --- |
| 01 Background | CV (PDF/text) is parsed **in the browser** with pdf.js and rule-based extraction: schools, companies, skills, sectors, year. Everything is shown back for editing, plus target roles (`src/data/roles.json`: 13 roles over InternPrep's 8 IITB placement sectors, with title synonyms), sectors, cities, stage, ask and a proof-of-work link. | `src/pages/Background.tsx`, `src/lib/extract.ts` |
| 02 Jobs | Open roles in India from Opportunity OS's public job feed (Supabase `opportunities`, anon key), filtered to your roles, internship or full-time, and fresher-friendly titles. Shows when it was found, the company's latest funding round from the news (marked `?` when matched by name only), and flags IITB campus recruiters. **Apply** opens the post and logs it to the pipeline; **Email** drafts to the best-matched founder there, citing the job. | `src/lib/jobs.ts`, `src/pages/Jobs.tsx` |
| 03 People | Every founder is scored with transparent weights (shared school 35, shared employer 30, fellow IITian 10, sector 15, role fit 10, skills up to 16, CTO or CEO for your role 6, a round in the last 180 days 8, stage 6, city 5). Each row says *why*. Funding rounds come from Opportunity OS's `funding_rounds` (Inc42, Entrackr, YourStory, ET Tech, TechCrunch India; regex, no AI), joined only to the hand-checked startups here, so the email can say "Congrats on the Series A round" and cite the article. | `src/lib/rank.ts`, `src/lib/funding.ts`, `src/pages/People.tsx` |
| Profile | Experience, education, what you have in common (with points), the company, email confidence, and every source URL. | `src/pages/ProfileDrawer.tsx` |
| 04 Emails | A template-first draft that asks for the job, a referral or a 15-minute chat: each sentence comes from one ranked reason or one field you typed, with a "facts used" panel. Optional **Polish with local AI** runs Qwen2.5-1.5B in the browser (WebLLM/WebGPU) and the rewrite is rejected if it adds any name or number not in the draft. | `src/lib/compose.ts`, `src/lib/llm.ts` |
| Campaign | Send window (days, hours, daily cap, minutes apart), **schedule all drafts** in ranked order or re-time one, pause/resume (missed slots are re-slotted, never burst), Due-now tray, remove from campaign, all undoable. | `src/lib/schedule.ts`, `src/pages/Emails.tsx` |
| 05 Pipeline | Drafted / Applied → Sent → Replied → Meeting → Offer → Closed, job links on cards, notes, reply rate, and in-thread follow-up nudges at day 4 and day 14. | `src/pages/Pipeline.tsx` |
| Data | The database, email confidence, mail providers, sources, and a review list of recently funded startups not in it yet. | `src/pages/DataPage.tsx` |

**Test mode is on.** The brief forbids emailing real founders, so every send opens Gmail compose addressed to *you*, with the founder's address in the subject line.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173  (add ?demo)
npm test           # extraction, ranking, email facts, AI-invention guard
npm run build
```

No API keys, no backend, no env vars. State lives in `localStorage`.

## The data pipeline

```bash
npm run data       # = node scripts/verify-emails.mjs && node scripts/build-db.mjs
```

1. `data/raw/batch-{A..J}.json`: the 190 startups and 323 founders, researched from public pages only (company sites, YC pages, Wikipedia, press). Batches E–J (8 Dec 2026) came from the funding news feed; every cited page was re-opened by a script to check it names the record, and funding amounts and schools were checked against the pages. Every record carries its source URLs.
2. `data/raw/emails-found.json`: founder addresses that founders or their companies published themselves (personal sites, own blog posts, decks), plus named-person addresses that reveal each domain's format.
3. `scripts/verify-emails.mjs`: DNS MX lookup and mail-provider detection per domain, pattern inference from published addresses, and a Gravatar check on every candidate address (free proof that an address exists). Writes `data/email-verification.json`.
4. `scripts/build-db.mjs`: integrity checks (every record sourced, no orphans) and merge into `src/data/db.json`, which the app ships with.

SMTP mailbox probing is the next step. It needs outbound port 25, which home ISPs block, so it is meant to run on a self-hosted [Reacher](https://github.com/reacherhq/check-if-email-exists) instance. See the methodology doc.

## Stack

Vite + React 19 + TypeScript + Tailwind v4 · pdf.js · WebLLM (Qwen2.5-1.5B-Instruct, on-device) · Vitest · Node scripts for data · static hosting on Vercel.

## Structure

```
src/lib/        extract.ts · rank.ts · roles.ts · jobs.ts · funding.ts · compose.ts · llm.ts · dict.ts · store.ts · core.test.ts
src/pages/      Background · Jobs · People · ProfileDrawer · Emails · Pipeline · DataPage
scripts/        verify-emails.mjs · build-db.mjs
data/raw/       researched batches + published-email evidence
```
