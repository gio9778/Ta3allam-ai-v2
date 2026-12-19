# PROGRESS — Ta3allam AI

Last updated: 2026-12-19. Repo: https://github.com/gio9778/Ta3allam-ai-v2 (this local folder is the source).

## Phases

- [x] **Phase 1 — Setup:** git repo on `main`, `.gitignore`, study of official site structure, `knowledge.md`.
- [x] **Phase 2 — Design system:** official `css/style.css`, fonts, logo; header/footer/mobile tab bar, hash router, theme toggle.
- [x] **Phase 3 — Lesson sync + retrieval:** **203/203 lessons, 1388 chunks.** 192 lessons extracted from PDFs with `pdftotext`; the 11 scanned-PDF lessons (arabic-37/38/39/40/42, french-49/50, islamic-29/32, math-21, social-32) added from local OCR text with `npm run sync:ocr` (`scripts/add-ocr-lessons.js`). OCR text may contain errors — see `knowledge/meta.json` (`ocrLessons`).
- [x] **Phase 4 — API:** `api/chat.js`, `lib/provider-gemini.js`, `lib/system-prompt.js`, `lib/rate-limit.js`, validation, origin check, safety, mock mode, kill switch.
- [x] **Phase 5 — Front-end:** chat UI, lesson context bar, lessons page, history, about page, safe renderer, report copy, speech.
- [x] **Phase 6 — Local QA:** mock + **real Gemini verified** (handler test, HTTP dev server, and browser chat all streamed correct Arabic answers with lesson sources, no console errors). Default model `gemini-3.5-flash-lite` (fast); `gemini-3.5-flash` works but slower; `gemini-2.5-flash` is retired for new keys (404).
- [x] **Phase 7 — Vercel ready:** `vercel.json` (`maxDuration` 60, security headers, CSP), `.env.example`, deploy steps in `README.md`. Repo remote set to `Ta3allam-ai-v2`. **Not yet deployed** — owner must push to GitHub and import in Vercel with `GEMINI_API_KEY` + `ALLOWED_ORIGINS=https://ta3allam-ai-v2.vercel.app`.
- [~] **Phase 8 — Official site button:** prepared earlier in `.work/ta3allam-site` (banner, nav/footer links, lesson button, low-score links, `data/config.js`, `css/ai-link.css`). **NOT applied to the official Ta3allam folder yet** — the owner asked to finish and verify the AI site first, then add the button when told. Note: the worktree copy is older than the real official folder (no Exams/welcome splash), so apply the AI changes surgically, never by copying whole files.

## Verified (2026-12-19)

- `npm run check` — 21/21 JS files OK, secret scan OK (no API key in repo files; `Api.txt` + `.env.local` are gitignored).
- `npm test` — 30 passed, 0 failed.
- Real Gemini through `api/chat.js` handler: HTTP 200, streamed Arabic answer + sources in ~3s.
- HTTP dev server (`npm run dev`, `http://127.0.0.1:3000/`): chat OK.
- Browser chat: question → streamed answer with lesson sources, no console errors. (Screenshot needs a visible app window.)
- Official Ta3allam folder unchanged in this session (prep edits reverted).

## Next steps (owner)

1. Push this folder to `gio9778/Ta3allam-ai-v2` (`main`). Git was not available on this PC during finishing; if needed install Git, then: `git add -A && git commit -m "Ta3allam AI complete" && git push`.
2. Vercel → Add New Project → import `Ta3allam-ai-v2`, Framework Preset **Other**, add env vars from `.env.example` (`GEMINI_API_KEY` required, `ALLOWED_ORIGINS=https://ta3allam-ai-v2.vercel.app`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `AI_ENABLED=true`), Deploy.
3. Live link should be: https://ta3allam-ai-v2.vercel.app/
4. Tell me when to add the "Try Our New AI" button to the official Ta3allam home page.
