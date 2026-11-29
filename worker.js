/**
 * TwoMe — Paralel Universe Qərar Simulyatoru
 * Cloudflare Worker Backend Proxy (worker.js)
 *
 * Qeyd: Cloudflare Worker istifadə etdikdə GEMINI_API_KEY gizli dəyişənini
 * Settings -> Variables and Secrets bölməsində əlavə edin.
 */

const GEMINI_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.1-flash-lite"
];

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400"
  };
}

function jsonRes(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders()
    }
  });
}

async function callGemini(apiKey, systemPrompt, userPrompt, expectJson, history = []) {
  const contents = [];
  if (Array.isArray(history)) {
    for (const m of history.slice(-8)) {
      const role = m?.role === "assistant" || m?.role === "model" ? "model" : "user";
      const text = String(m?.text || "").trim();
      if (text) {
        contents.push({ role, parts: [{ text: text.slice(0, 8000) }] });
      }
    }
  }
  contents.push({ role: "user", parts: [{ text: userPrompt }] });

  const generationConfig = {
    temperature: expectJson ? 0.65 : 0.72,
    maxOutputTokens: 4096,
    thinkingConfig: { thinkingBudget: 0 }
  };
  if (expectJson) {
    generationConfig.responseMimeType = "application/json";
  }

  let lastError = "Gemini API cavab vermədi.";
  for (const model of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        lastError = data?.error?.message || `HTTP ${res.status} (${model})`;
        if ((res.status === 400 || res.status === 401) && lastError.toLowerCase().includes("key")) {
          break;
        }
        continue;
      }
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts
        .filter((p) => !p.thought && typeof p.text === "string")
        .map((p) => p.text)
        .join("\n")
        .trim();
      if (text) return text;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(lastError);
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    const url = new URL(request.url);

    if (request.method === "GET") {
      return jsonRes({
        ok: true,
        app: "TwoMe Parallel Universe",
        hasServerKey: Boolean(env?.GEMINI_API_KEY),
        provider: "gemini",
        models: GEMINI_MODELS
      });
    }

    if (request.method !== "POST" && !url.pathname.endsWith("/api/ai")) {
      return jsonRes({ ok: false, error: "Yalnız GET və POST dəstəklənir." }, 405);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonRes({ ok: false, error: "Yanlış JSON sorğusu." }, 400);
    }

    const apiKey = String(body?.apiKey || env?.GEMINI_API_KEY || "").trim();
    const systemPrompt = String(body?.systemPrompt || "").trim();
    const userPrompt = String(body?.userPrompt || "").trim();
    const expectJson = Boolean(body?.expectJson);
    const history = Array.isArray(body?.history) ? body.history : [];

    if (!apiKey) {
      return jsonRes({ ok: false, error: "GEMINI_API_KEY təyin edilməyib." }, 401);
    }
    if (!userPrompt) {
      return jsonRes({ ok: false, error: "Sorğu mətni boşdur." }, 400);
    }

    try {
      const output = await callGemini(apiKey, systemPrompt, userPrompt, expectJson, history);
      if (expectJson) {
        const cleaned = output.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
        return jsonRes({ ok: true, data: JSON.parse(cleaned) });
      }
      return jsonRes({ ok: true, text: output });
    } catch (err) {
      return jsonRes(
        { ok: false, error: err instanceof Error ? err.message : String(err) },
        502
      );
    }
  }
};
