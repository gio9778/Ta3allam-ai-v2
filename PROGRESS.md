# PROGRESS — Ta3allam AI

Checklist of the 8 phases from the brief. Update this file after each phase.

## Phases

- [x] **Phase 1 — Setup:** git repo on `main`, `.gitignore`, sparse clone of the official site, study of its real structure, `knowledge.md`.
- [x] **Phase 2 — Design system:** copied official `css/style.css`, fonts, logo; header/footer/mobile tab bar, hash router, theme toggle.
- [~] **Phase 3 — Lesson sync + retrieval:** `scripts/sync-lessons.js` written and tested on 30 lessons; full 203-lesson sync pending PDF download; generated files committed; retrieval + tests ready.
- [x] **Phase 4 — API:** `api/chat.js`, `lib/provider-gemini.js`, `lib/system-prompt.js`, `lib/rate-limit.js`, validation, origin check, safety, mock mode, API tests.
- [x] **Phase 5 — Front-end:** chat UI, lesson context bar, lessons page, history, about page, safe renderer, report copy, speech.
- [x] **Phase 6 — Local QA:** dev server in mock mode; 360/1280 and light/dark checked; mobile history collapsed; context bar compact; no horizontal scroll; official site local QA (banner, nav, lesson button, low-score result link) in light/dark.
- [~] **Phase 7 — Part B official repo:** changes made (`data/config.js`, banner, nav/footer, lesson button, game/quiz result links, README note, `css/ai-link.css`, mascot asset); JS syntax checks pass; `tools/check_clean.py` pending full PDFs; commit/push pending.
- [~] **Phase 8 — Docs and final:** `knowledge.md`, `README.md`, `PROGRESS.md`, `knowledge.md`, `.github/workflows/sync-lessons.yml`, `.env.example` written; final sync/tests/secret scan/commits/push pending.

## Current state

- This repo: no commits yet. Remote `origin` = `https://github.com/gio9778/Ta3allam-ai.git`.
- Official repo worktree: `.work/ta3allam-site` (sparse: assets, css, data, js, tools; PDFs in `.work/pdfs/`).
- PDF cache: downloading remaining official PDFs, then `node scripts/sync-lessons.js` full sync.
- Dev servers: AI site on `http://127.0.0.1:3000/` (mock), official local copy on `http://127.0.0.1:3100/`.
- Not deployed to Vercel. No secrets created or set. No real API key in any repo.

## Assumptions (noted, not blocking)

1. **Official repo structure differs from the brief.** There is no `knowledge.md`, `data/subjects.js`,
   `data/manifest.js`, or `data/lessons/`. The catalog is `data/lessons.js` (`window.TA3ALLAM_DATA`, 203
   grade-6 lessons). Lesson text is only in `pdf/<id>.pdf`. The sync extracts it with `pdftotext`.
2. **Git identity:** global identity was missing. Local repos use `Ta3allam <ta3allam@users.noreply.github.com>`,
   taken from the official repo commit author. Tell the user; change if they want another author.
3. **Gemini model:** default `gemini-3.5-flash`, override with `GEMINI_MODEL`. Real Gemini call could not be
   verified from this network; all tests use mock.
4. **Game and quiz result links:** game results have no lesson id, so they link with `?subject=<subjectId>`
   instead of `?lesson=`. Lesson pages use `?lesson=<lessonId>`.
5. **Official checks:** `tools/validate.js` and `tools/check-clean.js` do not exist; the real check is
   `python tools/check_clean.py` (needs PDFs present) plus `node --check`.
6. **Official live URL:** `https://gio9778.github.io/Ta3allam/` returned "Site not found" during QA and the
   GitHub API reported no Pages site. The URL is still used as configured (as the brief says). Needs the
   owner's attention; do not silently change it.
7. **Vercel `maxDuration: 60`** is set in `vercel.json`; if the owner's plan rejects it, lower it.
8. **Source logo and key:** `Gemini_Generated_Image_*.png` was resized into `assets/logo-ai*.png`;
   `Api.txt` was copied to `.env.local` without printing. Both source files are gitignored.

## Next steps

1. Wait for all 203 PDFs in `.work/pdfs/`.
2. Run `node scripts/sync-lessons.js`, confirm counts per subject in `knowledge/meta.json`.
3. Run `npm run check` and `npm test`; fix any retrieval failures.
4. Copy PDFs into `.work/ta3allam-site/pdf/` temporarily, run `python tools/check_clean.py`, then remove
   them before commit (PDFs are not changed by Part B).
5. Commit this repo in clear phases, secret scan, push to `origin main` (if credentials fail, give the user
   `gh auth login` / token steps and do not loop).
6. Commit official repo changes as `Add Ta3allam AI links`, `git pull --rebase`, push.
7. Final report (simple English) with counts, tests, Vercel steps, env vars, compliance note.
