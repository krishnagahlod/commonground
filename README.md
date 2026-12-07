# CommonGround

**Warm cold emails to founders of Indian startups.** Upload your CV, see 108 founders across 56 Indian startups ranked by what you actually share with them (school, employer, sector, skills), open each person's profile, review a short email built only from true, sourced facts, send it, and track what happens next.

Built for the Proofr founding-engineer assignment, with [Mapped](https://mpped.com) as the reference.

- **Live:** https://commonground-krishna.vercel.app (add `?demo` to load a demo profile)
- **Methodology doc:** [docs/METHODOLOGY.md](docs/METHODOLOGY.md)

## The flow

| Step | What happens | Where |
| --- | --- | --- |
| 01 Background | CV (PDF/text) is parsed **in the browser** with pdf.js and rule-based extraction: schools, companies, skills, sectors, year. Everything is shown back for editing, plus four questions (sectors, cities, stage, ask). | `src/pages/Background.tsx`, `src/lib/extract.ts` |
| 02 People | Every founder is scored with transparent weights (shared school 35, shared employer 30, fellow IITian 10, sector 15, skills up to 16, CTO 6, stage 6, city 5). Each row says *why*. | `src/lib/rank.ts`, `src/pages/People.tsx` |
| Profile | Experience, education, what you have in common (with points), the company, email confidence, and every source URL. | `src/pages/ProfileDrawer.tsx` |
| 03 Emails | A template-first draft: each sentence comes from one ranked reason or one field you typed, with a "facts used" panel. Optional **Polish with local AI** runs Qwen2.5-1.5B in the browser (WebLLM/WebGPU) and the rewrite is rejected if it adds any name or number not in the draft. | `src/lib/compose.ts`, `src/lib/llm.ts` |
| Campaign | Send window (days, hours, daily cap, minutes apart), **schedule all drafts** in ranked order or re-time one, pause/resume (missed slots are re-slotted, never burst), Due-now tray, remove from campaign, all undoable. | `src/lib/schedule.ts`, `src/pages/Emails.tsx` |
| 04 Pipeline | Drafted → Sent → Replied → Meeting → Closed, notes, reply rate, and follow-up nudges after 5 days. | `src/pages/Pipeline.tsx` |
| Data | The database, email confidence, mail providers, sources. | `src/pages/DataPage.tsx` |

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

1. `data/raw/batch-{A..D}.json`: the 56 startups and 108 founders, researched from public pages only (company sites, YC pages, Wikipedia, press). Every record carries its source URLs.
2. `data/raw/emails-found.json`: founder addresses that founders or their companies published themselves (personal sites, own blog posts, decks), plus named-person addresses that reveal each domain's format.
3. `scripts/verify-emails.mjs`: DNS MX lookup and mail-provider detection per domain, pattern inference from published addresses, and a Gravatar check on every candidate address (free proof that an address exists). Writes `data/email-verification.json`.
4. `scripts/build-db.mjs`: integrity checks (every record sourced, no orphans) and merge into `src/data/db.json`, which the app ships with.

SMTP mailbox probing is the next step. It needs outbound port 25, which home ISPs block, so it is meant to run on a self-hosted [Reacher](https://github.com/reacherhq/check-if-email-exists) instance. See the methodology doc.

## Stack

Vite + React 19 + TypeScript + Tailwind v4 · pdf.js · WebLLM (Qwen2.5-1.5B-Instruct, on-device) · Vitest · Node scripts for data · static hosting on Vercel.

## Structure

```
src/lib/        extract.ts · rank.ts · compose.ts · llm.ts · dict.ts · store.ts · core.test.ts
src/pages/      Background · People · ProfileDrawer · Emails · Pipeline · DataPage
scripts/        verify-emails.mjs · build-db.mjs
data/raw/       researched batches + published-email evidence
```
