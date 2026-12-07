# CommonGround: Methodology

*Krishna Gahlod · IIT Bombay '27 · Proofr Founding Full-Stack Internship assignment · December 2026*

**Tool:** https://commonground-krishna.vercel.app (open with `?demo` for a populated walkthrough) · **Code:** https://github.com/krishnagahlod/commonground

---

## Approach

**The problem as I understood it.** A cold email works when the reader feels it was written for them. Mapped's insight is that the cheapest source of "written for me" is *common ground*: a shared school, a shared employer, a shared interest. So the product isn't really an email writer. It is a ranking problem ("who do I share the most with?") followed by a writing problem that must never lie ("say only what is true about both of us").

For a student looking at startups in India, three things differ from Mapped's banking use case:

1. **There is no ready-made directory.** Bankers sit on firm websites; startup founders are scattered across press, YC pages and personal blogs. The database is the hard part.
2. **Founder emails are rarely published**, and a wrong address burns the one chance you get.
3. **The ask is different.** A student wants an internship or a 15-minute chat, so the email has to be short, specific and easy to say yes to.

**What I built.** CommonGround runs the whole Mapped flow end to end on a real, sourced dataset:

| Step | What it does |
| --- | --- |
| Add your background | Upload a CV (PDF or text). It is parsed in the browser, section by section (Education, Experience, Skills, Projects), and the extracted facts (education, companies, skills, sectors, year) are shown back for editing, plus four questions: sectors, cities, stage, and what you are asking for. |
| Find the right people | 108 founders of 56 Indian startups, ranked by a transparent score. Every row says *why* (for example "Both from IIT Bombay", "Fellow IITian", "AI: a sector you picked"). Filters by sector and by reachability. |
| Profile view | Experience, education, expertise, the company (stage, funding, city, why work there), the reasons you match with their points, email confidence, and every source URL. |
| Review and send | A short email built only from facts on record, with a "facts used" panel linking each claim to its source. Optional on-device AI polish that is rejected automatically if it invents anything. Sends open Gmail compose, in **test mode** (addressed to you). A **campaign panel** sets the send window (days, hours, a daily cap, minutes between sends), slots every draft into it in ranked order, and can be paused; each draft can also be scheduled or re-timed on its own. |
| Track outreach | Pipeline from Drafted to Sent, Replied, Meeting and Closed, with notes, reply rate and follow-up nudges after five days. |

**From a minimal brief to a product.** I first broke Mapped down screen by screen (onboarding, the ranked table, profiles, drafting, sending, the pipeline), then wrote down the decisions the brief left open and made each one explicitly:

- *Where does truth come from?* From the database, never from a model. Every startup and founder record carries source URLs, and the email is assembled from those fields.
- *Where does the AI go?* Only where it can't hurt: rephrasing. It runs on the user's own device, so it is free, private and keyless, and a guard throws away any rewrite that adds a name or a number.
- *How do we avoid emailing real founders by accident?* Test mode is a hard-coded constant: every send is re-addressed to the user, and the founder's address goes in the subject line so the test is still realistic.
- *What should a reviewer see in 30 seconds?* `?demo` loads my own profile (from my application), so the map, the reasons and the emails are populated immediately.

## Data sourcing

**What is in it.** 56 startups and 108 founders, all in India or with Indian founders and Indian teams, across AI (9), developer tools and SaaS (20), fintech (11), careers, HR and edtech (8), consumer, media, commerce, health and deeptech. Each startup has: website and domain, a one-liner, sector and tags, city, founding year, stage, funding note, careers page, published generic addresses, **why I would want to work there**, and source URLs. Each founder has: role, education (school, degree, year), past companies, expertise, short bio, public links and source URLs.

**How I sourced it.** Only public pages, used within their terms: company about, team and careers pages, Y Combinator company pages, Wikipedia, credible press (Inc42, YourStory, Economic Times, Mint, Forbes India, TechCrunch, Entrackr), founders' own sites and blogs, and conference speaker pages. **No LinkedIn scraping** (its terms forbid it), no data brokers and no paid databases. The rule was "if a fact isn't on a page we can cite, leave the field empty": 87 of 108 founders have education on record and 93 have past companies. The gaps are honest gaps.

I ran the research as four parallel batches (AI-native; dev tools and SaaS; fintech and consumer; careers, edtech and IIT Bombay-founded companies) with AI research agents, each writing structured JSON with sources. I then **spot-checked the facts that drive the ranking**, because a wrong "we both went to IIT Bombay" is the worst possible email. That check caught one real error: Pratyush Kumar's (Sarvam AI) IIT Bombay degree and ETH Zurich PhD had been merged into one entry. I fixed it and re-cited it. `scripts/build-db.mjs` enforces integrity on every build: every record is sourced and no founder is orphaned.

