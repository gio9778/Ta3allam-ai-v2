# Ta3allam AI — project knowledge

This file keeps the facts a future session needs to resume work quickly.

## What this repo is

Ta3allam AI (تعلّم AI) is an Arabic RTL static site plus one Vercel serverless function.
It helps primary school students (mainly grade 6, age 10–12) understand the lessons of the
official Ta3allam site. The mascot is تعلّومة. Tagline: «مساعدك الذكي في المدرسة 🤖💙».

- Repo: https://github.com/gio9778/Ta3allam-ai-v2 (branch `main`)
- Official site repo: https://github.com/gio9778/Ta3allam
- Official site URL (configured): https://ta3allam-five.vercel.app/#/
- Expected Vercel URL: https://ta3allam-ai-v2.vercel.app/ (not deployed by this work)
- No framework, no npm dependencies, no build step.

## Stack and structure

| Path | Role |
| --- | --- |
| `index.html` | App shell: header, footer, mobile tab bar, script order. No inline scripts (strict CSP). |
| `css/style.css` | Copied from the official repo (`css/style.css`). Design tokens, components, dark theme. Do not redesign. |
| `css/ai.css` | AI-only additions (chat, context bar, lessons page, about, mobile tab bar). |
| `js/theme.js` | Light/dark toggle, saved in localStorage. Loaded in `<head>` to avoid flash. |
| `js/util.js` | Helpers: DOM, escaping, Arabic normalization, digits, storage try/catch. |
| `js/markdown.js` | Safe renderer: escape first, then Markdown-lite, stacked `{{a/b}}` fractions, math in `<bdi dir="ltr">`. |
| `js/history.js` | Local chat history in localStorage (max 20 chats), delete one/all. |
| `js/api.js` | Calls `/api/chat` (SSE stream, JSON fallback, abort). |
| `js/chat.js` | Chat controller: messages, streaming, actions, context bar, suggestions, subject chips, report copy, speech. |
| `js/lessons-view.js` | `#/lessons` browser, search, subject/lesson pick, CTA to chat. |
| `js/app.js` | Hash router (`#/chat`, `#/lessons`, `#/about`), deep links `?lesson=` / `?subject=`, theme/nav wiring. |
| `api/chat.js` | Vercel function: validation, origin, rate limit, kill switch, SSE, mock, JSON fallback. |
| `lib/provider-gemini.js` | All Gemini-specific code: request shape, safety settings, SSE parsing, timeouts. |
| `lib/retrieve.js` | Dependency-free Arabic retrieval: normalization, light stemming, chunking, BM25, lesson/subject boost. |
| `lib/system-prompt.js` | English system prompt + fixed `MODE_INSTRUCTIONS` + delimited lesson context. |
| `lib/rate-limit.js` | Upstash REST pipeline if configured, otherwise in-memory best-effort limits. |
| `server-data/lessons.js` | GENERATED lesson corpus imported by the function. Never hand-edit. |
| `knowledge/lessons-index.js` | GENERATED public index (`window.TA3ALLAM_AI_INDEX`). Never hand-edit. |
| `knowledge/meta.json` | GENERATED count/date/subject counts. Never hand-edit. |
| `scripts/sync-lessons.js` | Syncs official lessons/PDFs into the generated files. |
| `tools/dev-server.js` | Local static server + `/api/chat`; loads `.env.local`; auto `MOCK_AI=1` if no key. |
| `tools/test.js` | Node tests (no deps), Gemini mocked with `globalThis.fetch`. |
| `tools/check.js` | `node --check` on all JS + secret scan. |
| `tools/secret-scan.js` | Fails on key/token/private-key patterns and staged `.env*`. |
| `vercel.json` | `maxDuration: 60`, security headers, strict CSP, no-store for `/api/*`. |
| `assets/` | Official fonts and logo + AI logo (`logo-ai*.png`) made from the user-supplied image. |
| `manifest.webmanifest` | Arabic PWA manifest (no service worker). |

## Official repo facts (read before changing Part B)

The official repo differs from the original brief:

- No root `knowledge.md`, no `data/subjects.js`, no `data/manifest.js`, no `data/lessons/` folder.
- `data/lessons.js` defines `window.TA3ALLAM_DATA = { subjects, lessons, ... }`.
  It currently has 6 subjects and 203 grade-6 lessons. Other grades are in `data/other-grades.js`.
- Subjects: `arabic` اللغة العربية, `french` الفرنسية, `islamic` التربية الإسلامية,
  `math` الرياضيات, `science` النشاط العلمي, `social` الاجتماعيات.
- Lesson text exists only in `pdf/<id>.pdf`. The sync script extracts it with
  `pdftotext -enc UTF-8` (Poppler) and cleans font/ligature artifacts. Never hand-write lesson text.
- Official CSS: `css/style.css`; fonts and logos in `assets/`; JS: `js/app.js`, `js/games.js`,
  `js/quiz.js`, `js/theme.js` etc.
