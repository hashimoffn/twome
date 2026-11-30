/**
 * TwoMe — Lokal Yaddaş və 8 Ölçülü Dinamik Xarakter Profili (storage.js)
 * Hər şkala üzrə 7 incə kateqoriya (cəmi 56 psixoloji çalar) dəstəkləyir.
 */
(function (global) {
  "use strict";

  const TwoMe = (global.TwoMe = global.TwoMe || {});

  const KEYS = {
    PROFILE: "twome_hidden_profile_v3",
    HISTORY: "twome_decisions_history_v2",
    API_CONFIG: "twome_api_settings_v2"
  };

  const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
  const memoryFallback = {};

  /**
   * 8 Psixoloji Qərar Şkalası və hər şkala üzrə 7 dinamik kateqoriya (0 -> 100)
   */
  const TRAIT_DIMENSIONS = [
    {
      key: "risk",
      leftLabel: "🛡️ Təhlükəsizlik",
      rightLabel: "⚡ Risk",
      shortTitle: "Təhlükəsizlik ↔ Risk",
      defaultValue: 52,
      tiers: [
        "Tam mühafizəkar",
        "Ehtiyatlı qoruyucu",
        "Təhlükəsizlik meylli",
        "Hesablanmış balans",
        "Fürsət axtaran",
        "Yüksək risk iştahlı",
        "Sərhədsiz cəsarətli"
      ]
    },
    {
      key: "emotion",
      leftLabel: "🧠 Məntiq",
      rightLabel: "💜 Hisslər",
      shortTitle: "Məntiq ↔ Hisslər",
      defaultValue: 42,
      tiers: [
        "Soyuqqanlı analitik",
        "Rəqəm və fakt əsaslı",
        "Rasional meylli",
        "Məntiq-intuisiya sintezi",
        "Empatik düşüncəli",
        "Güclü daxili səs",
        "Tam hiss mərkəzli"
      ]
    },
    {
      key: "horizon",
      leftLabel: "☕ İndiki rahatlıq",
      rightLabel: "🚀 Gələcək qazanc",
      shortTitle: "İndiki rahatlıq ↔ Gələcək qazanc",
      defaultValue: 68,
      tiers: [
        "Bu günün hüzuru",
        "Qısamüddətli komfort",
        "Yaxın dövr sabitlik",
        "Zaman balanslı",
        "Gələcək hədəfçi",
        "Uzunmüddətli strateq",
        "Uzaqgörən vizyoner"
      ]
    },
    {
      key: "social",
      leftLabel: "🧭 Tək qərar",
      rightLabel: "👥 Ətrafın fikri",
      shortTitle: "Tək qərar ↔ Ətrafın fikri",
      defaultValue: 32,
      tiers: [
        "Tam avtonom",
        "Müstəqil iradəli",
        "Dinləyib özü kəsən",
        "Seçici məsləhətçi",
        "Yaxın çevrəyə həssas",
        "Harmoniya axtaran",
        "Kollektiv rəy mərkəzli"
      ]
    },
    {
      key: "flexibility",
      leftLabel: "📐 Sabit plan",
      rightLabel: "🌊 Çevik axın",
      shortTitle: "Sabit plan ↔ Çevik axın",
      defaultValue: 55,
      tiers: [
        "Sərt nizam-intizamlı",
        "Addım-addım sistemli",
        "Planlı manevrçi",
        "Struktur-çeviklik balansı",
        "Sürətlə uyğunlaşan",
        "Sərbəst improvizator",
        "Tam spontan axın"
      ]
    },
    {
      key: "speed",
      leftLabel: "🔍 Dərin təhlil",
      rightLabel: "⚡ Sürətli həmlə",
      shortTitle: "Dərin təhlil ↔ Sürətli həmlə",
      defaultValue: 46,
      tiers: [
        "Yüz ölçüb-biçən",
        "Detalçı araşdırmaçı",
        "Ehtiyatlı yoxlayıcı",
        "Optimal analiz tempi",
        "Çevik qərarlı",
        "Cəld hərəkətçi",
        "Anında refleksli"
      ]
    },
    {
      key: "ambition",
      leftLabel: "🌿 Daxili sakitlik",
      rightLabel: "👑 Böyük ambisiya",
      shortTitle: "Daxili sakitlik ↔ Böyük ambisiya",
      defaultValue: 64,
      tiers: [
        "Minimalist hüzur",
        "Stresdən uzaq harmoniya",
        "Ölçülü məmnunluq",
        "Həyat-uğur tarazlığı",
        "Yüksəliş həvəsli",
        "Böyük miqyas hədəfli",
        "Zirvə və liderlik iddialı"
      ]
    },
    {
      key: "novelty",
      leftLabel: "🏛️ Sınanmış yol",
      rightLabel: "🔭 Yenilik və kəşf",
      shortTitle: "Sınanmış yol ↔ Yenilik və kəşf",
      defaultValue: 60,
      tiers: [
        "Ənənəyə tam sadiq",
        "Tanış baza qoruyucusu",
        "Tədrici təkmilləşdirən",
        "Klassika-yenilik körpüsü",
        "Yeniliyə açıq",
        "Naməlum üfüq kəşfiyyatçısı",
        "Radikal transformator"
      ]
    }
  ];

  function safeGetItem(key) {
    try {
      return global.localStorage.getItem(key);
    } catch (_e) {
      return Object.prototype.hasOwnProperty.call(memoryFallback, key)
        ? memoryFallback[key]
        : null;
    }
  }

  function safeSetItem(key, value) {
    memoryFallback[key] = value;
    try {
      global.localStorage.setItem(key, value);
    } catch (_e) {
      // Sandboxed webview fallback
    }
  }

  function uid(prefix) {
    const p = prefix || "tm";
    return p + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function getTierIndex(val) {
    const clamped = Math.max(0, Math.min(100, Number(val) || 0));
    return Math.min(6, Math.floor((clamped / 100.01) * 7));
  }

  function getDimensionByKey(key) {
    for (let i = 0; i < TRAIT_DIMENSIONS.length; i += 1) {
      if (TRAIT_DIMENSIONS[i].key === key) return TRAIT_DIMENSIONS[i];
    }
    return null;
  }

  function getTierLabel(kind, val) {
    const dim = getDimensionByKey(kind);
    if (!dim) return String(val);
    return dim.tiers[getTierIndex(val)];
  }

  function describeSliderValue(kind, val) {
    const v = Math.round(Number(val) || 0);
    return v + "% · " + getTierLabel(kind, v);
  }

  function deriveArchetypeSummary(sliders) {
    const r = Number(sliders.risk ?? 50);
    const e = Number(sliders.emotion ?? 50);
    const h = Number(sliders.horizon ?? 50);
    const n = Number(sliders.novelty ?? 50);
    const a = Number(sliders.ambition ?? 50);

    if (r >= 62 && h >= 60 && n >= 58) {
      return "Uzaqgörən Kəşfiyyatçı — Naməlum imkanları uzunmüddətli üstünlüyə çevirməyə meyllisən.";
    }
    if (r <= 38 && e <= 42) {
      return "Soyuqqanlı Memar — Riskləri əvvəlcədən sığortalayıb möhkəm təməl üzərində irəliləyirsən.";
    }
    if (e >= 60 && Number(sliders.social ?? 50) >= 55) {
      return "Empatik Naviqator — İnsan bağlarını və daxili səsi qoruyaraq qərar verirsən.";
    }
    if (a >= 65 && Number(sliders.speed ?? 50) >= 58) {
      return "Çevik İcraçı — Böyük hədəflərə vaxt itirmədən cəsarətli həmlələrlə gedirsən.";
    }
    if (a <= 40 && r <= 45) {
      return "Hüzur Qoruyucusu — Xaosdan uzaq, dayanıqlı və balanslı həyat ritmini üstün tutursan.";
    }
    return "Strateji Balans Ustası — Həm məntiqi hesablamaları, həm də çevik fürsətləri tarazlayırsan.";
  }

  function deriveSliderTags(sliders) {
    return TRAIT_DIMENSIONS.map(function (dim) {
      const val = sliders[dim.key] != null ? sliders[dim.key] : dim.defaultValue;
      return getTierLabel(dim.key, val);
    });
  }

  function getDefaultSliders() {
    const obj = {};
    TRAIT_DIMENSIONS.forEach(function (d) {
      obj[d.key] = d.defaultValue;
    });
    return obj;
  }

  function getDefaultProfile() {
    const defaultSliders = getDefaultSliders();
    return {
      version: 3,
      onboarded: false,
      sliders: defaultSliders,
      characterTags: deriveSliderTags(defaultSliders).map(function (label) {
        return { id: uid("tag"), label: label, source: "slider" };
      }),
      deletedTagLabels: [],
      updatedAt: new Date().toISOString()
    };
  }

  function loadProfile() {
    try {
      const rawV3 = safeGetItem(KEYS.PROFILE);
      if (!rawV3) return getDefaultProfile();
      const parsed = JSON.parse(rawV3);
      const base = getDefaultProfile();
      return Object.assign({}, base, parsed, {
        sliders: Object.assign({}, base.sliders, parsed.sliders || {}),
        characterTags: Array.isArray(parsed.characterTags)
          ? parsed.characterTags
          : base.characterTags
      });
    } catch (_e) {
      return getDefaultProfile();
    }
  }

  function saveProfile(profile) {
    const updated = Object.assign({}, profile, {
      updatedAt: new Date().toISOString()
    });
    safeSetItem(KEYS.PROFILE, JSON.stringify(updated));
    return updated;
  }

  function updateProfileSliders(sliders) {
    const profile = loadProfile();
    const normalizedSliders = getDefaultSliders();
    TRAIT_DIMENSIONS.forEach(function (dim) {
      if (sliders[dim.key] != null) {
        normalizedSliders[dim.key] = Number(sliders[dim.key]);
      }
    });

    const nonSliderTags = profile.characterTags.filter(function (t) {
      return t.source !== "slider";
    });
    const freshSliderTags = deriveSliderTags(normalizedSliders).map(function (label) {
      return { id: uid("tag"), label: label, source: "slider" };
    });

    return saveProfile(
      Object.assign({}, profile, {
        onboarded: true,
        sliders: normalizedSliders,
        characterTags: freshSliderTags.concat(nonSliderTags).slice(0, 16)
      })
    );
  }

  function mergeInferredTags(newLabels) {
    if (!Array.isArray(newLabels) || newLabels.length === 0) return loadProfile();
    const profile = loadProfile();
    const existingLower = new Set(
      profile.characterTags.map(function (t) {
        return t.label.toLowerCase();
      })
    );
    const deletedLower = new Set(
      (profile.deletedTagLabels || []).map(function (s) {
        return s.toLowerCase();
      })
    );

    const additions = [];
    for (let i = 0; i < newLabels.length; i += 1) {
      const clean = String(newLabels[i] || "").trim();
      if (!clean || clean.length > 44) continue;
      const low = clean.toLowerCase();
      if (existingLower.has(low) || deletedLower.has(low)) continue;
      existingLower.add(low);
      additions.push({ id: uid("tag"), label: clean, source: "ai" });
    }

    if (additions.length === 0) return profile;
    return saveProfile(
      Object.assign({}, profile, {
        characterTags: profile.characterTags.concat(additions).slice(0, 18)
      })
    );
  }

  function addCustomTag(label) {
    const clean = String(label || "").trim();
    if (!clean) return loadProfile();
    const profile = loadProfile();
    const exists = profile.characterTags.some(function (t) {
      return t.label.toLowerCase() === clean.toLowerCase();
    });
    if (exists) return profile;
    return saveProfile(
      Object.assign({}, profile, {
        characterTags: profile.characterTags.concat([
          { id: uid("tag"), label: clean, source: "user" }
        ])
      })
    );
  }

  function editCharacterTag(tagId, nextLabel) {
    const clean = String(nextLabel || "").trim();
    if (!clean) return loadProfile();
    const profile = loadProfile();
    return saveProfile(
      Object.assign({}, profile, {
        characterTags: profile.characterTags.map(function (t) {
          return t.id === tagId ? { id: t.id, label: clean, source: "user" } : t;
        })
      })
    );
  }

  function deleteCharacterTag(tagId) {
    const profile = loadProfile();
    const target = profile.characterTags.find(function (t) {
      return t.id === tagId;
    });
    const deletedList = Array.isArray(profile.deletedTagLabels)
      ? profile.deletedTagLabels.slice()
      : [];
    if (target) deletedList.push(target.label);

    return saveProfile(
      Object.assign({}, profile, {
        characterTags: profile.characterTags.filter(function (t) {
          return t.id !== tagId;
        }),
        deletedTagLabels: deletedList.slice(-30)
      })
    );
  }

  function loadDecisionHistory() {
    try {
      const raw = safeGetItem(KEYS.HISTORY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_e) {
      return [];
    }
  }

  function saveDecisionHistory(list) {
    safeSetItem(KEYS.HISTORY, JSON.stringify(list));
    return list;
  }

  function commitDecisionChoice(params) {
    const history = loadDecisionHistory();
    const now = Date.now();
    const galaxyName = params.chosenPath === "A" ? "Andromeda" : "Macellan";
    const record = {
      id: uid("dec"),
      topic: params.topic,
      optionA: params.optionA,
      optionB: params.optionB,
      chosenPath: params.chosenPath,
      chosenGalaxy: galaxyName,
      chosenText: params.chosenPath === "A" ? params.optionA : params.optionB,
      context: params.context,
      createdAt: now,
      realityCheckDueAt: now + FOURTEEN_DAYS_MS,
      realityStatus: "pending",
      realityOutcome: "",
      updatedAt: now
    };

    const next = [record].concat(history).slice(0, 30);
    saveDecisionHistory(next);
    return record;
  }

  function completeRealityCheck(recordId, outcomeLabel) {
    const history = loadDecisionHistory();
    const next = history.map(function (item) {
      return item.id === recordId
        ? Object.assign({}, item, {
            realityStatus: "checked",
            realityOutcome: outcomeLabel,
            updatedAt: Date.now()
          })
        : item;
    });
    return saveDecisionHistory(next);
  }

  function removeDecisionRecord(recordId) {
    const history = loadDecisionHistory().filter(function (item) {
      return item.id !== recordId;
    });
    return saveDecisionHistory(history);
  }

  function loadApiSettings() {
    const defaults = {
      mode: "auto",
      customApiKey: "",
      customProxyUrl: ""
    };
    try {
      const raw = safeGetItem(KEYS.API_CONFIG);
      if (!raw) return defaults;
      return Object.assign({}, defaults, JSON.parse(raw));
    } catch (_e) {
      return defaults;
    }
  }

  function saveApiSettings(settings) {
    safeSetItem(KEYS.API_CONFIG, JSON.stringify(settings));
    return settings;
  }

  TwoMe.storage = {
    TRAIT_DIMENSIONS: TRAIT_DIMENSIONS,
    uid: uid,
    getTierIndex: getTierIndex,
    getTierLabel: getTierLabel,
    deriveArchetypeSummary: deriveArchetypeSummary,
    deriveSliderTags: deriveSliderTags,
    describeSliderValue: describeSliderValue,
    loadProfile: loadProfile,
    saveProfile: saveProfile,
    updateProfileSliders: updateProfileSliders,
    mergeInferredTags: mergeInferredTags,
    addCustomTag: addCustomTag,
    editCharacterTag: editCharacterTag,
    deleteCharacterTag: deleteCharacterTag,
    loadDecisionHistory: loadDecisionHistory,
    commitDecisionChoice: commitDecisionChoice,
    completeRealityCheck: completeRealityCheck,
    removeDecisionRecord: removeDecisionRecord,
    loadApiSettings: loadApiSettings,
    saveApiSettings: saveApiSettings
  };
})(window);
