/**
 * TwoMe — Paralel Universe Əsas Tətbiq İdarəedicisi (app.js)
 * 8 ölçülü xarakter şkalası (56 alt-kateqoriya), Andromeda & Macellan yolları ilə işləyir.
 */
(function (global) {
  "use strict";

  const TwoMe = (global.TwoMe = global.TwoMe || {});

  const PRESET_DILEMMAS = {
    startup: {
      topic: "Hazırkı stabil korporativ işimdə qalmaq, yoxsa öz texnoloji startapımı qurmaq?",
      optionA: "Şirkətdə baş mütəxəssis kimi sabit maaşla davam etmək və maliyyə təhlükəsizliyini qorumaq",
      optionB: "İşdən ayrılıb 6 aylıq şəxsi yığımla tam fokus öz süni intellekt məhsulumu qurmaq",
      context: {
        budget: "Orta balans",
        timeLimit: "1 ay ərzində",
        riskLevel: "Yüksək risk",
        priority: "İnkişaf"
      }
    },
    abroad: {
      topic: "Avropada iş/təhsil təklifini qəbul edib köçmək, yoxsa Bakıda yüksələn karyeramı davam etdirmək?",
      optionA: "Bakıda ailəmə və sosial çevrəmə yaxın qalıb rəhbər vəzifəyə yüksəlmək",
      optionB: "Yeni ölkəyə köçüb sıfırdan beynəlxalq bazarda karyera və həyat qurmaq",
      context: {
        budget: "Orta balans",
        timeLimit: "1 ay ərzində",
        riskLevel: "Orta risk",
        priority: "İnkişaf"
      }
    },
    invest: {
      topic: "Topladığım vəsaitlə ipoteka ilə mənzil almaq, yoxsa gəlirli kiçik biznesə yatırmaq?",
      optionA: "İlkin ödəniş edib daşınmaz əmlak almaq və uzunmüddətli sabit aktiv yaratmaq",
      optionB: "Vəsaiti dövriyyəsi yüksək xidmət/ticarət işinə yatırıb nağd pul axınını böyütmək",
      context: {
        budget: "Sıx büdcə",
        timeLimit: "3 ay+",
        riskLevel: "Orta risk",
        priority: "Pul"
      }
    }
  };

  const appState = {
    currentStep: 1,
    maxUnlockedStep: 2,
    profile: TwoMe.storage.loadProfile(),
    decision: {
      topic: "",
      optionA: "",
      optionB: "",
      context: {
        budget: "Orta balans",
        timeLimit: "1 ay ərzində",
        riskLevel: "Orta risk",
        priority: "İnkişaf"
      }
    },
    preQuestions: {
      question1: "",
      hints1: [],
      question2: "",
      hints2: []
    },
    answers: {
      a1: "",
      a2: ""
    },
    universeData: null,
    activeScenario: "realistic",
    selectedNodeId: "A-y1",
    chatTone: "blunt",
    chatA: [],
    chatB: [],
    chatBusy: false,
    committedChoice: null,
    editingTagId: null,
    toastTimer: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function on(id, eventName, handler) {
    const el = $(id);
    if (el) el.addEventListener(eventName, handler);
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const box = $("toastBox");
    if (!box) return;
    clearTimeout(appState.toastTimer);
    box.textContent = msg;
    box.hidden = false;
    appState.toastTimer = setTimeout(function () {
      box.hidden = true;
    }, 3000);
  }

  function formatDateAz(ts) {
    const d = new Date(ts);
    const months = ["Yan", "Fev", "Mar", "Apr", "May", "İyn", "İyl", "Avq", "Sen", "Okt", "Noy", "Dek"];
    return d.getDate() + " " + months[d.getMonth()] + " " + d.getFullYear();
  }

  function daysRemaining(dueTs) {
    const diff = dueTs - Date.now();
    return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
  }

  /* ==========================================================================
     NAVİQASİYA
     ========================================================================== */
  function syncStepPillsUI() {
    document.querySelectorAll(".step-pill").forEach(function (pill) {
      const s = Number(pill.dataset.step);
      pill.classList.toggle("active", s === appState.currentStep);
      pill.classList.toggle("locked", s > appState.maxUnlockedStep);
    });
  }

  function goToStep(stepNum) {
    if (stepNum < 1 || stepNum > 6) return;
    if (stepNum > appState.maxUnlockedStep) {
      if (appState.maxUnlockedStep < 3) {
        showToast("Əvvəlcə Qərar bölməsində mövzunu, Andromeda və Macellan yollarını daxil edin.");
      } else {
        showToast("Xəritə və çatı açmaq üçün 2 sualı cavablandırın.");
      }
      return;
    }

    appState.currentStep = stepNum;

    for (let i = 1; i <= 6; i += 1) {
      const view = $("stepView-" + i);
      if (view) view.hidden = i !== stepNum;
    }

    syncStepPillsUI();

    try {
      global.scrollTo({ top: 0, behavior: "smooth" });
    } catch (_e) {
      global.scrollTo(0, 0);
    }

    if (stepNum === 4 && appState.universeData) {
      renderMapStep();
    }
    if (stepNum === 6) {
      renderStep6View();
    }
  }

  function unlockUpTo(stepNum) {
    if (stepNum > appState.maxUnlockedStep) {
      appState.maxUnlockedStep = stepNum;
    }
    syncStepPillsUI();
  }

  /* ==========================================================================
     1. TANIMA: 8 ÖLÇÜLÜ ŞKALA VƏ HƏRƏKƏT ETDİRDİKCƏ DƏYİŞƏN 7 KATEQORİYA
     ========================================================================== */
  function buildOnboardingSlidersDOM() {
    const grid = $("slidersGridContainer");
    if (!grid) return;

    const sliders = appState.profile.sliders || {};

    grid.innerHTML = TwoMe.storage.TRAIT_DIMENSIONS.map(function (dim) {
      const val = sliders[dim.key] != null ? sliders[dim.key] : dim.defaultValue;
      const activeTier = TwoMe.storage.getTierIndex(val);

      const tierChipsHtml = dim.tiers
        .map(function (tierLabel, idx) {
          const snapValue = Math.round((idx / 6) * 100);
          return (
            '<button type="button" class="tier-chip' +
            (idx === activeTier ? " active" : "") +
            '" data-dim-key="' +
            dim.key +
            '" data-tier-idx="' +
            idx +
            '" data-snap-val="' +
            snapValue +
            '">' +
            esc(tierLabel) +
            "</button>"
          );
        })
        .join("");

      return (
        '<div class="trait-slider-block" data-slider-card="' +
        dim.key +
        '">' +
        '<div class="trait-poles">' +
        '<span class="pole-left">' +
        esc(dim.leftLabel) +
        "</span>" +
        '<span class="trait-live-value" id="liveVal-' +
        dim.key +
        '">' +
        esc(TwoMe.storage.describeSliderValue(dim.key, val)) +
        "</span>" +
        '<span class="pole-right">' +
        esc(dim.rightLabel) +
        "</span>" +
        "</div>" +
        '<input type="range" min="0" max="100" value="' +
        val +
        '" class="trait-range" id="slider-' +
        dim.key +
        '" data-slider-key="' +
        dim.key +
        '" aria-label="' +
        esc(dim.shortTitle) +
        '" />' +
        '<div class="tier-spectrum-row" id="spectrum-' +
        dim.key +
        '">' +
        tierChipsHtml +
        "</div>" +
        "</div>"
      );
    }).join("");

    // Hər slayder üçün canlı yeniləmə
    grid.querySelectorAll(".trait-range").forEach(function (rangeEl) {
      rangeEl.addEventListener("input", refreshOnboardingLivePreview);
      rangeEl.addEventListener("change", refreshOnboardingLivePreview);
    });

    // Kateqoriya çipinə kliklədikdə slayderi həmin dərəcəyə gətir
    grid.addEventListener("click", function (e) {
      const chip = e.target.closest(".tier-chip");
      if (!chip) return;
      const key = chip.dataset.dimKey;
      const snapVal = Number(chip.dataset.snapVal);
      const input = $("slider-" + key);
      if (input) {
        input.value = snapVal;
        refreshOnboardingLivePreview();
      }
    });

    refreshOnboardingLivePreview();
  }

  function readCurrentSliderInputs() {
    const out = {};
    TwoMe.storage.TRAIT_DIMENSIONS.forEach(function (dim) {
      const el = $("slider-" + dim.key);
      out[dim.key] = el ? Number(el.value) : dim.defaultValue;
    });
    return out;
  }

  function refreshOnboardingLivePreview() {
    const sliders = readCurrentSliderInputs();

    TwoMe.storage.TRAIT_DIMENSIONS.forEach(function (dim) {
      const val = sliders[dim.key];
      const liveBadge = $("liveVal-" + dim.key);
      if (liveBadge) {
        liveBadge.textContent = TwoMe.storage.describeSliderValue(dim.key, val);
      }

      const activeTier = TwoMe.storage.getTierIndex(val);
      const spectrumEl = $("spectrum-" + dim.key);
      if (spectrumEl) {
        spectrumEl.querySelectorAll(".tier-chip").forEach(function (chip) {
          chip.classList.toggle("active", Number(chip.dataset.tierIdx) === activeTier);
        });
      }
    });

    const archBanner = $("onboardingArchetypeBanner");
    if (archBanner) {
      archBanner.textContent = "🧭 Qərar Arxetipin: " + TwoMe.storage.deriveArchetypeSummary(sliders);
    }

    const previewTags = TwoMe.storage.deriveSliderTags(sliders);
    const wrap = $("onboardingPreviewTags");
    if (wrap) {
      wrap.innerHTML = previewTags
        .map(function (t) {
          return '<span class="trait-tag">' + esc(t) + "</span>";
        })
        .join("");
    }
  }

  function syncOnboardingSlidersUI() {
    const sliders = appState.profile.sliders || {};
    TwoMe.storage.TRAIT_DIMENSIONS.forEach(function (dim) {
      const el = $("slider-" + dim.key);
      if (el && sliders[dim.key] != null) {
        el.value = sliders[dim.key];
      }
    });
    refreshOnboardingLivePreview();
  }

  /* ==========================================================================
     2. QƏRAR GİRİŞİ VƏ KONTEKST FİLTERİ
     ========================================================================== */
  function applyPresetDilemma(key) {
    const preset = PRESET_DILEMMAS[key];
    if (!preset) return;

    $("decisionTopicInput").value = preset.topic;
    $("optionAInput").value = preset.optionA;
    $("optionBInput").value = preset.optionB;
    appState.decision.context = Object.assign({}, preset.context);

    document.querySelectorAll(".pill-toggle-group").forEach(function (group) {
      const filterKey = group.dataset.filter;
      const targetVal = appState.decision.context[filterKey];
      group.querySelectorAll(".filter-pill").forEach(function (btn) {
        btn.classList.toggle("active", btn.dataset.val === targetVal);
      });
    });

    showToast("Nümunə qərar dolduruldu — «Davam Et» düyməsini sıxa bilərsiniz");
  }

  /* ==========================================================================
     3. QƏRAR ÖNCƏSİ 2 AĞILLI SUAL
     ========================================================================== */
  async function triggerStep3Questions() {
    const topicEl = $("decisionTopicInput");
    const optAEl = $("optionAInput");
    const optBEl = $("optionBInput");

    const topic = topicEl.value.trim();
    const optionA = optAEl.value.trim();
    const optionB = optBEl.value.trim();

    if (!topic) {
      topicEl.focus();
      showToast("Zəhmət olmasa qərar mövzusunu daxil edin (və ya yuxarıdan «Nümunə yüklə» seçin).");
      return;
    }
    if (!optionA) {
      optAEl.focus();
      showToast("Zəhmət olmasa Andromeda yolunu yazın.");
      return;
    }
    if (!optionB) {
      optBEl.focus();
      showToast("Zəhmət olmasa Macellan yolunu yazın.");
      return;
    }

    appState.decision.topic = topic;
    appState.decision.optionA = optionA;
    appState.decision.optionB = optionB;

    unlockUpTo(3);
    goToStep(3);

    $("questionsLoadingBox").hidden = false;
    $("preQuestionsForm").hidden = true;

    $("step3RecapBar").innerHTML =
      '<span><strong style="color:#93c5fd">🌌 Andromeda:</strong> ' +
      esc(optionA) +
      "</span><span>·</span>" +
      '<span><strong style="color:#fdba74">✨ Macellan:</strong> ' +
      esc(optionB) +
      "</span>";

    const result = await TwoMe.aiService.fetchPreDecisionQuestions({
      topic: topic,
      optionA: optionA,
      optionB: optionB,
      context: appState.decision.context,
      profile: appState.profile
    });

    appState.preQuestions = result;

    $("question1Text").textContent = result.question1;
    $("question2Text").textContent = result.question2;

    function renderHints(rowEl, hints, targetTextareaId) {
      rowEl.innerHTML = (hints || [])
        .map(function (h) {
          return '<button type="button" class="hint-chip" data-hint="' + esc(h) + '">' + esc(h) + "</button>";
        })
        .join("");
      rowEl.querySelectorAll(".hint-chip").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const input = $(targetTextareaId);
          input.value = btn.dataset.hint;
          input.focus();
        });
      });
    }

    renderHints($("q1HintsRow"), result.hints1, "answer1Input");
    renderHints($("q2HintsRow"), result.hints2, "answer2Input");

    $("questionsLoadingBox").hidden = true;
    $("preQuestionsForm").hidden = false;
  }

  /* ==========================================================================
     4. PARALEL UNIVERSE XƏRİTƏSİ VƏ SSENARİ KEÇİDİ
     ========================================================================== */
  async function triggerStep4Simulation() {
    const a1El = $("answer1Input");
    const a2El = $("answer2Input");
    const a1 = a1El.value.trim();
    const a2 = a2El.value.trim();

    if (!a1) {
      a1El.focus();
      showToast("1-ci suala qısa cavab yazın və ya üstündəki hazır ipucuya klikləyin.");
      return;
    }
    if (!a2) {
      a2El.focus();
      showToast("2-ci suala qısa cavab yazın və ya üstündəki hazır ipucuya klikləyin.");
      return;
    }

    appState.answers = { a1: a1, a2: a2 };
    appState.committedChoice = null;
    $("commitmentSuccessBanner").hidden = true;

    unlockUpTo(6);
    goToStep(4);

    $("universeLoadingBox").hidden = false;
    $("universeMapContent").hidden = true;

    const loadingSteps = [
      "8 ölçülü xarakter şkalan və cavabların analiz edilir...",
      "Andromeda və Macellan üzrə 1 Gün · 1 Ay · 1 İl budaqları qurulur...",
      "Realist, Ən yaxşı və Riskli ssenari metrikaları hesablanır..."
    ];
    let stepIdx = 0;
    const stepTimer = setInterval(function () {
      stepIdx = (stepIdx + 1) % loadingSteps.length;
      if ($("universeLoadingStep")) {
        $("universeLoadingStep").textContent = loadingSteps[stepIdx];
      }
    }, 1100);

    const data = await TwoMe.aiService.fetchParallelUniverse({
      topic: appState.decision.topic,
      optionA: appState.decision.optionA,
      optionB: appState.decision.optionB,
      context: appState.decision.context,
      questions: appState.preQuestions,
      answers: appState.answers,
      profile: appState.profile
    });

    clearInterval(stepTimer);
    appState.universeData = data;
    appState.activeScenario = "realistic";
    appState.selectedNodeId = "A-y1";

    if (Array.isArray(data.inferredTags) && data.inferredTags.length > 0) {
      appState.profile = TwoMe.storage.mergeInferredTags(data.inferredTags);
      refreshAllProfileViews();
    }

    appState.chatA = [
      {
        role: "assistant",
        text: (data.openingMessages && data.openingMessages.a) || "Salam, mən 1 il sonrakı Andromeda yolundakı özünəm."
      }
    ];
    appState.chatB = [
      {
        role: "assistant",
        text: (data.openingMessages && data.openingMessages.b) || "Salam, mən 1 il sonrakı Macellan yolundakı özünəm."
      }
    ];
    renderChatStreams();

    $("universeLoadingBox").hidden = true;
    $("universeMapContent").hidden = false;
    renderMapStep();
  }

  function renderMapStep() {
    if (!appState.universeData) return;

    $("legendNameA").textContent = appState.decision.optionA;
    $("legendNameB").textContent = appState.decision.optionB;

    document.querySelectorAll(".scenario-btn").forEach(function (btn) {
      const isAct = btn.dataset.scenario === appState.activeScenario;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", isAct ? "true" : "false");
    });

    const scenarioData = appState.universeData.scenarios[appState.activeScenario];

    TwoMe.treeRenderer.renderUniverseTree({
      containerEl: $("treeNodesLayout"),
      svgEl: $("treeSvgLayer"),
      detailEl: $("nodeDetailPanel"),
      metricsEl: $("metricsBarsContainer"),
      synthesisEl: $("scenarioSynthesisText"),
      scenarioBadgeEl: $("metricsScenarioBadge"),
      decision: appState.decision,
      scenarioKey: appState.activeScenario,
      scenarioData: scenarioData,
      selectedNodeId: appState.selectedNodeId,
      onSelectNode: function (nodeId) {
        appState.selectedNodeId = nodeId;
        renderMapStep();
      }
    });

    $("mapInferredTags").innerHTML = appState.profile.characterTags
      .slice(0, 8)
      .map(function (t) {
        return '<span class="trait-tag">' + esc(t.label) + "</span>";
      })
      .join("");
  }

  /* ==========================================================================
     5. "GƏLƏCƏKDƏKİ İKİ SƏN" ÇATI
     ========================================================================== */
  function renderChatStreams() {
    $("chatSubtitleA").textContent = appState.decision.optionA || "Andromeda yolu";
    $("chatSubtitleB").textContent = appState.decision.optionB || "Macellan yolu";

    function renderMessages(containerId, list, selfClass) {
      const el = $(containerId);
      if (!el) return;
      el.innerHTML = list
        .map(function (m) {
          const cls = m.role === "user" ? "from-user" : selfClass;
          return '<div class="chat-bubble ' + cls + '">' + esc(m.text) + "</div>";
        })
        .join("");
      el.scrollTop = el.scrollHeight;
    }

    renderMessages("chatMessagesA", appState.chatA, "from-self-a");
    renderMessages("chatMessagesB", appState.chatB, "from-self-b");
  }

  async function handleFutureChatSend(customQuestion) {
    if (appState.chatBusy || !appState.universeData) return;

    const inputEl = $("futureChatInput");
    const text = (customQuestion != null ? customQuestion : inputEl.value).trim();
    if (!text) {
      inputEl.focus();
      showToast("Gələcəkdəki özünüzə göndərmək üçün sual yazın və ya hazır suala klikləyin.");
      return;
    }

    if (customQuestion == null) inputEl.value = "";
    const target = $("chatTargetSelect").value;

    appState.chatBusy = true;
    $("sendChatBtn").disabled = true;

    async function askBranch(branch) {
      const arr = branch === "A" ? appState.chatA : appState.chatB;
      const historySnapshot = arr.slice();
      arr.push({ role: "user", text: text });
      arr.push({ role: "assistant", text: "Yazır..." });
      renderChatStreams();

      const reply = await TwoMe.aiService.fetchFutureSelfReply({
        branch: branch,
        tone: appState.chatTone,
        message: text,
        decision: appState.decision,
        universeData: appState.universeData,
        profile: appState.profile,
        chatHistory: historySnapshot
      });

      arr[arr.length - 1] = { role: "assistant", text: reply };
      renderChatStreams();
    }

    try {
      const tasks = [];
      if (target === "both" || target === "A") tasks.push(askBranch("A"));
      if (target === "both" || target === "B") tasks.push(askBranch("B"));
      await Promise.all(tasks);
    } finally {
      appState.chatBusy = false;
      $("sendChatBtn").disabled = false;
      inputEl.focus();
    }
  }

  /* ==========================================================================
     6. REALLIQ YOXLAMASI VƏ DİNAMİK PROFİL
     ========================================================================== */
  function renderStep6View() {
    $("commitTitleA").textContent = "Andromeda Yolu";
    $("commitDescA").textContent = appState.decision.optionA || "—";
    $("commitTitleB").textContent = "Macellan Yolu";
    $("commitDescB").textContent = appState.decision.optionB || "—";

    $("commitCardA").classList.toggle("chosen", appState.committedChoice === "A");
    $("commitCardB").classList.toggle("chosen", appState.committedChoice === "B");

    refreshAllProfileViews();
  }

  function handleChooseRealPath(chosenPath) {
    if (!appState.decision.topic) {
      showToast("Əvvəlcə qərar simulyasiyasını başladın.");
      return;
    }
    appState.committedChoice = chosenPath;
    const galaxy = chosenPath === "A" ? "Andromeda" : "Macellan";

    const record = TwoMe.storage.commitDecisionChoice({
      topic: appState.decision.topic,
      optionA: appState.decision.optionA,
      optionB: appState.decision.optionB,
      chosenPath: chosenPath,
      context: appState.decision.context
    });

    appState.profile = TwoMe.storage.mergeInferredTags([
      chosenPath === "A" ? "Andromeda sabitliyinə üstünlük verən" : "Macellan cəsarəti seçən"
    ]);

    const banner = $("commitmentSuccessBanner");
    banner.hidden = false;
    banner.innerHTML =
      "<strong>Seçiminiz qeydə alındı (" +
      esc(galaxy) +
      ")!</strong> Qərar tarixçəyə əlavə olundu. <strong>" +
      esc(formatDateAz(record.realityCheckDueAt)) +
      "</strong> tarixində (14 gün sonra) <em>Reallıq Yoxlaması</em> aktivləşəcək.";

    renderStep6View();
    showToast(galaxy + " yolu yadda saxlanıldı!");
  }

  function renderEditableTagsInto(containerEl) {
    if (!containerEl) return;
    const tags = appState.profile.characterTags || [];

    if (tags.length === 0) {
      containerEl.innerHTML =
        '<span style="color:var(--text-muted);font-size:0.82rem">Hələ heç bir xarakter teqi yoxdur. Aşağıdan əlavə edin.</span>';
      return;
    }

    containerEl.innerHTML = tags
      .map(function (tag) {
        if (appState.editingTagId === tag.id) {
          return (
            '<span class="editable-tag">' +
            '<input type="text" class="tag-inline-input" data-edit-input="' +
            esc(tag.id) +
            '" value="' +
            esc(tag.label) +
            '" maxlength="42" style="background:transparent;border:none;border-bottom:1px solid #fff;color:#fff;width:140px;outline:none;font-size:0.79rem" />' +
            '<button type="button" class="tag-icon-btn" data-save-tag="' +
            esc(tag.id) +
            '" title="Yadda saxla">✓</button>' +
            "</span>"
          );
        }

        return (
          '<span class="editable-tag">' +
          "<span>" +
          esc(tag.label) +
          "</span>" +
          '<button type="button" class="tag-icon-btn" data-start-edit="' +
          esc(tag.id) +
          '" title="Redaktə et" aria-label="Redaktə et">✎</button>' +
          '<button type="button" class="tag-icon-btn" data-del-tag="' +
          esc(tag.id) +
          '" title="Sil" aria-label="Sil">✕</button>' +
          "</span>"
        );
      })
      .join("");

    const activeInput = containerEl.querySelector("[data-edit-input]");
    if (activeInput) {
      activeInput.focus();
      activeInput.select();
      activeInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          appState.profile = TwoMe.storage.editCharacterTag(
            activeInput.dataset.editInput,
            activeInput.value
          );
          appState.editingTagId = null;
          refreshAllProfileViews();
        } else if (e.key === "Escape") {
          appState.editingTagId = null;
          refreshAllProfileViews();
        }
      });
    }
  }

  function renderHistoryListInto(containerEl) {
    if (!containerEl) return;
    const history = TwoMe.storage.loadDecisionHistory();

    if (history.length === 0) {
      containerEl.innerHTML =
        '<div style="padding:16px;text-align:center;color:var(--text-muted);font-size:0.83rem;border:1px dashed var(--border-subtle);border-radius:12px">' +
        'Hələ təsdiqlənmiş qərar yoxdur. "Bu yolu seçdim" düyməsini sıxdıqda bura düşəcək.' +
        "</div>";
      return;
    }

    containerEl.innerHTML = history
      .map(function (item) {
        const rem = daysRemaining(item.realityCheckDueAt);
        const isChecked = item.realityStatus === "checked";
        const gLabel = item.chosenGalaxy || (item.chosenPath === "A" ? "Andromeda" : "Macellan");
        const badgeHtml = isChecked
          ? '<span class="reality-badge checked">✓ Yoxlanıldı: ' + esc(item.realityOutcome) + "</span>"
          : '<span class="reality-badge">⏳ Reallıq Yoxlaması: ' + rem + " gün qalıb</span>";

        const actionBtns = !isChecked
          ? '<button type="button" class="text-link-btn" data-check-ok="' +
            esc(item.id) +
            '">✓ Doğrultdu</button>' +
            '<button type="button" class="text-link-btn" style="color:#fdba74" data-check-diff="' +
            esc(item.id) +
            '">↺ Fərqli çıxdı</button>'
          : "";

        return (
          '<div class="history-record">' +
          '<div class="history-record-top">' +
          '<span class="history-topic">' +
          esc(item.topic) +
          "</span>" +
          badgeHtml +
          "</div>" +
          '<div class="history-chosen-line">Seçilən yol: <strong>' +
          esc(gLabel) +
          "</strong> — " +
          esc(item.chosenText) +
          "</div>" +
          '<div class="history-record-actions">' +
          "<span>Seçildi: " +
          esc(formatDateAz(item.createdAt)) +
          "</span>" +
          '<div style="display:flex;gap:8px;align-items:center">' +
          actionBtns +
          '<button type="button" class="tag-icon-btn" data-remove-rec="' +
          esc(item.id) +
          '" title="Tarixçədən sil">✕</button>' +
          "</div>" +
          "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  function refreshAllProfileViews() {
    appState.profile = TwoMe.storage.loadProfile();
    if ($("profileTagCountBadge")) {
      $("profileTagCountBadge").textContent = String(appState.profile.characterTags.length);
    }

    renderEditableTagsInto($("step6TagsContainer"));
    renderEditableTagsInto($("drawerTagsContainer"));

    renderHistoryListInto($("step6HistoryList"));
    renderHistoryListInto($("drawerHistoryList"));

    const s = appState.profile.sliders || {};
    if ($("drawerTraitsSummary")) {
      $("drawerTraitsSummary").innerHTML = TwoMe.storage.TRAIT_DIMENSIONS.map(function (dim) {
        const v = s[dim.key] != null ? s[dim.key] : dim.defaultValue;
        return (
          '<div class="mini-trait-row"><span>' +
          esc(dim.shortTitle) +
          "</span><strong>" +
          esc(TwoMe.storage.describeSliderValue(dim.key, v)) +
          "</strong></div>"
        );
      }).join("");
    }
  }

  /* ==========================================================================
     MODALLAR VƏ HADİSƏLƏR
     ========================================================================== */
  function updateEngineStatusUI() {
    const status = TwoMe.aiService.getActiveEngineStatus();
    const notice = $("serverKeyNotice");
    if (notice) {
      notice.hidden = false;
      if (status.serverCapability && status.serverCapability.hasServerKey) {
        notice.textContent =
          "✓ Lokal serverdə Gemini API açarı aktivdir. Əlavə açar daxil etmədən birbaşa Canlı AI işləyir.";
      } else {
        notice.textContent =
          "ℹ Hazırda ağıllı Demo/Mock simulyatoru aktivdir. İstəsəniz öz Gemini və ya OpenAI açarınızı da daxil edə bilərsiniz.";
      }
    }
  }

  function openApiModal() {
    const settings = TwoMe.storage.loadApiSettings();
    $("aiModeSelect").value = settings.mode;
    $("customApiKeyInput").value = settings.customApiKey;
    $("customProxyUrlInput").value = settings.customProxyUrl;
    updateEngineStatusUI();
    $("apiModalBackdrop").hidden = false;
  }

  function closeApiModal() {
    $("apiModalBackdrop").hidden = true;
  }

  function openProfileDrawer() {
    refreshAllProfileViews();
    $("profileDrawerBackdrop").hidden = false;
    $("profileDrawer").hidden = false;
  }

  function closeProfileDrawer() {
    $("profileDrawerBackdrop").hidden = true;
    $("profileDrawer").hidden = true;
  }

  function bindAllEvents() {
    document.querySelectorAll(".step-pill").forEach(function (pill) {
      pill.addEventListener("click", function () {
        goToStep(Number(pill.dataset.step));
      });
    });

    on("brandHomeBtn", "click", function () {
      goToStep(appState.profile.onboarded ? 2 : 1);
    });

    on("saveOnboardingBtn", "click", function () {
      appState.profile = TwoMe.storage.updateProfileSliders(readCurrentSliderInputs());
      refreshAllProfileViews();
      unlockUpTo(2);
      goToStep(2);
      showToast("8 ölçülü xarakter profilin yadda saxlanıldı!");
    });

    document.querySelectorAll(".preset-chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        applyPresetDilemma(chip.dataset.preset);
      });
    });

    document.querySelectorAll(".pill-toggle-group").forEach(function (group) {
      group.addEventListener("click", function (e) {
        const btn = e.target.closest(".filter-pill");
        if (!btn) return;
        const filterKey = group.dataset.filter;
        appState.decision.context[filterKey] = btn.dataset.val;
        group.querySelectorAll(".filter-pill").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
      });
    });

    on("backToStep1Btn", "click", function () {
      syncOnboardingSlidersUI();
      goToStep(1);
    });

    on("decisionForm", "submit", function (e) {
      e.preventDefault();
      triggerStep3Questions();
    });

    on("backToStep2Btn", "click", function () {
      goToStep(2);
    });

    on("preQuestionsForm", "submit", function (e) {
      e.preventDefault();
      triggerStep4Simulation();
    });

    document.querySelectorAll(".scenario-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        appState.activeScenario = btn.dataset.scenario;
        renderMapStep();
      });
    });

    global.addEventListener("resize", function () {
      if (appState.currentStep === 4 && appState.universeData) {
        TwoMe.treeRenderer.drawTreeConnectors($("treeCanvas"), $("treeSvgLayer"));
      }
    });

    on("backToStep3Btn", "click", function () {
      goToStep(3);
    });
    on("goToFutureChatBtn", "click", function () {
      goToStep(5);
    });
    on("jumpToStep6Btn", "click", function () {
      goToStep(6);
    });

    document.querySelectorAll(".tone-pill").forEach(function (pill) {
      pill.addEventListener("click", function () {
        appState.chatTone = pill.dataset.tone;
        document.querySelectorAll(".tone-pill").forEach(function (p) {
          p.classList.toggle("active", p === pill);
        });
        showToast("Danışıq üslubu dəyişdirildi: " + pill.textContent.trim());
      });
    });

    document.querySelectorAll(".m-chat-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        $("dualChatGrid").dataset.mobileView = tab.dataset.view;
        document.querySelectorAll(".m-chat-tab").forEach(function (t) {
          t.classList.toggle("active", t === tab);
        });
      });
    });

    document.querySelectorAll(".quick-q-chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        handleFutureChatSend(chip.dataset.q);
      });
    });

    on("futureChatForm", "submit", function (e) {
      e.preventDefault();
      handleFutureChatSend(null);
    });

    on("backToStep4Btn", "click", function () {
      goToStep(4);
    });
    on("goToRealityStepBtn", "click", function () {
      goToStep(6);
    });

    document.querySelectorAll(".commit-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        handleChooseRealPath(btn.dataset.choose);
      });
    });

    on("backToStep5Btn", "click", function () {
      goToStep(5);
    });

    on("startNewDecisionBtn", "click", function () {
      $("decisionTopicInput").value = "";
      $("optionAInput").value = "";
      $("optionBInput").value = "";
      $("answer1Input").value = "";
      $("answer2Input").value = "";
      appState.maxUnlockedStep = 2;
      goToStep(2);
      $("decisionTopicInput").focus();
    });

    document.body.addEventListener("click", function (e) {
      const editBtn = e.target.closest("[data-start-edit]");
      if (editBtn) {
        appState.editingTagId = editBtn.dataset.startEdit;
        refreshAllProfileViews();
        return;
      }

      const saveBtn = e.target.closest("[data-save-tag]");
      if (saveBtn) {
        const id = saveBtn.dataset.saveTag;
        const inp = document.querySelector('[data-edit-input="' + id + '"]');
        if (inp) {
          appState.profile = TwoMe.storage.editCharacterTag(id, inp.value);
        }
        appState.editingTagId = null;
        refreshAllProfileViews();
        showToast("Xarakter teqi yeniləndi");
        return;
      }

      const delBtn = e.target.closest("[data-del-tag]");
      if (delBtn) {
        appState.profile = TwoMe.storage.deleteCharacterTag(delBtn.dataset.delTag);
        refreshAllProfileViews();
        showToast("Teq silindi");
        return;
      }

      const okBtn = e.target.closest("[data-check-ok]");
      if (okBtn) {
        TwoMe.storage.completeRealityCheck(okBtn.dataset.checkOk, "Özünü doğrultdu");
        refreshAllProfileViews();
        showToast("Reallıq yoxlaması qeydə alındı!");
        return;
      }

      const diffBtn = e.target.closest("[data-check-diff]");
      if (diffBtn) {
        TwoMe.storage.completeRealityCheck(diffBtn.dataset.checkDiff, "Gözləntidən fərqli oldu");
        refreshAllProfileViews();
        showToast("Reallıq yoxlaması qeydə alındı!");
        return;
      }

      const remBtn = e.target.closest("[data-remove-rec]");
      if (remBtn) {
        TwoMe.storage.removeDecisionRecord(remBtn.dataset.removeRec);
        refreshAllProfileViews();
        showToast("Qərar tarixçədən silindi");
      }
    });

    on("step6AddTagForm", "submit", function (e) {
      e.preventDefault();
      const inp = $("step6NewTagInput");
      if (!inp.value.trim()) return;
      appState.profile = TwoMe.storage.addCustomTag(inp.value);
      inp.value = "";
      refreshAllProfileViews();
    });

    on("drawerAddTagForm", "submit", function (e) {
      e.preventDefault();
      const inp = $("drawerNewTagInput");
      if (!inp.value.trim()) return;
      appState.profile = TwoMe.storage.addCustomTag(inp.value);
      inp.value = "";
      refreshAllProfileViews();
    });

    on("openProfileDrawerBtn", "click", openProfileDrawer);
    on("closeProfileDrawerBtn", "click", closeProfileDrawer);
    on("profileDrawerBackdrop", "click", closeProfileDrawer);

    on("recalibrateSlidersBtn", "click", function () {
      closeProfileDrawer();
      syncOnboardingSlidersUI();
      goToStep(1);
    });

    on("openApiModalBtn", "click", function () {
      closeProfileDrawer();
      openApiModal();
    });
    on("closeApiModalBtn", "click", closeApiModal);
    on("cancelApiModalBtn", "click", closeApiModal);

    on("apiSettingsForm", "submit", function (e) {
      e.preventDefault();
      TwoMe.storage.saveApiSettings({
        mode: $("aiModeSelect").value,
        customApiKey: $("customApiKeyInput").value.trim(),
        customProxyUrl: $("customProxyUrlInput").value.trim()
      });
      updateEngineStatusUI();
      closeApiModal();
      showToast("AI mühərriki tənzimləmələri yadda saxlanıldı");
    });
  }

  async function initTwoMe() {
    buildOnboardingSlidersDOM();
    bindAllEvents();
    refreshAllProfileViews();

    if (appState.profile.onboarded) {
      unlockUpTo(2);
      goToStep(2);
    } else {
      goToStep(1);
    }

    updateEngineStatusUI();
    await TwoMe.aiService.probeServerStatus();
    updateEngineStatusUI();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTwoMe);
  } else {
    initTwoMe();
  }
})(window);