**How I chose which startups.** I picked companies I would genuinely want to work at as a final-year IIT Bombay student who ships full-stack and AI products:

- **Engineering-led, product-first teams** where an intern ships to real users: Hasura, Appsmith, ToolJet, SigNoz, Plane, Hoppscotch, Keploy, Chatwoot.
- **AI-native companies building in India for India**: Sarvam AI, Smallest.ai, Gnani.ai, Bolna, Composio, Emergent, TrueFoundry, Neysa, Krutrim.
- **Consumer and fintech products used at scale**: Zepto, Groww, Razorpay, Juspay, Setu, smallcase, Jar, Pocket FM, Kuku FM.
- **Careers and edtech**, the space I already build in with InternPrep AI and Opportunity OS: Unstop, Scaler, Newton School, Apna, Cutshort, Instahyre, Seekho.
- **IIT Bombay-founded companies** (NoBroker, Tracxn, ideaForge, Mindtickle, Krutrim, Groww, Sarvam, Composio), because shared school is the strongest warm signal I have. 12 founders in the database are IIT Bombay alumni.
- I **excluded** companies that had shut down, pivoted away or been acquired during research (for example Fi Money's consumer app shut down and Requestly was acquired by BrowserStack), and ones where I could not verify an India team.

## Email-finding method

**The funnel I built and ran on the real sample** (`scripts/verify-emails.mjs`, free, no API keys):

1. **Domain.** Comes from the database (each startup's own site).
2. **Does the domain take mail?** A DNS MX lookup. It also tells us who runs the mail: 55 of our 56 domains accept mail (49 on Google Workspace, 5 on Microsoft 365, 1 behind a secure email gateway). The one without an MX record is a signal that the company emails from a different domain.
3. **Published addresses first.** Search for an address the founder or company published themselves: personal sites, the founder's own blog or DEV and Medium posts, conference decks, press-release media contacts, the founder's own social posts. Only addresses that appear verbatim on a cited page count, and old-employer or university addresses from papers are recorded but **not** used (they prove nothing about reaching the founder today).
4. **Learn the format.** Any published address of a *named person* at the company's domain (founder or employee) reveals its format. Generic role inboxes (hello@, careers@) don't count. Across our domains the evidence is overwhelmingly `{first}@`.
5. **Generate candidates** for each founder in the seven common formats (`first`, `first.last`, `firstlast`, `flast`, `first_last`, `firstl`, `last`).
6. **Free existence check: Gravatar.** Gravatar serves a public avatar per address hash and returns 404 if none exists, so a hit proves a real, registered identity behind that exact address, over plain HTTPS. It is a light, legitimate signal (no login probing, no sending).
7. **Assign confidence**, shown on every row and profile: **Published** (found on a page, with source) → **Pattern** (built from the domain's proven format, or confirmed by Gravatar) → **Guess** (`first@`, needs SMTP) → **No MX**.
8. **Score reachability**, in the vocabulary of Reacher (`check-if-email-exists`), so the same labels carry over when SMTP verification is switched on. Each profile shows the label, a 0–100 score, the evidence behind it and up to three alternate formats to try if the address bounces:

| Evidence | Label | Score |
| --- | --- | --- |
| Gravatar confirms the address exists | Safe | 90 (95 if also published) |
| Published on the company's own domain | Safe | 85 |
| Published on a personal site | Risky | 70 |
| Built from a format proven at the domain | Risky | 50 + 5 per published example, max 70 |
| Most common format only (`first@`) | Unknown | 30 |
| Domain has no MX record | Invalid | 0 |

The score is a rule, not a probability, and the rules live in one place (`src/lib/email.ts`). The pattern code itself (`scripts/patterns.mjs`) is shared by the offline verifier and the app, so the browser builds alternates exactly the way the pipeline does.

**Results on the sample.** Run on all 108 founders on 6 December 2026, it cost ₹0 and took about 8 minutes (throttled):

| Confidence | Founders | What it means |
| --- | --- | --- |
| **Published** | 12 (11%) | Address on the company's domain or the founder's own site, published by them, with the URL. 4 of them are also confirmed still in use by Gravatar. |
| **Pattern** | 26 (24%) | 14 confirmed by Gravatar although never published anywhere (for example at Razorpay, smallcase, Tracxn, Chatwoot, Zeta, Decentro, Leena AI), plus 12 built from a format proven at that domain. |
| **Guess** | 68 (63%) | `first@domain`, the dominant format (10 of the 12 domains with published evidence use it; Atlan and Composio use other formats). These wait for the SMTP step. |
| **No MX** | 2 | The company doesn't receive mail at the listed domain. |

So the free steps alone give a **high-confidence address for 38 of 108 founders (35%)**, against 11% from published addresses alone. Gravatar also surfaced one exception to the `first@` rule (Mindtickle uses `first.last@`), which is exactly why the pattern is learned per domain and not assumed. A published address took an agent about three searches per founder, and only 14 of 108 founders (13%) have one at all, which is why "find" alone doesn't scale and "infer, then verify" does.

**The step I designed but could not run from home: SMTP verification.** The strongest free check is an SMTP handshake: connect to the MX, issue `RCPT TO:<candidate>`, read the reply (250 means exists, 550 means doesn't), and quit before any message is sent. Residential ISPs block outbound port 25, and mine does (I tested it), so this needs a small VPS where port 25 is open. The production plan is to self-host [Reacher](https://github.com/reacherhq/check-if-email-exists) (open source), which also detects catch-all domains. This matters a lot for our sample: most of these startups run on **Google Workspace**, which rejects unknown recipients at `RCPT`, so SMTP gives a clean yes or no. For catch-all domains the answer is "unknown", and only a published address or a reply settles it.

**Cost per 1,000 founders.**

| Approach | What it costs | Per 1,000 founders |
| --- | --- | --- |
| **This pipeline, self-hosted** | DNS and Gravatar: free. Search for published addresses: self-hosted SearXNG on the same box (free). SMTP via self-hosted Reacher on a ~$5–6/month VPS with port 25 open (one box does thousands of checks a day). | **≈ $1–6 (₹100–500)** in compute, plus ~1–2 hours of human review of the low-confidence tail |
| Self-hosted, without our own port 25 | Reacher's port-25 SMTP proxies: from $49/month for up to 300,000 SMTP connections | ≈ $49 flat/month (pennies per 1,000 at volume) |
| **Hunter.io** (finder + verifier) | Starter $49/month for 2,000 credits; a find is 1 credit and a verification is 0.5 | **≈ $37 (₹3,100)** for 1,000 finds plus 1,000 verifications |
| **NeverBounce** (verification only) | $8 per 1,000 pay-as-you-go, about $4 per 1,000 at 100k | $4–8, but you still need a finder |

*Pricing checked in December 2026 from vendor pages and recent third-party reviews; ₹ at about 85/$.*

My recommendation is to run the self-hosted funnel first and only pay a vendor for the domains it can't resolve (catch-alls). That keeps cost near zero for most founders and spends money where it actually changes the answer.

## Matching and personalisation

**Ranking.** Each founder gets a score from explainable signals, weighted by how much each makes a cold email warm:

| Signal | Points | Why |
| --- | --- | --- |
| Same school (with aliases: "IITB", "Indian Institute of Technology Bombay" and "IIT Bombay" are one school) | 35 | The strongest reason a stranger replies |
| Same past employer | 30 | Shared context and shared network |
| Fellow IITian (different IIT) | 10 | Weak but real affinity |
| Sector the user picked | 15 | The founder should care about the topic |
| Skill overlap with the company's stack, tags and the founder's expertise | 4 each, up to 16 | Shows you can contribute |
| Technical co-founder (for internship or job asks) | 6 | They run the team you would join |
| Stage the user wants | 6 | Tie-breaker |
| City the user wants | 5 | Tie-breaker |

The score is normalised to 0–100, and every point is shown in the profile ("+35 Both from IIT Bombay"). There's no black box, so the user can trust or override it. For my own profile, the top four are IIT Bombay alumni building AI companies (Sarvam AI, Composio ×2, Krutrim), which is exactly the list I would have written by hand.

**Keeping every email true.** The draft is **template-first**: each sentence is produced from one ranked reason or one field the user typed (opener = strongest common ground, then the company's one-liner, then the skill overlap, then the user's proudest build, then a single specific ask). A "facts used" panel lists every claim with its source link. The email stays under ~120 words, because founders read on phones.

**Keeping every email personal.** The opener changes with the strongest reason ("I'm a final-year student at IIT Bombay, where you studied too", "Fellow IITian here", "We both spent time at Google"). The middle names the specific thing the company builds. The ask is specific (a 15-minute call about an engineering internship, start immediately).

**Where the AI fits.** "Polish with local AI" runs **Qwen2.5-1.5B-Instruct** in the browser through WebLLM and WebGPU, so there is no key, no server and no per-email cost. The prompt only allows rephrasing, and a deterministic guard (`inventedTerms()`) compares the rewrite to the draft and **rejects it if it adds anything that wasn't there**: a capitalised name, a number (years, ₹/$ amounts, percentages), a link or domain, a claim verb ("raised", "led", "interned", "built") or a quantity word ("thousands", "two lakh"). A rejected rewrite gets one deterministic retry (temperature 0), told exactly what it added; if that also invents something, the template draft stays. Unit tests cover each kind of invention, and also run the guard over the 20 top real drafts to prove it never rejects an honest rewrite. (Writing that test caught a real bug: the guard used to treat the "15" in "15-minute call" and the "27" in "IIT Bombay '27" as invented, which would have rejected almost every polish.)

## Tools and AI used

- **Claude Code** was my main development tool, used agentically: it scaffolded the app, ran four parallel research agents (one per sector batch) that each returned structured, cited JSON, ran a dedicated agent to find published founder emails, and wrote the verification scripts. I reviewed the outputs, spot-checked the facts that drive the ranking (and caught a real error), and drove the UI in headless Chrome to check each screen.
- **Open-source model:** Qwen2.5-1.5B-Instruct (q4f16) via **WebLLM**, running on the user's device.
- **Open-source projects I learned from** (ideas re-implemented, no code copied): [open-resume](https://github.com/xitanggg/open-resume)'s PDF parser (group pdf.js text runs into lines by position, then detect section headings) for the CV reader; [Reacher](https://github.com/reacherhq/check-if-email-exists)'s reachability labels for email confidence; Vercel's [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) (run as an agent skill) for an accessibility and interaction review, which led to keyboard-reachable rows, focus handling in the profile panel, real links for navigation, and a text-contrast fix to WCAG AA; Linear and the Karya CRM I built earlier for keyboard triage and undo toasts.
- **Free tools and APIs:** pdf.js (in-browser CV parsing), Node's DNS resolver (MX), Gravatar's public avatar endpoint, Gmail compose links (sending without OAuth), Vercel's free tier (hosting), Google Fonts.
- **Not used, on purpose:** paid APIs, API keys, LinkedIn scraping, data brokers.

## Tech stack and architecture

**Stack:** Vite + React 19 + TypeScript + Tailwind CSS v4, pdf.js, WebLLM, Vitest, Node scripts for the data pipeline, static hosting on Vercel.

**How the parts fit:**

```
data/raw/*.json  (researched, cited)          browser (static site, no backend)
        │                                     ┌───────────────────────────────────────┐
scripts/verify-emails.mjs  (MX, pattern,      │ CV ─pdf.js→ extract.ts → Profile       │
        │                   Gravatar)         │ Profile × db.json ─rank.ts→ Matches    │
scripts/build-db.mjs (integrity + merge) ───► │ Match ─compose.ts→ Draft (+facts)      │
        │                                     │ Draft ─llm.ts (WebLLM, guarded)→ Draft │
src/data/db.json  ─── shipped with app ─────► │ Draft ─Gmail compose (test mode)       │
                                              │ Outreach state → localStorage          │
                                              └───────────────────────────────────────┘
```

**Why this shape.** The expensive and slow work (research, verification) happens **once, offline**, in reproducible scripts. The product is a **static site**, so it costs nothing to host, is instant to load and keeps the user's CV on their device. All logic is pure functions (`extract`, `rank`, `compose`, `inventedTerms`), so it is easy to test and easy to move to a server later.

## Costs

**Today: ₹0 per month.** Static hosting on Vercel's free tier, no backend, no database, no API keys. The AI runs on the user's GPU, and sending goes through the user's own Gmail.

**At scale (say 10,000 users and 500k founders):**

| Piece | Choice | Rough cost |
| --- | --- | --- |
| Frontend | Static or CDN (Vercel or Cloudflare Pages) | $0–20/month |
| Accounts, saved pipelines, analytics | Supabase (Postgres + auth) | Free tier, then ~$25/month (Pro) |
| Sending at scale | Gmail and Outlook OAuth from the user's own inbox (good deliverability, no sending infrastructure) | $0 per email; the real cost is Google's app verification and security review |
| Email finding and verification | Self-hosted funnel + Reacher on a port-25 VPS, vendor only for catch-alls | ≈ $1–6 per 1,000 founders, plus vendor spend on the remainder |
| Writing | On-device by default; optional hosted open model (Llama or Qwen 8B class) for low-end devices | a fraction of a rupee per email |
| Database freshness | Monthly re-crawl of company pages and press, diffed and re-verified | a few dollars of compute per month |

## Limitations and trade-offs

- **Founder emails are the honest weak point.** Only 14 of 108 founders (13%) have any published address, 12 of them usable, and several are years old. Most addresses are therefore *Pattern* or *Guess* until the SMTP step runs, and the UI says so on every row instead of pretending.
- **SMTP verification is designed, not run.** My network blocks port 25. The code path is a self-hosted Reacher, not something I wrote and couldn't test.
- **108 founders, not 20,000.** I chose a smaller, fully cited dataset over a big scraped one, as the brief suggests. Stack data is thin (few companies publish it), so skill matching leans on tags and founder expertise.
- **Rule-based CV extraction.** It is fast, free and explainable. It now reads schools only from the Education section and employers only from Experience, so a project "for IIT Delhi students" is not taken as your school. Two-column and heavily designed CVs can still confuse the section detection; then it falls back to reading the whole text, and every fact stays editable. An on-device model could do extraction too, but a 1 GB download before the first screen is the wrong trade.
- **The local AI needs WebGPU** (recent Chrome or Edge) and a one-time ~1 GB download. The template draft works everywhere without it.
- **No real sending or reply tracking.** Gmail compose links keep it keyless and safe. Real sending and reply detection need Gmail OAuth and app verification, so I cut them deliberately for the assignment.
- **Scheduling runs in the open tab.** The send window, daily cap, spacing, pause and per-email times are real and tested, but with no server nothing can send while the tab is closed. When a slot arrives, the email moves to *Due now* and goes out with one click. Slots missed while paused are moved to fresh slots on resume, so resuming never releases a burst. A live version hands the same queue to a server worker (a cron job sending through the Gmail API).
- **State is per browser** (localStorage). There are no accounts yet, by design.

## Beyond the product (brownie points)

**Product: beyond Mapped**

1. **"Why now" hooks.** The strongest line in a cold email is about something that happened this week: a funding round, a launch, a job post, a podcast. A daily job that watches company blogs, careers pages and press, and attaches a dated, sourced hook to each founder, turns "I follow your work" into "Congrats on Tuesday's Series B; your new voice-agents team is the part I'd want to build".
2. **Proof-of-work attachments.** Students win on what they've built, not their CV. Let the user attach a 60-second Loom or a tiny teardown of the startup's product ("3 bugs I found in your onboarding"). That turns a request into a contribution.
3. **Warm paths, not just cold ones.** If a classmate interned at the company, or a senior from the same hostel works there, an intro beats any cold email. Opt-in alumni graphs (starting with one campus) are a distribution moat Mapped doesn't have.
4. **Reply-rate learning.** Track which openers and asks get replies, by sector and stage, and feed that back into ranking and templates. The flywheel is "who replies to whom".
5. **Two-sided.** Founders get a weekly digest of high-match students who already did the work. That is Proofr's hiring business: the outreach tool becomes the top of the hiring funnel.

**Engineering: how I'd scale it**

- Postgres (Supabase) as the source of truth, with `startups`, `people`, `facts(source_url, observed_at)` and `contacts(address, confidence, evidence, checked_at)`. **Every fact keeps its source and date**, so emails can cite only fresh facts.
- Ingestion as small idempotent jobs (crawl, extract, verify, diff) on a queue, each re-runnable and rate-limited per domain.
- Ranking moves from hand weights to a learned model only when there are enough replies to learn from. Until then, explainable weights are the right call.
- Sending through the user's own Gmail or Outlook via OAuth (Google Identity Services' token model works from a static site), with daily caps, warm-up and unsubscribe-safe defaults. Reply and bounce detection use the Gmail API's thread watch; a bounce adds the address to a suppression list and promotes the next alternate format.
- Email verification as a small service: self-hosted Reacher on a VPS with port 25 open, writing the same safe / risky / unknown / invalid labels the UI already shows, and a vendor only for catch-all domains.
- Data refresh as a scheduled GitHub Action: re-crawl company pages and press, diff, re-verify, and stamp every fact with a "last verified" date. Accounts and saved pipelines on Supabase, borrowing the deal-board, notes and task patterns of the MIT-licensed [Atomic CRM](https://github.com/marmelab/atomic-crm).
- Privacy: the CV never leaves the device unless the user creates an account, and contact data is limited to business addresses with an opt-out page for founders.

**Direction: if I were the product owner.** I would not compete on "AI writes emails"; that is a commodity. I would compete on **the quality and freshness of the graph** (who is reachable, who is hiring, who shares what with you) and on **reply rate** as the north-star metric. Start narrow: one campus (IIT Bombay), one segment (Seed to Series B Indian startups hiring engineers), measured weekly by replies per 100 sends. Grow campus by campus through ambassadors. That is distribution-first, which is how Proofr already thinks.
