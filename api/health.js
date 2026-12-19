// Health check for deployment debugging: GET /api/health
// Shows whether the deployment is live and whether env vars are set (never values).

import { DEFAULT_MODEL } from "../lib/provider-gemini.js";
import lessons from "../server-data/lessons.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.status(200).json({
    ok: true,
    service: "ta3allam-ai",
    lessons: lessons.length,
    model: String(process.env.GEMINI_MODEL || DEFAULT_MODEL),
    aiEnabled: process.env.AI_ENABLED !== "false",
    hasGeminiKey: Boolean(String(process.env.GEMINI_API_KEY || "").trim()),
    mock: process.env.MOCK_AI === "1" || process.env.MOCK_AI === "true",
  });
}
