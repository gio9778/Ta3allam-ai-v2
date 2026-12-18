// Best-effort rate limiting. Uses Upstash Redis REST when configured, otherwise memory.

const memory = new Map();

function numEnv(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function memoryHit(key, ttlSeconds, now) {
  const bucket = Math.floor(now / 1000 / ttlSeconds);
  const k = `${key}:${bucket}`;
  const cur = (memory.get(k) || 0) + 1;
  memory.set(k, cur);
  if (memory.size > 5000) {
    for (const [mkey] of memory) {
      if (!mkey.startsWith(`${key}:`)) {
        memory.delete(mkey);
        if (memory.size < 4000) break;
      }
    }
  }
  return cur;
}

async function upstashIncr(key, ttlSeconds, env) {
  const base = String(env.UPSTASH_REDIS_REST_URL || "").replace(/\/+$/, "");
  const token = String(env.UPSTASH_REDIS_REST_TOKEN || "");
  if (!base || !token) return null;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const incr = await fetch(`${base}/pipeline`, {
    method: "POST",
    headers,
    body: JSON.stringify([
      ["INCR", key],
      ["EXPIRE", key, ttlSeconds],
    ]),
  });
  if (!incr.ok) return null;
  const arr = await incr.json();
  const n = Array.isArray(arr) && arr[0] ? Number(arr[0].result) : NaN;
  return Number.isFinite(n) ? n : null;
}

/**
 * Check all limits. Returns { ok, code, retryAfter }.
 * Counters increment only when earlier limits pass, to avoid wasting quota.
 */
export async function checkRateLimit({ ip, now = Date.now(), env = process.env } = {}) {
  const perMinute = numEnv("RATE_PER_MINUTE", 8);
  const perDay = numEnv("RATE_PER_DAY", 80);
  const dailyMax = numEnv("DAILY_MAX_REQUESTS", 2000);
  const safeIp = String(ip || "unknown").slice(0, 80).replace(/[^a-zA-Z0-9:._-]/g, "_");
  const day = new Date(now).toISOString().slice(0, 10);
  const minuteBucket = Math.floor(now / 60000);
  const keys = {
    minute: `ta3ai:min:${safeIp}:${minuteBucket}`,
    day: `ta3ai:day:${safeIp}:${day}`,
    global: `ta3ai:global:${day}`,
  };
  const useRedis = !!(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN);

  const hit = async (key, ttl) => {
    if (useRedis) {
      try {
        const n = await upstashIncr(key, ttl, env);
        if (n != null) return n;
      } catch {
        // Fall back to memory if Redis is unavailable.
      }
    }
    return memoryHit(key, ttl, now);
  };

  // Read-only first checks for day/global would need GET; keep it simple:
  // minute is the first gate, then day, then global.
  const minuteCount = await hit(keys.minute, 60);
  if (minuteCount > perMinute) return { ok: false, code: "rate_limited", retryAfter: 60 };

  const dayCount = await hit(keys.day, 86400);
  if (dayCount > perDay) return { ok: false, code: "rate_limited", retryAfter: 3600 };

  const globalCount = await hit(keys.global, 86400);
  if (globalCount > dailyMax) return { ok: false, code: "rate_limited", retryAfter: 3600 };

  return { ok: true };
}

export function resetMemoryLimits() {
  memory.clear();
}
