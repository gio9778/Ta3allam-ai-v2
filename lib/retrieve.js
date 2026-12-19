// Dependency-free Arabic retrieval for Ta3allam AI lessons.
// Normalizes Arabic, chunks lessons, and scores chunks with BM25 + title boost.

const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640/g;
const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g;
const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const NON_WORD = /[^\p{L}\p{N}]+/gu;

const STOPWORDS = new Set(
  "في من على الى إلى عن هذا هذه هذة ذلك تلك هو هي هم هن انا أنا انت أنت نحن ما ماذا كيف لماذا هل متى اين أين اي أي يا و او أو ثم لكن بل قد كان كانت يكون تكون لي لك له لها لنا مع عند كل بعض غير حتى إذا اذا لو لا نعم درس دروس شرح اشرح لي لخص لخصلي ملخص اختبرني اعطني أعطني تمرين تمرينا واجب ساعدني سؤال سؤالا".split(
    /\s+/,
  ),
);

export function normalizeArabic(input) {
  let s = String(input == null ? "" : input);
  s = s.replace(TASHKEEL, "").replace(TATWEEL, "");
  s = s.replace(ARABIC_DIGITS, (d) => {
    const c = d.codePointAt(0);
    if (c >= 0x0660 && c <= 0x0669) return String(c - 0x0660);
    return String(c - 0x06f0);
  });
  s = s
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ء/g, "");
  s = s.toLowerCase();
  s = s.replace(/[\u200c-\u200f\u202a-\u202e\u2066-\u2069]/g, " ");
  s = s.replace(/[^\p{L}\p{N}\s]+/gu, " ");
  return s.replace(/\s+/g, " ").trim();
}

export function stemWord(word) {
  let w = normalizeArabic(word);
  if (!w) return "";
  // Strip common prefixes only when the remaining word is long enough.
  const prefixes = ["وال", "بال", "كال", "فال", "لل", "ال", "و", "ف", "ب", "ل", "ك"];
  for (const p of prefixes) {
    if (w.startsWith(p) && w.length - p.length >= 3) {
      w = w.slice(p.length);
      break;
    }
  }
  return w;
}

export function tokenize(text, { removeStopwords = true } = {}) {
  const norm = normalizeArabic(text);
  if (!norm) return [];
  const out = [];
  for (const raw of norm.split(NON_WORD)) {
    if (!raw) continue;
    const w = stemWord(raw);
    if (w.length < 2) continue;
    if (removeStopwords && STOPWORDS.has(w)) continue;
    out.push(w);
  }
  return out;
}

function lineWeight(line) {
  const t = String(line || "").trim();
  if (!t) return 1;
  const isHeading = t.length <= 64 && !/[.؟!?)]$/.test(t);
  return isHeading ? 2 : 1;
}

