// Gemini provider adapter. All Gemini-specific request and SSE parsing code lives here.
// Interface: stream({systemInstruction, messages, onDelta, signal}) -> { text, finishReason, blocked }.

export const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export class ProviderError extends Error {
  constructor(code, status, retryAfter = "") {
    super(code);
    this.name = "ProviderError";
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export function getModel() {
  return String(process.env.GEMINI_MODEL || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
}

export function isMockMode() {
  return process.env.MOCK_AI === "1" || process.env.MOCK_AI === "true";
}

export function buildGeminiRequest({ systemInstruction, messages }) {
  return {
    systemInstruction: { parts: [{ text: String(systemInstruction || "") }] },
    contents: (messages || []).map((m) => ({
      role: m.role === "model" ? "model" : "user",
      parts: [{ text: String(m.text || "") }],
    })),
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_LOW_AND_ABOVE" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_LOW_AND_ABOVE" },
      { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_LOW_AND_ABOVE" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_LOW_AND_ABOVE" },
    ],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 800,
      thinkingConfig: { thinkingLevel: "minimal", includeThoughts: false },
    },
  };
}

function textFromEvent(obj) {
  if (!obj || typeof obj !== "object") return { text: "", blocked: false, finishReason: "" };
  const feedback = obj.promptFeedback || {};
  if (feedback.blockReason) return { text: "", blocked: true, finishReason: String(feedback.blockReason) };
  const cand = Array.isArray(obj.candidates) ? obj.candidates[0] : null;
  if (!cand) return { text: "", blocked: false, finishReason: "" };
  const finishReason = String(cand.finishReason || "");
  let text = "";
  const parts = cand.content && Array.isArray(cand.content.parts) ? cand.content.parts : [];
  for (const p of parts) {
    if (p && typeof p.text === "string" && !p.thought) text += p.text;
  }
  return { text, blocked: false, finishReason };
}

/**
 * Stream a Gemini response. Calls onDelta(text) for each text piece.
 * Returns { text, finishReason, blocked }.
 */
export async function stream({ systemInstruction, messages, onDelta, signal, fetchImpl = fetch }) {
  const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) throw new ProviderError("missing_key", 0);
  const model = getModel();
  const url = `${API_BASE}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), 45000);

  let res;
  try {
    res = await fetchImpl(url, {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(buildGeminiRequest({ systemInstruction, messages })),
    });
  } catch (e) {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onAbort);
    throw new ProviderError(e && e.name === "AbortError" ? "timeout" : "network", 0);
  }

  if (!res.ok) {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onAbort);
    const retryAfter = res.headers && res.headers.get ? res.headers.get("retry-after") || "" : "";
    throw new ProviderError(res.status === 429 ? "rate_limited" : res.status >= 500 ? "upstream" : "bad_request", res.status, retryAfter);
  }

  let fullText = "";
  let finishReason = "";
  let blocked = false;

  const handleEvent = (obj) => {
    const ev = textFromEvent(obj);
    if (ev.blocked) {
      blocked = true;
      finishReason = ev.finishReason || "SAFETY";
    }
    if (ev.finishReason) finishReason = ev.finishReason;
    if (ev.text) {
      fullText += ev.text;
      if (onDelta) onDelta(ev.text);
    }
  };

  try {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let dataLines = [];
    const flushEvent = () => {
      if (!dataLines.length) return;
      const payload = dataLines.join("\n").trim();
      dataLines = [];
      if (!payload || payload === "[DONE]") return;
      try {
        handleEvent(JSON.parse(payload));
      } catch {
        // Ignore malformed keep-alive chunks; do not leak content to logs.
      }
    };
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, idx).replace(/\r$/, "");
        buffer = buffer.slice(idx + 1);
        if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trimStart());
        } else if (line === "") {
          flushEvent();
        }
      }
    }
    buffer += decoder.decode();
    if (buffer.startsWith("data:")) dataLines.push(buffer.slice(5).trimStart());
    flushEvent();
  } catch (e) {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onAbort);
    if (blocked) return { text: fullText, finishReason, blocked: true };
    if (e && e.name === "AbortError") throw new ProviderError("timeout", 0);
    throw new ProviderError("upstream", 0);
  }
  clearTimeout(timer);
  if (signal) signal.removeEventListener("abort", onAbort);

  if (/^(SAFETY|BLOCKLIST|PROHIBITED_CONTENT|SPII)$/.test(finishReason)) blocked = true;
  return { text: fullText, finishReason, blocked };
}

/** Non-streaming call used by the JSON fallback. */
export async function generate({ systemInstruction, messages, fetchImpl = fetch }) {
  const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) throw new ProviderError("missing_key", 0);
  const model = getModel();
  const url = `${API_BASE}/${encodeURIComponent(model)}:generateContent`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  let res;
  try {
    res = await fetchImpl(url, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(buildGeminiRequest({ systemInstruction, messages })),
    });
  } catch {
    clearTimeout(timer);
    throw new ProviderError("network", 0);
  }
  clearTimeout(timer);
  if (!res.ok) {
    const retryAfter = res.headers && res.headers.get ? res.headers.get("retry-after") || "" : "";
    throw new ProviderError(res.status === 429 ? "rate_limited" : res.status >= 500 ? "upstream" : "bad_request", res.status, retryAfter);
  }
  let obj;
  try {
    obj = await res.json();
  } catch {
    throw new ProviderError("upstream", 0);
  }
  const ev = textFromEvent(obj);
  const blocked = ev.blocked || /^(SAFETY|BLOCKLIST|PROHIBITED_CONTENT|SPII)$/.test(ev.finishReason || "");
  return { text: ev.text, finishReason: ev.finishReason, blocked };
}
