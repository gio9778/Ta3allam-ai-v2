// Ta3allam AI — /api/chat serverless function (Vercel Node.js, Web Standard fetch handler).
// No npm dependencies. Gemini-specific code lives in lib/provider-gemini.js.

import lessons from "../server-data/lessons.js";
import { retrieve } from "../lib/retrieve.js";
import { buildSystemInstruction } from "../lib/system-prompt.js";
import { stream as geminiStream, generate as geminiGenerate, ProviderError, isMockMode, getModel } from "../lib/provider-gemini.js";
import { checkRateLimit } from "../lib/rate-limit.js";

export const config = { maxDuration: 60 };

const MAX_BODY_BYTES = 20 * 1024;
const MAX_MESSAGE_CHARS = 800;
const MAX_HISTORY = 8;
const MODES = new Set(["chat", "explain", "summarize", "quiz", "exercise"]);

export const MESSAGES = Object.freeze({
  badRequest: "لم أفهم طلبك جيداً. أعد كتابته من فضلك.",
  tooLong: "رسالتك طويلة جداً. اكتبها في أقل من 800 حرف.",
  tooMany: "المحادثة طويلة. ابدأ محادثة جديدة من فضلك.",
  rateLimited: "تعلّومة تعبت قليلاً 😴 جرّب بعد دقيقة.",
  disabled: "المساعد في صيانة قصيرة الآن 🔧 جرّب بعد قليل.",
  notReady: "المساعد غير جاهز الآن. أخبر شخصاً بالغاً أن الإعداد يحتاج إلى مراجعة.",
  blocked: "لم أستطع الإجابة عن هذا السؤال. جرّب صياغته بطريقة أخرى، أو اسأل معلمك.",
  upstream: "حدثت مشكلة صغيرة في الاتصال. جرّب مرة أخرى بعد قليل.",
  forbidden: "هذا الطلب غير مسموح به من هذا الموقع.",
  notAllowed: "استعمل زر الإرسال من صفحة تعلّم AI من فضلك.",
});

function stripControls(s) {
  return String(s == null ? "" : s)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n?/g, "\n")
    .trim();
}

function getOriginList(env = process.env) {
  const list = [];
  for (const part of String(env.ALLOWED_ORIGINS || "").split(",")) {
    const o = part.trim().replace(/\/+$/, "");
    if (o) list.push(o);
  }
  const vercel = String(env.VERCEL_URL || "").trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (vercel) list.push(`https://${vercel}`);
  const production = String(env.VERCEL_PROJECT_PRODUCTION_URL || "").trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (production) list.push(`https://${production}`);
  return list;
}

export function isOriginAllowed(origin, requestUrl, env = process.env) {
  if (!origin) return true; // curl / server-side tests; browsers send Origin on cross-origin POST.
  let o;
  try {
    o = new URL(origin).origin;
  } catch {
    return false;
  }
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) return true;
  try {
    if (requestUrl && new URL(requestUrl).origin === o) return true;
  } catch {
    // ignore bad request URL
  }
  return getOriginList(env).includes(o);
}

function corsHeaders(origin) {
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

function baseHeaders(origin, extra = {}) {
  return {
    "Cache-Control": "no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    ...corsHeaders(origin),
    ...extra,
  };
}

function jsonResponse(data, status, origin, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: baseHeaders(origin, { "Content-Type": "application/json; charset=utf-8", ...extra }),
  });
}

function errorJson(code, message, status, origin, extra = {}) {
  return jsonResponse({ error: { code, message } }, status, origin, extra);
}

function clientIp(request) {
  const xff = request.headers.get("x-forwarded-for") || "";
  const first = xff.split(",")[0].trim();
  if (first) return first;
  return request.headers.get("x-real-ip") || request.headers.get("cf-connecting-ip") || "unknown";
}

