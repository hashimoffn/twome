/**
 * TwoMe — Lokal Yaddaş və Gizli Profil JSON İdarəedicisi (storage.js)
 * Həm file://, həm də http:// mühitlərində tam işləyir (yaddaş məhdudiyyəti olarsa RAM ehtiyatı var).
 */
(function (global) {
  "use strict";

  const TwoMe = (global.TwoMe = global.TwoMe || {});

  const KEYS = {
    PROFILE: "twome_hidden_profile_v2",
    HISTORY: "twome_decisions_history_v2",
    API_CONFIG: "twome_api_settings_v2"
  };

  const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
  const memoryFallback = {};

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
      // Sandboxed webview-da localStorage bağlıdırsa RAM üzərindən işləməyə davam edir
    }
  }

  function uid(prefix) {
    const p = prefix || "tm";
    return p + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function deriveSliderTags(sliders) {
    const tags = [];

    if (sliders.risk <= 35) tags.push("Təhlükəsizlik yönümlü");
    else if (sliders.risk >= 65) tags.push("Cəsarətli riskçi");
    else tags.push("Hesablanmış risk tərəfdarı");

    if (sliders.emotion <= 38) tags.push("Soyuqqanlı rasional");
    else if (sliders.emotion >= 65) tags.push("İntuitiv və empatik");
    else tags.push("Məntiq-hiss balanslı");

    if (sliders.horizon <= 38) tags.push("İndiki anın komfortunu qoruyan");
    else if (sliders.horizon >= 62) tags.push("Uzunmüddətli strateq");
    else tags.push("Orta vədəli planlaşdırıcı");

    if (sliders.social <= 38) tags.push("Müstəqil qərarverən");
    else if (sliders.social >= 65) tags.push("Sosial harmoniyanı düşünən");
    else tags.push("Seçici məsləhət alan");

    return tags;
  }

  function describeSliderValue(kind, val) {
    const v = Number(val);
    if (kind === "risk") {
      if (v < 30) return v + " · Güclü təhlükəsizlik";
      if (v <= 60) return v + " · Hesablanmış balans";
      return v + " · Yüksək risk iştahı";
    }
    if (kind === "emotion") {
      if (v < 35) return v + " · Analitik məntiq";
      if (v <= 62) return v + " · Məntiq + İntuisiya";
      return v + " · Hisslər aparıcıdır";
    }
    if (kind === "horizon") {
      if (v < 35) return v + " · İndiki rahatlıq";
      if (v <= 62) return v + " · Mərhələli keçid";
      return v + " · Gələcək qazanc fokuslu";
    }
    if (kind === "social") {
      if (v < 35) return v + " · Tam müstəqil";
      if (v <= 62) return v + " · Dinləyir, özü seçir";
      return v + " · Ətrafın rəyi önəmlidir";
    }
    return String(v);
  }

  function getDefaultProfile() {
    const defaultSliders = {
      risk: 52,
      emotion: 42,
      horizon: 68,
      social: 32
    };
    return {
      version: 2,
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
      const raw = safeGetItem(KEYS.PROFILE);
      if (!raw) return getDefaultProfile();
      const parsed = JSON.parse(raw);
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
    const nonSliderTags = profile.characterTags.filter(function (t) {
      return t.source !== "slider";
    });
    const freshSliderTags = deriveSliderTags(sliders).map(function (label) {
      return { id: uid("tag"), label: label, source: "slider" };
    });

    return saveProfile(
      Object.assign({}, profile, {
        onboarded: true,
        sliders: {
          risk: Number(sliders.risk),
          emotion: Number(sliders.emotion),
          horizon: Number(sliders.horizon),
          social: Number(sliders.social)
        },
        characterTags: freshSliderTags.concat(nonSliderTags)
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
        characterTags: profile.characterTags.concat(additions).slice(0, 14)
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
    const record = {
      id: uid("dec"),
      topic: params.topic,
      optionA: params.optionA,
      optionB: params.optionB,
      chosenPath: params.chosenPath,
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
    uid: uid,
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