- Official checks: `python tools/check_clean.py` plus `node --check` on JS. `tools/validate.js`
  and `tools/check-clean.js` from the brief do not exist.
- The official repo is about 115 MB; clone it sparse for local work:
  `git clone --depth 1 --filter=blob:none --sparse --branch main https://github.com/gio9778/Ta3allam.git .work/ta3allam-site`
  then `git sparse-checkout set assets css data js tools`.

## Design tokens copied from the official site

- Colors (light): `--blue #2563eb`, `--blue-dark #1e40af`, `--blue-soft #e8f0ff`,
  `--ink #0f172a`, `--muted #64748b`, `--line #e2e8f0`, `--bg #f4f7ff`, `--card #ffffff`,
  `--card-2 #f8fafc`, `--radius 18px`.
- Dark theme: `html[data-theme="dark"]`, `--bg #0b1220`, `--card #111a2e`, `--ink #e2e8f0`.
- Fonts: Cairo + Tajawal (Google Fonts in AI site, local/copied fonts in official). Arabic RTL,
  Western digits, no letter-spacing on Arabic.
- Components: `.site-header`, `.brand`, `.header-tools`, `.theme-toggle`, `.nav-toggle`,
  `.main-nav`, `.site-footer`, `.footer-links`, `.to-top`, `.btn` (`btn-primary`, `btn-outline`,
  `btn-ghost`, `btn-green`, `btn-sm`, `btn-lg`), `.chip`, `.card`, `.progress-track`.
- AI site adds `.ai-tabbar` (mobile bottom bar, same idea as the official mobile nav).

## Environment variables

| Name | Required | Default | Notes |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | yes (real mode) | — | Server only. Local: `.env.local` (gitignored). Vercel: Project Settings → Environment Variables. |
| `GEMINI_MODEL` | no | `gemini-3.5-flash-lite` | Fast default, verified working. Stronger/slower: `gemini-3.5-flash`. Model names change; keep it in env. |
| `AI_ENABLED` | no | `true` | Kill switch. `false` → friendly maintenance message. |
| `ALLOWED_ORIGINS` | recommended | — | Comma list of allowed browser origins. Vercel deployment URLs and localhost are also allowed. No wildcard. |
| `SITE_URL` | no | `https://ta3allam-five.vercel.app/#/` | Official site used for source links. |
| `RATE_PER_MINUTE` | no | `8` | Per IP. |
| `RATE_PER_DAY` | no | `80` | Per IP. |
| `DAILY_MAX_REQUESTS` | no | `2000` | Global daily cap. |
| `UPSTASH_REDIS_REST_URL` | no | — | Shared rate limits across serverless instances. |
| `UPSTASH_REDIS_REST_TOKEN` | no | — | With the URL above. |
| `MOCK_AI` | no | `0` | Local tests only. `1` returns canned streamed Arabic answers. |

In-memory limits are best-effort on serverless (each instance has its own memory).
Use Upstash for shared limits when needed.

## How the sync works

```bash
npm run sync
```

Source order in `scripts/sync-lessons.js`:

1. local path argument (`node scripts/sync-lessons.js some/path`)
2. `.work/ta3allam-site` (runs `git pull --ff-only` first, falls back to current checkout)
3. shallow sparse clone into `.work/ta3allam-site`
4. raw files from `raw.githubusercontent.com/gio9778/Ta3allam/main`

The script loads `data/lessons.js` in a Node `vm` sandbox with a fake `window`, reads each
PDF (cached in `.work/pdfs/`), extracts text with `pdftotext -enc UTF-8`, cleans it, and writes:

- `server-data/lessons.js` (`export default [...]`)
- `knowledge/lessons-index.js` (public small index)
- `knowledge/meta.json` (count, failed, per-subject counts, date)

Lesson object: `id`, `subject`, `subjectName`, `title`, `unit`, `summary`, `keyPoints`, `text`,
`url` (`SITE_URL + "#/lesson/" + id`), `pages`. `{{3/4}}` fraction markup is kept.

If `pdftotext` is missing, install Poppler (Windows: `winget install oschwartz10612.Poppler`;
Ubuntu: `sudo apt-get install poppler-utils`). `pdftotext -v` exits 99 on this Windows build;
`hasPdftotext()` handles that.

Generated files are committed so Vercel needs no network at build time. Never hand-edit them.
A GitHub Action (`.github/workflows/sync-lessons.yml`) runs weekly and manually, runs the sync
and checks, and commits only if generated files changed. It was written carefully but could not
be run locally.

## Retrieval and answer flow

1. Browser POSTs `{messages:[{role,text}], lessonId?, subjectId?, mode?}` to `/api/chat`.
2. `api/chat.js` validates (≤20 KB, last message ≤800 chars, ≤8 messages, roles only, strings only),
   checks origin, kill switch, rate limits, and key presence.