export function validateBody(raw, lessonsList = lessons) {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, message: MESSAGES.badRequest };
  const msgs = raw.messages;
  if (!Array.isArray(msgs) || msgs.length === 0) return { ok: false, message: MESSAGES.badRequest };
  if (msgs.length > MAX_HISTORY) return { ok: false, message: MESSAGES.tooMany };
  const clean = [];
  for (const m of msgs) {
    if (!m || typeof m !== "object" || Array.isArray(m)) return { ok: false, message: MESSAGES.badRequest };
    if (m.role !== "user" && m.role !== "model") return { ok: false, message: MESSAGES.badRequest };
    if (typeof m.text !== "string") return { ok: false, message: MESSAGES.badRequest };
    const text = stripControls(m.text);
    if (!text) return { ok: false, message: MESSAGES.badRequest };
    if (text.length > MAX_MESSAGE_CHARS) return { ok: false, message: MESSAGES.tooLong };
    clean.push({ role: m.role, text });
  }
  if (clean[clean.length - 1].role !== "user") return { ok: false, message: MESSAGES.badRequest };
  const mode = typeof raw.mode === "string" && MODES.has(raw.mode) ? raw.mode : "chat";
  const pickId = (v) => (typeof v === "string" && /^[a-z0-9-]{1,80}$/i.test(v) ? v : "");
  let lessonId = pickId(raw.lessonId);
  let subjectId = pickId(raw.subjectId);
  if (lessonId && !lessonsList.some((l) => l.id === lessonId)) lessonId = "";
  if (subjectId && !lessonsList.some((l) => l.subject === subjectId)) subjectId = "";
  return { ok: true, messages: clean, mode, lessonId, subjectId };
}

export function isAiEnabled(env = process.env) {
  const v = String(env.AI_ENABLED == null ? "true" : env.AI_ENABLED).trim().toLowerCase();
  return !["false", "0", "no", "off", "disabled"].includes(v);
}

function mockAnswer({ mode, lessonId, messages }) {
  const lesson = lessonId ? lessons.find((l) => l.id === lessonId) : null;
  const name = lesson ? `درس «${lesson.title}»` : "دروس موقع تعلّم";
  const last = messages[messages.length - 1].text.slice(0, 80);
  const modeLine = {
    chat: "أنا هنا لمساعدتك في دروسك 😊",
    explain: "سأشرح لك الدرس خطوة بخطوة ✨",
    summarize: "سألخص لك الدرس في نقاط قصيرة 📝",
    quiz: "سأبدأ بسؤال واحد فقط من الدرس 🎯",
    exercise: "سأعطيك تمريناً قصيراً لتجربه بنفسك ✍️",
  }[mode] || "أنا هنا لمساعدتك 😊";
  return `${modeLine}\n\nحسب ${name}: هذا رد تجريبي (وضع الاختبار). سؤالك كان: «${last}».\n\nهل تريد أن نكمل؟ ${lesson ? "📘" : "💙"}`;
}

function friendlyForProvider(err) {
  if (!(err instanceof ProviderError)) return { code: "upstream", message: MESSAGES.upstream, status: 502 };
  switch (err.code) {
    case "missing_key":
      return { code: "disabled", message: MESSAGES.notReady, status: 503 };
    case "rate_limited":
      return { code: "rate_limited", message: MESSAGES.rateLimited, status: 429 };
    case "timeout":
    case "network":
    case "upstream":
      return { code: "upstream", message: MESSAGES.upstream, status: 502 };
    case "bad_request":
      return { code: "bad_request", message: MESSAGES.badRequest, status: 400 };
    default:
      return { code: "upstream", message: MESSAGES.upstream, status: 502 };
  }
}

function sseEncode(obj) {
  return `data: ${JSON.stringify(obj)}\n\n`;
}

function logRequest(status, startedAt, mode, extra = "") {
  if (process.env.NODE_ENV === "test" || process.env.TA3ALLAM_QUIET === "1") return;
  const ms = Date.now() - startedAt;
  console.log(`[chat] status=${status} ms=${ms} mode=${mode || "-"}${extra ? " " + extra : ""}`);
}

