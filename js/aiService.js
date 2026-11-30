/**
 * TwoMe — Süni İntellekt Servis Modulu (aiService.js)
 * 8 ölçülü xarakter profili və Andromeda / Macellan qalaktika adları ilə işləyir.
 */
(function (global) {
  "use strict";

  const TwoMe = (global.TwoMe = global.TwoMe || {});

  const GEMINI_DIRECT_MODELS = [
    "gemini-3.5-flash",
    "gemini-3.8-flash",
    "gemini-3.6-flash",
    "gemini-3.1-flash-lite"
  ];

  let serverCapability = {
    checked: false,
    available: false,
    hasServerKey: false,
    baseUrl: ""
  };

  async function probeServerStatus() {
    const candidates = [];
    if (global.location && /^https?:$/i.test(global.location.protocol)) {
      candidates.push("");
    }
    candidates.push("http://localhost:8766");
    candidates.push("http://localhost:8765");

    for (let i = 0; i < candidates.length; i += 1) {
      const base = candidates[i];
      try {
        const res = await fetch(base + "/api/status", { method: "GET" });
        if (!res.ok) continue;
        const data = await res.json();
        if (data && data.ok) {
          serverCapability = {
            checked: true,
            available: true,
            hasServerKey: Boolean(data.hasServerKey),
            baseUrl: base
          };
          return serverCapability;
        }
      } catch (_e) {
        // Növbəti namizədi yoxla
      }
    }

    serverCapability = {
      checked: true,
      available: false,
      hasServerKey: false,
      baseUrl: ""
    };
    return serverCapability;
  }

  function getActiveEngineStatus() {
    const settings = TwoMe.storage.loadApiSettings();
    if (settings.mode === "demo") {
      return { isLive: false, label: "Demo Simulyator", mode: "demo", serverCapability: serverCapability };
    }
    if (settings.mode === "custom_gemini" && settings.customApiKey.trim()) {
      return { isLive: true, label: "Canlı AI · Fərdi Gemini", mode: "custom_gemini", serverCapability: serverCapability };
    }
    if (settings.mode === "custom_openai" && settings.customApiKey.trim()) {
      return { isLive: true, label: "Canlı AI · OpenAI", mode: "custom_openai", serverCapability: serverCapability };
    }
    if (settings.customProxyUrl.trim()) {
      return { isLive: true, label: "Canlı AI · Worker Proxy", mode: "proxy", serverCapability: serverCapability };
    }
    if (serverCapability.hasServerKey) {
      return { isLive: true, label: "Canlı AI · Gemini Aktiv", mode: "server", serverCapability: serverCapability };
    }
    if (settings.customApiKey.trim()) {
      return { isLive: true, label: "Canlı AI · Fərdi Açar", mode: "custom_auto", serverCapability: serverCapability };
    }
    return { isLive: false, label: "Demo Rejimi (Hazır)", mode: "demo_fallback", serverCapability: serverCapability };
  }

  function cleanJsonFence(str) {
    return String(str || "")
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
  }

  function formatSlidersForPrompt(sliders) {
    return TwoMe.storage.TRAIT_DIMENSIONS.map(function (dim) {
      const val = sliders[dim.key] != null ? sliders[dim.key] : dim.defaultValue;
      return dim.shortTitle + ": " + val + "/100 (" + TwoMe.storage.getTierLabel(dim.key, val) + ")";
    }).join("; ");
  }

  async function callDirectGemini(apiKey, systemPrompt, userPrompt, expectJson, history) {
    const contents = [];
    const hist = Array.isArray(history) ? history.slice(-8) : [];
    for (let i = 0; i < hist.length; i += 1) {
      const h = hist[i];
      const role = h.role === "assistant" || h.role === "model" ? "model" : "user";
      if (h.text) contents.push({ role: role, parts: [{ text: String(h.text) }] });
    }
    contents.push({ role: "user", parts: [{ text: userPrompt }] });

    const generationConfig = {
      temperature: expectJson ? 0.6 : 0.72,
      maxOutputTokens: 8192,
      thinkingConfig: { thinkingBudget: 0 }
    };
    if (expectJson) generationConfig.responseMimeType = "application/json";

    let lastErr = "Gemini API xətası";
    for (let m = 0; m < GEMINI_DIRECT_MODELS.length; m += 1) {
      const model = GEMINI_DIRECT_MODELS[m];
      const url =
        "https://generativelanguage.googleapis.com/v1beta/models/" +
        model +
        ":generateContent?key=" +
        encodeURIComponent(apiKey);
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: contents,
          generationConfig: generationConfig
        })
      });
      const data = await res.json().catch(function () {
        return null;
      });
      if (!res.ok) {
        lastErr = (data && data.error && data.error.message) || "HTTP " + res.status;
        if ((res.status === 400 || res.status === 401) && lastErr.toLowerCase().includes("key")) {
          throw new Error(lastErr);
        }
        continue;
      }
      const parts =
        (data &&
          data.candidates &&
          data.candidates[0] &&
          data.candidates[0].content &&
          data.candidates[0].content.parts) ||
        [];
      const text = parts
        .filter(function (p) {
          return !p.thought && typeof p.text === "string";
        })
        .map(function (p) {
          return p.text;
        })
        .join("\n")
        .trim();
      if (text) return text;
    }
    throw new Error(lastErr);
  }

  async function callDirectOpenAI(apiKey, systemPrompt, userPrompt, expectJson, history) {
    const messages = [{ role: "system", content: systemPrompt }];
    const hist = Array.isArray(history) ? history.slice(-8) : [];
    for (let i = 0; i < hist.length; i += 1) {
      const h = hist[i];
      messages.push({
        role: h.role === "assistant" || h.role === "model" ? "assistant" : "user",
        content: String(h.text || "")
      });
    }
    messages.push({ role: "user", content: userPrompt });

    const payload = {
      model: "gpt-4o-mini",
      messages: messages,
      temperature: 0.7
    };
    if (expectJson) payload.response_format = { type: "json_object" };

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + apiKey
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(function () {
      return null;
    });
    if (!res.ok) {
      throw new Error((data && data.error && data.error.message) || "OpenAI HTTP " + res.status);
    }
    return data.choices[0].message.content.trim();
  }

  async function dispatchAiRequest(opts) {
    const settings = TwoMe.storage.loadApiSettings();
    const status = getActiveEngineStatus();

    if (!status.isLive) {
      return null;
    }

    const customKey = settings.customApiKey.trim();
    const proxyUrl = settings.customProxyUrl.trim();

    if (settings.mode === "custom_openai" && customKey) {
      const rawOpenAi = await callDirectOpenAI(
        customKey,
        opts.systemPrompt,
        opts.userPrompt,
        opts.expectJson,
        opts.history
      );
      return opts.expectJson ? JSON.parse(cleanJsonFence(rawOpenAi)) : rawOpenAi;
    }

    if ((settings.mode === "custom_gemini" || !serverCapability.available) && customKey && !customKey.startsWith("sk-")) {
      const rawGem = await callDirectGemini(
        customKey,
        opts.systemPrompt,
        opts.userPrompt,
        opts.expectJson,
        opts.history
      );
      return opts.expectJson ? JSON.parse(cleanJsonFence(rawGem)) : rawGem;
    }

    const endpoint = proxyUrl || serverCapability.baseUrl + "/api/ai";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider: customKey.startsWith("sk-") ? "openai" : "gemini",
        apiKey: customKey || undefined,
        systemPrompt: opts.systemPrompt,
        userPrompt: opts.userPrompt,
        expectJson: Boolean(opts.expectJson),
        history: opts.history || []
      })
    });

    const payload = await res.json().catch(function () {
      return null;
    });
    if (!res.ok || !payload || !payload.ok) {
      throw new Error((payload && payload.error) || "AI Proxy xətası (" + res.status + ")");
    }

    return opts.expectJson ? payload.data : payload.text;
  }

  async function fetchPreDecisionQuestions(payload) {
    const topic = payload.topic;
    const optionA = payload.optionA;
    const optionB = payload.optionB;
    const context = payload.context;
    const profile = payload.profile;

    const systemPrompt =
      'Sən "TwoMe" (Paralel Universe mühərriki) adlı psixoloji və strateji qərar simulyatorusan.\n' +
      "Bütün mətnləri YALNIZ təbii, səlis Azərbaycan dilində yaz.\n" +
      "İstifadəçinin qərar mövzusuna, Andromeda (1-ci yol) və Macellan (2-ci yol) seçimlərinə və 8 ölçülü xarakter profilinə uyğun 2 qısa, dərin sual hazırla.\n" +
      'Yalnız JSON qaytar: {"question1":"...","hints1":["...","...","..."],"question2":"...","hints2":["...","...","..."]}';

    const userPrompt =
      "Qərar mövzusu: " + topic + "\n" +
      "Andromeda yolu: " + optionA + "\n" +
      "Macellan yolu: " + optionB + "\n" +
      "Kontekst: Büdcə=" + context.budget + ", Zaman=" + context.timeLimit + ", Risk=" + context.riskLevel + ", Əsas prioritet=" + context.priority + "\n" +
      "8 ölçülü xarakter şkalası: " + formatSlidersForPrompt(profile.sliders);

    try {
      const aiData = await dispatchAiRequest({
        systemPrompt: systemPrompt,
        userPrompt: userPrompt,
        expectJson: true
      });
      if (aiData && aiData.question1 && aiData.question2) {
        return {
          question1: String(aiData.question1),
          hints1: Array.isArray(aiData.hints1) ? aiData.hints1.slice(0, 3) : [],
          question2: String(aiData.question2),
          hints2: Array.isArray(aiData.hints2) ? aiData.hints2.slice(0, 3) : [],
          fromLiveAi: true
        };
      }
    } catch (err) {
      console.warn("AI sual xətası, Demo mühərrikinə keçilir:", err);
    }

    return Object.assign({}, TwoMe.mockEngine.generateMockQuestions(payload), {
      fromLiveAi: false
    });
  }

  function clampNum(v, fallback) {
    const n = Number(v);
    if (Number.isNaN(n)) return fallback;
    return Math.max(5, Math.min(98, Math.round(n)));
  }

  function normalizeNode(node, fb) {
    if (!node || typeof node !== "object") return fb;
    return {
      headline: String(node.headline || fb.headline),
      summary: String(node.summary || fb.summary),
      mood: String(node.mood || fb.mood),
      dailyReality: String(node.dailyReality || fb.dailyReality),
      emotionalState: String(node.emotionalState || fb.emotionalState),
      turningPoint: String(node.turningPoint || fb.turningPoint)
    };
  }

  function normalizeScenario(sc, fb) {
    if (!sc || typeof sc !== "object") return fb;
    const m = sc.metrics || {};
    return {
      synthesis: String(sc.synthesis || fb.synthesis),
      metrics: {
        stress: {
          a: clampNum(m.stress && m.stress.a, fb.metrics.stress.a),
          b: clampNum(m.stress && m.stress.b, fb.metrics.stress.b)
        },
        financial: {
          a: clampNum(m.financial && m.financial.a, fb.metrics.financial.a),
          b: clampNum(m.financial && m.financial.b, fb.metrics.financial.b)
        },
        regret: {
          a: clampNum(m.regret && m.regret.a, fb.metrics.regret.a),
          b: clampNum(m.regret && m.regret.b, fb.metrics.regret.b)
        },
        reversibility: {
          a: clampNum(m.reversibility && m.reversibility.a, fb.metrics.reversibility.a),
          b: clampNum(m.reversibility && m.reversibility.b, fb.metrics.reversibility.b)
        }
      },
      pathA: {
        d1: normalizeNode(sc.pathA && sc.pathA.d1, fb.pathA.d1),
        m1: normalizeNode(sc.pathA && sc.pathA.m1, fb.pathA.m1),
        y1: normalizeNode(sc.pathA && sc.pathA.y1, fb.pathA.y1)
      },
      pathB: {
        d1: normalizeNode(sc.pathB && sc.pathB.d1, fb.pathB.d1),
        m1: normalizeNode(sc.pathB && sc.pathB.m1, fb.pathB.m1),
        y1: normalizeNode(sc.pathB && sc.pathB.y1, fb.pathB.y1)
      }
    };
  }

  async function fetchParallelUniverse(payload) {
    const fallback = TwoMe.mockEngine.generateMockUniverse(payload);
    const topic = payload.topic;
    const optionA = payload.optionA;
    const optionB = payload.optionB;
    const context = payload.context;
    const questions = payload.questions;
    const answers = payload.answers;
    const profile = payload.profile;

    const systemPrompt =
      'Sən "TwoMe — Paralel Universe" qərar simulyasiya mühərrikisən.\n' +
      '1-ci yolu "Andromeda" (pathA), 2-ci yolu isə "Macellan" (pathB) adlandır. "Kainat A/B" və ya "Seçim A/B" işlətmə.\n' +
      "Bütün mətnləri YALNIZ təbii, axıcı Azərbaycan dilində yaz. Hər sahəni yığcam və kəskin (1 cümlə, 12-20 söz) saxla.\n" +
      '3 ssenari ("realistic" = Realist, "best" = Ən yaxşı, "worst" = Riskli) və 3 zaman nöqtəsi ("d1" = 1 Gün, "m1" = 1 Ay, "y1" = 1 İl) üzrə JSON qaytar:\n' +
      '{"inferredTags":["teq1","teq2"],"openingMessages":{"a":"...","b":"..."},"scenarios":{"realistic":{"synthesis":"...","metrics":{"stress":{"a":40,"b":72},"financial":{"a":65,"b":78},"regret":{"a":58,"b":32},"reversibility":{"a":80,"b":50}},"pathA":{"d1":{"headline":"...","summary":"...","mood":"...","dailyReality":"...","emotionalState":"...","turningPoint":"..."},"m1":{...},"y1":{...}},"pathB":{"d1":{...},"m1":{...},"y1":{...}}},"best":{...},"worst":{...}}}';

    const userPrompt =
      "Mövzu: " + topic + "\n" +
      "Andromeda yolu (pathA): " + optionA + "\n" +
      "Macellan yolu (pathB): " + optionB + "\n" +
      "Kontekst: Büdcə=" + context.budget + ", Zaman=" + context.timeLimit + ", Risk=" + context.riskLevel + ", Prioritet=" + context.priority + "\n" +
      "8 ölçülü xarakter şkalası: " + formatSlidersForPrompt(profile.sliders) + "\n" +
      "Sual 1 (" + questions.question1 + ") -> Cavab 1: " + answers.a1 + "\n" +
      "Sual 2 (" + questions.question2 + ") -> Cavab 2: " + answers.a2;

    try {
      const raw = await dispatchAiRequest({
        systemPrompt: systemPrompt,
        userPrompt: userPrompt,
        expectJson: true
      });
      if (raw && raw.scenarios) {
        return {
          inferredTags: Array.isArray(raw.inferredTags) ? raw.inferredTags : fallback.inferredTags,
          openingMessages: {
            a: String((raw.openingMessages && raw.openingMessages.a) || fallback.openingMessages.a),
            b: String((raw.openingMessages && raw.openingMessages.b) || fallback.openingMessages.b)
          },
          scenarios: {
            realistic: normalizeScenario(raw.scenarios.realistic, fallback.scenarios.realistic),
            best: normalizeScenario(raw.scenarios.best, fallback.scenarios.best),
            worst: normalizeScenario(raw.scenarios.worst, fallback.scenarios.worst)
          },
          fromLiveAi: true
        };
      }
    } catch (err) {
      console.warn("AI Universe xətası, Demo mühərrikinə keçilir:", err);
    }

    return Object.assign({}, fallback, { fromLiveAi: false });
  }

  const TONE_INSTRUCTIONS = {
    blunt: "Danışıq üslubun: SƏRT VƏ DÜRÜST. Heç nəyi bəzəmə, həm qazandığın, həm də itirdiyin şeyləri birbaşa üzünə de.",
    analytical: "Danışıq üslubun: SOYUQQANLI ANALİTİK. Emosiyadan uzaq, səbəb-nəticə, ehtimallar və faktlarla danış.",
    supportive: "Danışıq üslubun: DƏSTƏKLƏYİCİ VƏ EMPATİK. Bugünkü özünün qorxularını anlayaraq səmimi və ruhlandırıcı danış."
  };

  async function fetchFutureSelfReply(params) {
    const branch = params.branch;
    const galaxy = branch === "A" ? "Andromeda" : "Macellan";
    const otherGalaxy = branch === "A" ? "Macellan" : "Andromeda";
    const tone = params.tone;
    const message = params.message;
    const decision = params.decision;
    const universeData = params.universeData;
    const profile = params.profile;
    const chatHistory = params.chatHistory;

    const chosenOption = branch === "A" ? decision.optionA : decision.optionB;
    const otherOption = branch === "A" ? decision.optionB : decision.optionA;
    const realisticSc = universeData && universeData.scenarios && universeData.scenarios.realistic;
    const realisticBranch = branch === "A" ? realisticSc && realisticSc.pathA : realisticSc && realisticSc.pathB;

    const systemPrompt =
      "Sən istifadəçinin 1 İL SONRAKI GƏLƏCƏK ÖZÜSƏN (" + galaxy + " yolu).\n" +
      'Sən 1 il əvvəl "' + decision.topic + '" yolayrıcında ' + galaxy + ' yolunu ("' + chosenOption + '") seçmisən və ' + otherGalaxy + ' yolunu ("' + otherOption + '") seçməmisən.\n' +
      'Birinci şəxsin təkində ("Mən") danış — kənar məsləhətçi deyilsən, istifadəçinin 1 il sonrakı özüsən!\n' +
      (TONE_INSTRUCTIONS[tone] || TONE_INSTRUCTIONS.blunt) + "\n" +
      "Cavabın YALNIZ səlis Azərbaycan dilində, 2–4 cümlə olsun.\n" +
      "1 illik təcrübə: " + ((realisticBranch && realisticBranch.y1 && realisticBranch.y1.summary) || "") + "\n" +
      "Xarakter teqlərin: " +
      profile.characterTags
        .map(function (t) {
          return t.label;
        })
        .join(", ");

    try {
      const replyText = await dispatchAiRequest({
        systemPrompt: systemPrompt,
        userPrompt: message,
        expectJson: false,
        history: chatHistory
      });
      if (replyText) return replyText;
    } catch (err) {
      console.warn("Gələcək Sən AI xətası, Demo cavab işlədilir:", err);
    }

    return TwoMe.mockEngine.generateMockFutureReply({
      branch: branch,
      tone: tone,
      message: message,
      decision: decision
    });
  }

  TwoMe.aiService = {
    probeServerStatus: probeServerStatus,
    getActiveEngineStatus: getActiveEngineStatus,
    fetchPreDecisionQuestions: fetchPreDecisionQuestions,
    fetchParallelUniverse: fetchParallelUniverse,
    fetchFutureSelfReply: fetchFutureSelfReply
  };
})(window);