3. `lib/retrieve.js` builds the query from the last + previous user message, always includes the
   selected lesson (if any), boosts the selected subject, returns top chunks (≤6000 chars) and
   source lessons.
4. `lib/system-prompt.js` puts the lesson context in a delimited DATA block.
5. `lib/provider-gemini.js` calls `streamGenerateContent?alt=sse` (or `generateContent` for JSON
   fallback) with `x-goog-api-key`, safety settings `BLOCK_LOW_AND_ABOVE` on the four harm
   categories, `temperature: 0.4`, `maxOutputTokens: 800`, `thinkingLevel: "minimal"`.
6. The function forwards `sources`, `delta`, `done`, `error` events as SSE. The browser falls back
   to JSON when streaming is not available.

The server logs only status codes, timing and mode. It never logs message text or the key.

## Local dev, checks and tests

```bash
npm run dev      # http://127.0.0.1:3000/ (MOCK_AI=1 if there is no key in .env.local)
npm run check    # node --check on all JS + secret scan
npm test         # Node tests, Gemini mocked
```

`.env.local` is gitignored. `Api.txt` and `Gemini_Generated_Image_*.png` are ignored too.
Never read the key into chat, code, logs or commits. Never print `.env.local`.

## API contract

- `POST /api/chat`, JSON or `Accept: text/event-stream`.
- Modes: `chat`, `explain`, `summarize`, `quiz`, `exercise` (server maps to fixed text).
- SSE events: `sources`, `delta`, `done`, `error` with codes `rate_limited | blocked | disabled |
  bad_request | upstream`.
- Friendly Arabic errors; `Retry-After` on rate limits.

## Part B: official site changes

Official repo `.work/ta3allam-site` has small AI additions:

- `data/config.js` — the ONE place for `AI_URL` and URL helpers (`aiLessonUrl`, `aiSubjectUrl`).
  Static nav/footer links use `data-ai-link` and are wired by this file.
- `index.html` — AI nav link, footer link, config script, `css/ai-link.css`.
- `css/ai-link.css` — home banner, AI button, result link, dark mode, mobile.
- `js/app.js` — home banner, lesson page button.
- `js/games.js` — result link when score < 60%.
- `js/quiz.js` — subject quiz result link when score < 60%.
- `assets/ta3allam-ai.png` — AI logo/mascot used in the banner.
- `README.md` — short note about the AI link and where to change the address.

Lesson links use `?lesson=<lessonId>`. Game and quiz results have no lesson id, so they use
`?subject=<subjectId>` (subject quiz uses its own subject; games map math/arabic/scramble→arabic,
morocco/countries→social, animals→science; others open the AI home).

## Deploy notes and compliance

- Not deployed to Vercel by this work; no secrets were created or set.
- Vercel: import `gio9778/Ta3allam-ai-v2`, Framework Preset `Other`, add env vars, Deploy.
  Set `ALLOWED_ORIGINS` to the real Vercel URL. Set `GEMINI_API_KEY` only in Vercel (and local
  `.env.local` for tests).
- After deploy, if the real URL differs from `https://ta3allam-ai-v2.vercel.app/`, update `AI_URL`
  in `.work/ta3allam-site/data/config.js` (one line), commit and push.
- **Compliance:** Google Gemini API terms have age/use rules (18+ users; no API Clients directed
  at or likely accessed by under-18s). On the free quota Google may use content to improve its
  products. The adult owner must read the current terms and decide; consider paid billing
  and/or another provider. `lib/provider-gemini.js` isolates the provider for easy switching.
- Quotas/spending: Google AI Studio / Google Cloud billing quotas and Vercel spend management.
- Kill switch: set `AI_ENABLED=false` in Vercel and redeploy.

## Assumptions and known notes

- Git author identity was missing; local repos use `Ta3allam <ta3allam@users.noreply.github.com>`
  derived from the official repo author. Change it if you want a different author.
- Gemini default `gemini-3.5-flash-lite` (fast, verified with a real call); override with `GEMINI_MODEL` (`gemini-3.5-flash` is stronger but slower). `gemini-2.5-flash` returns 404 for new API keys.
- The official live URL returned "Site not found" from GitHub Pages during QA (API said no Pages
  site). The URL is still used as configured; enable Pages or update `SITE_URL`/links if needed.
- Real Gemini call VERIFIED end-to-end (handler test + HTTP dev server + browser chat all returned streamed Arabic answers with sources). Occasional slow Gemini responses can still hit the 45s provider timeout; the UI shows a friendly error then.
- Lesson sync: 203/203 lessons (1388 chunks). 11 scanned-PDF lessons come from local Windows OCR text in `.work/ocr-text/` (may contain errors) via `npm run sync:ocr`; the weekly GitHub Action runs `npm run sync` only and has no OCR files, so it would drop those 11 back to 192 — do not auto-commit its result without re-running the OCR step locally.
- `Api.txt` and the source logo image are local only and ignored by git.