export function chunkLesson(lesson) {
  const title = String(lesson.title || "").trim();
  const lines = String(lesson.text || "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const chunks = [];
  let buf = [];
  let len = 0;
  let heading = title;
  let weight = 1;

  const flush = () => {
    if (!buf.length) return;
    const body = buf.join("\n").trim();
    if (body) {
      chunks.push({ lessonId: lesson.id, title, heading, text: body, weight: Math.max(1, Math.min(3, weight)) });
    }
    buf = [];
    len = 0;
    weight = 1;
  };

  for (const line of lines) {
    const lw = lineWeight(line);
    const isShortHeading = lw === 2;
    if (isShortHeading && len > 350) {
      flush();
      heading = line;
    }
    const add = line.length + 1;
    if (len + add > 1150 && buf.length) {
      flush();
    }
    if (isShortHeading && buf.length === 0) heading = line;
    buf.push(line);
    len += add;
    weight = Math.max(weight, lw);
  }
  flush();

  if (!chunks.length) {
    chunks.push({ lessonId: lesson.id, title, heading: title, text: title, weight: 2 });
  }
  return chunks;
}

function buildIndex(lessons) {
  const chunks = [];
  for (const lesson of lessons) {
    const cs = chunkLesson(lesson);
    for (const c of cs) {
      const bodyTokens = tokenize(c.text);
      const titleTokens = tokenize(lesson.title + " " + (lesson.subjectName || ""));
      const headingTokens = tokenize(c.heading);
      const tf = new Map();
      for (const t of bodyTokens) tf.set(t, (tf.get(t) || 0) + 1);
      for (const t of headingTokens) tf.set(t, (tf.get(t) || 0) + 1.5);
      for (const t of titleTokens) tf.set(t, (tf.get(t) || 0) + 2.5);
      const length = bodyTokens.length + headingTokens.length + titleTokens.length * 1.5;
      chunks.push({ ...c, tf, length, lesson });
    }
  }
  const df = new Map();
  for (const c of chunks) {
    for (const term of c.tf.keys()) df.set(term, (df.get(term) || 0) + 1);
  }
  const avgLen = chunks.reduce((s, c) => s + c.length, 0) / Math.max(1, chunks.length);
  return { chunks, df, avgLen, n: chunks.length };
}

function makeRetriever(lessons) {
  const index = buildIndex(lessons);
  const k1 = 1.5;
  const b = 0.75;
  return { index, lessons, k1, b };
}

// Cache one index per lessons array (the server imports one array).
const cache = new WeakMap();
function getRetriever(lessons) {
  let r = cache.get(lessons);
  if (!r) {
    r = makeRetriever(lessons);
    cache.set(lessons, r);
  }
  return r;
}

export function searchLessons(lessons, query, { subjectId = "", lessonId = "" } = {}) {
  const r = getRetriever(lessons);
  const qTokens = tokenize(query);
  const qNorm = normalizeArabic(query);
  if (!qTokens.length) return [];
  const scores = new Map();
  const matched = new Map();
  for (const c of r.index.chunks) {
    let score = 0;
    let hits = 0;
    for (const term of qTokens) {
      const f = c.tf.get(term) || 0;
      if (!f) continue;
      hits++;
      const df = r.index.df.get(term) || 0;
      const idf = Math.log(1 + (r.index.n - df + 0.5) / (df + 0.5));
      const denom = f + r.k1 * (1 - b + (b * c.length) / Math.max(1, r.index.avgLen));
      score += idf * ((f * (r.k1 + 1)) / denom);
    }
    if (!hits) continue;
    score *= Math.min(3, c.weight) * 0.35 + 0.65;
    if (subjectId && c.lesson.subject === subjectId) score *= 1.35;
    const titleNorm = normalizeArabic(c.lesson.title);
    if (titleNorm && qNorm) {
      if (titleNorm === qNorm) {
        score += 100; // exact title match -> always ranks first
      } else if (qNorm.includes(titleNorm) || titleNorm.includes(qNorm)) {
        score += 12; // partial title match
      }
    }
    scores.set(c.lessonId, (scores.get(c.lessonId) || 0) + score);
    if (hits === qTokens.length) matched.set(c.lessonId, (matched.get(c.lessonId) || 0) + 1);
  }
  const byId = new Map(lessons.map((l) => [l.id, l]));
  return [...scores.entries()]
    .map(([id, score]) => ({ id, score, matched: matched.get(id) || 0 }))
    .sort((a, b2) => {
      const aExact = normalizeArabic(byId.get(a.id)?.title || "") === qNorm ? 1 : 0;
      const bExact = normalizeArabic(byId.get(b2.id)?.title || "") === qNorm ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;
      return b2.score - a.score || b2.matched - a.matched;
    });
}

function lessonChunks(lessons, lessonId) {
  const r = getRetriever(lessons);
  return r.index.chunks.filter((c) => c.lessonId === lessonId);
}

function scoreChunkForQuery(c, qTokens, r) {
  if (!qTokens.length) return 0;
  let score = 0;
  for (const term of qTokens) {
    const f = c.tf.get(term) || 0;
    if (!f) continue;
    const df = r.index.df.get(term) || 0;
    const idf = Math.log(1 + (r.index.n - df + 0.5) / (df + 0.5));
    const denom = f + r.k1 * (1 - b + (b * c.length) / Math.max(1, r.index.avgLen));
    score += idf * ((f * (r.k1 + 1)) / denom);
  }
  return score;
}

const b = 0.75;

export function retrieve(lessons, { query = "", lessonId = "", subjectId = "", maxChars = 6000, maxChunks = 7 } = {}) {
  const list = Array.isArray(lessons) ? lessons : [];
  if (!list.length) return { chunks: [], context: "", sources: [] };
  const r = getRetriever(list);
  const qTokens = tokenize(query);
  const selected = lessonId ? list.find((l) => l.id === lessonId) : null;
  const selectedChunks = selected
    ? lessonChunks(list, selected.id).sort((a, c) => scoreChunkForQuery(c, qTokens, r) - scoreChunkForQuery(a, qTokens, r))
    : [];

  const ranked = searchLessons(list, query, { subjectId, lessonId });
  const byId = new Map(list.map((l) => [l.id, l]));
  const related = ranked
    .filter((x) => x.score >= 1.2 && byId.has(x.id))
    .slice(0, 5)
    .map((x) => byId.get(x.id));

  const picked = [];
  let total = 0;
  const pushChunk = (c, limit) => {
    if (!c || picked.some((p) => p.lessonId === c.lessonId && p.text === c.text)) return;
    if (picked.length >= maxChunks) return;
    const remaining = Math.min(maxChars, limit) - total;
    if (remaining < 120) return;
    let text = c.text;
    if (text.length > remaining) text = text.slice(0, Math.max(0, remaining - 1)).trimEnd() + "…";
    picked.push({ lessonId: c.lessonId, title: c.title, heading: c.heading, text });
    total += text.length + 40;
  };

  // Always include the chosen lesson first, cut to a safe size by relevance.
  if (selected) {
    const selectedBudget = Math.min(4200, maxChars);
    for (const c of selectedChunks) pushChunk(c, selectedBudget);
  }

  // Then chunks from the best matching lessons.
  for (const lesson of related) {
    if (selected && lesson.id === selected.id) continue;
    const cs = lessonChunks(list, lesson.id).sort((a, c) => scoreChunkForQuery(c, qTokens, r) - scoreChunkForQuery(a, qTokens, r));
    for (const c of cs) {
      pushChunk(c, maxChars);
      if (total >= maxChars - 150) break;
    }
    if (total >= maxChars - 150) break;
  }

  // If no query matched but a subject is chosen, include a few first chunks.
  if (!picked.length && subjectId) {
    for (const lesson of list.filter((l) => l.subject === subjectId).slice(0, 3)) {
      for (const c of lessonChunks(list, lesson.id).slice(0, 2)) pushChunk(c, maxChars);
      if (total >= maxChars - 150) break;
    }
  }

  let context = "";
  for (const c of picked) {
    const block = `### ${c.title} — ${c.heading}\n${c.text}`;
    if (context.length + block.length + 2 > maxChars) break;
    context += (context ? "\n\n---\n\n" : "") + block;
  }

  const sourceLessons = [];
  if (selected) sourceLessons.push(selected);
  for (const l of related) if (!sourceLessons.some((s) => s.id === l.id)) sourceLessons.push(l);
  const sources = sourceLessons.slice(0, 5).map((l) => ({ id: l.id, title: l.title, url: l.url }));

  return { chunks: picked, context, sources };
}

export function lessonChunkCount(lessons) {
  return getRetriever(lessons).index.chunks.length;
}