export async function POST(request) {
  const startedAt = Date.now();
  const origin = request.headers.get("origin") || "";
  const url = request.url || "";
  let mode = "-";

  if (!isOriginAllowed(origin, url)) {
    logRequest(403, startedAt, mode, "origin");
    return errorJson("bad_request", MESSAGES.forbidden, 403, "");
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) {
    logRequest(413, startedAt, mode, "body-size");
    return errorJson("bad_request", MESSAGES.tooLong, 413, origin);
  }

  let rawText = "";
  try {
    rawText = await request.text();
  } catch {
    return errorJson("bad_request", MESSAGES.badRequest, 400, origin);
  }
  if (new TextEncoder().encode(rawText).length > MAX_BODY_BYTES) {
    logRequest(413, startedAt, mode, "body-size");
    return errorJson("bad_request", MESSAGES.tooLong, 413, origin);
  }

  let body;
  try {
    body = JSON.parse(rawText);
  } catch {
    logRequest(400, startedAt, mode, "json");
    return errorJson("bad_request", MESSAGES.badRequest, 400, origin);
  }

  const v = validateBody(body);
  if (!v.ok) {
    logRequest(400, startedAt, mode, "validation");
    return errorJson("bad_request", v.message, 400, origin);
  }
  mode = v.mode;

  if (!isAiEnabled()) {
    logRequest(503, startedAt, mode, "disabled");
    return errorJson("disabled", MESSAGES.disabled, 503, origin);
  }

  const rate = await checkRateLimit({ ip: clientIp(request) });
  if (!rate.ok) {
    logRequest(429, startedAt, mode, "rate-limit");
    return errorJson("rate_limited", MESSAGES.rateLimited, 429, origin, { "Retry-After": String(rate.retryAfter || 60) });
  }

  const mock = isMockMode();
  if (!mock && !String(process.env.GEMINI_API_KEY || "").trim()) {
    logRequest(503, startedAt, mode, "missing-key");
    return errorJson("disabled", MESSAGES.notReady, 503, origin);
  }

  const last = v.messages[v.messages.length - 1].text;
  const prevUser = [...v.messages].reverse().slice(1).find((m) => m.role === "user");
  const query = [last, prevUser ? prevUser.text : ""].filter(Boolean).join(" ");
  const { context, sources } = retrieve(lessons, { query, lessonId: v.lessonId, subjectId: v.subjectId, maxChars: 6000 });
  const systemInstruction = buildSystemInstruction({ mode: v.mode, context });

  const wantsStream = String(request.headers.get("accept") || "").includes("text/event-stream");

  if (!wantsStream) {
    try {
      let result;
      if (mock) result = { text: mockAnswer({ mode: v.mode, lessonId: v.lessonId, messages: v.messages }), blocked: false };
      else result = await geminiGenerate({ systemInstruction, messages: v.messages });
      if (result.blocked) {
        logRequest(200, startedAt, mode, "blocked-json");
        return jsonResponse({ sources, error: { code: "blocked", message: MESSAGES.blocked } }, 200, origin);
      }
      logRequest(200, startedAt, mode, "json");
      return jsonResponse({ reply: result.text || "", sources }, 200, origin);
    } catch (e) {
      const f = friendlyForProvider(e);
      logRequest(f.status, startedAt, mode, "provider-json");
      return errorJson(f.code, f.message, f.status, origin);
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj) => controller.enqueue(encoder.encode(sseEncode(obj)));
      try {
        send({ type: "sources", items: sources });
        if (mock) {
          const answer = mockAnswer({ mode: v.mode, lessonId: v.lessonId, messages: v.messages });
          const pieces = answer.match(/[\s\S]{1,24}/g) || [answer];
          for (const piece of pieces) {
            send({ type: "delta", text: piece });
            await new Promise((r) => setTimeout(r, 4));
          }
          send({ type: "done" });
          logRequest(200, startedAt, mode, "mock");
          return;
        }
        const result = await geminiStream({
          systemInstruction,
          messages: v.messages,
          onDelta: (text) => send({ type: "delta", text }),
          signal: request.signal,
        });
        if (result.blocked) {
          send({ type: "error", code: "blocked", message: MESSAGES.blocked });
          logRequest(200, startedAt, mode, "blocked-sse");
          return;
        }
        if (!result.text) {
          send({ type: "error", code: "upstream", message: MESSAGES.upstream });
          logRequest(502, startedAt, mode, "empty");
          return;
        }
        send({ type: "done" });
        logRequest(200, startedAt, mode, "stream model=" + getModel());
      } catch (e) {
        const f = friendlyForProvider(e);
        logRequest(f.status, startedAt, mode, "provider-sse");
        try {
          send({ type: "error", code: f.code, message: f.message });
        } catch {
          // stream may already be closed
        }
      } finally {
        try {
          controller.close();
        } catch {
          // ignore
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: baseHeaders(origin, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    }),
  });
}

export async function OPTIONS(request) {
  const origin = request.headers.get("origin") || "";
  if (!isOriginAllowed(origin, request.url || "")) {
    return new Response(null, { status: 403 });
  }
  return new Response(null, { status: 204, headers: baseHeaders(origin) });
}

export async function GET() {
  return jsonResponse({ error: { code: "bad_request", message: MESSAGES.badRequest } }, 405, "", { Allow: "POST, OPTIONS" });
}

export default { fetch: async (request) => {
  if (request.method === "OPTIONS") return OPTIONS(request);
  if (request.method === "POST") return POST(request);
  return GET();
} };
