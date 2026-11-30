/**
 * TwoMe — İnteraktiv Qovşaq (Node-Based Tree) Xəritəsi və Metrikalar (treeRenderer.js)
 */
(function (global) {
  "use strict";

  const TwoMe = (global.TwoMe = global.TwoMe || {});

  const HORIZONS = [
    { key: "d1", label: "1 Gün" },
    { key: "m1", label: "1 Ay" },
    { key: "y1", label: "1 İl" }
  ];

  const METRIC_DEFS = [
    { key: "stress", label: "Stress səviyyəsi" },
    { key: "financial", label: "Maddi təsir / Qazanc potensialı" },
    { key: "regret", label: "Peşmanlıq riski" },
    { key: "reversibility", label: "Geri dönüş imkanı" }
  ];

  const SCENARIO_TITLES = {
    realistic: "Realist ssenari",
    best: "Ən yaxşı ssenari",
    worst: "Riskli ssenari"
  };

  function galaxyName(branch) {
    return branch === "B" ? "Macellan" : "Andromeda";
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function truncateText(str, len) {
    const limit = len || 44;
    const s = String(str || "").trim();
    return s.length <= limit ? s : s.slice(0, limit - 1).trim() + "…";
  }

  function renderNodeDetail(detailEl, nodeId, scenarioData) {
    if (!detailEl) return;
    const parts = String(nodeId || "A-y1").split("-");
    const branch = parts[0];
    const horizonKey = parts[1];
    const branchData = branch === "B" ? scenarioData.pathB : scenarioData.pathA;
    const node = (branchData && branchData[horizonKey]) || scenarioData.pathA.y1;
    const foundH = HORIZONS.find(function (h) {
      return h.key === horizonKey;
    });
    const horizonLabel = foundH ? foundH.label : "1 İl";
    const badgeClass = branch === "B" ? "badge-b" : "badge-a";

    detailEl.innerHTML =
      "<div>" +
      '<span class="universe-badge ' +
      badgeClass +
      '" style="margin-bottom:6px">' +
      esc(galaxyName(branch)) +
      " · " +
      esc(horizonLabel) +
      "</span>" +
      '<div class="detail-col-label">Gündəlik Reallıq</div>' +
      '<p class="detail-col-text">' +
      esc(node.dailyReality) +
      "</p>" +
      "</div>" +
      "<div>" +
      '<div class="detail-col-label">Emosional Vəziyyət</div>' +
      '<p class="detail-col-text">' +
      esc(node.emotionalState) +
      "</p>" +
      "</div>" +
      "<div>" +
      '<div class="detail-col-label">Kritik Dönüş Nöqtəsi</div>' +
      '<p class="detail-col-text">' +
      esc(node.turningPoint) +
      "</p>" +
      "</div>";
  }

  function renderMetricsComparison(metricsEl, metrics) {
    if (!metricsEl || !metrics) return;

    metricsEl.innerHTML = METRIC_DEFS.map(function (def) {
      const m = metrics[def.key] || {};
      const valA = m.a != null ? m.a : 50;
      const valB = m.b != null ? m.b : 50;
      return (
        '<div class="metric-item">' +
        '<div class="metric-head">' +
        "<span>" +
        esc(def.label) +
        "</span>" +
        '<div class="metric-scores">' +
        '<span class="score-a">Andromeda: ' +
        valA +
        "%</span>" +
        '<span class="score-b">Macellan: ' +
        valB +
        "%</span>" +
        "</div>" +
        "</div>" +
        '<div class="dual-bars">' +
        '<div class="bar-track" title="Andromeda: ' +
        valA +
        '%"><div class="bar-fill fill-a" style="width: ' +
        valA +
        '%"></div></div>' +
        '<div class="bar-track" title="Macellan: ' +
        valB +
        '%"><div class="bar-fill fill-b" style="width: ' +
        valB +
        '%"></div></div>' +
        "</div>" +
        "</div>"
      );
    }).join("");
  }

  function drawTreeConnectors(canvasEl, svgEl) {
    if (!canvasEl || !svgEl) return;

    const originEl = canvasEl.querySelector("#treeOriginNode");
    if (!originEl) return;

    const canvasRect = canvasEl.getBoundingClientRect();
    const width = Math.max(canvasEl.scrollWidth, canvasRect.width);
    const height = Math.max(canvasEl.scrollHeight, canvasRect.height);

    if (width <= 0 || height <= 0) return;

    svgEl.setAttribute("viewBox", "0 0 " + width + " " + height);
    svgEl.setAttribute("width", String(width));
    svgEl.setAttribute("height", String(height));

    function anchor(el, side) {
      const r = el.getBoundingClientRect();
      const x = side === "right" ? r.right - canvasRect.left : r.left - canvasRect.left;
      const y = r.top - canvasRect.top + r.height / 2;
      return { x: x, y: y };
    }

    function curvePath(p1, p2) {
      const dx = Math.max(28, (p2.x - p1.x) * 0.48);
      return (
        "M " +
        p1.x.toFixed(1) +
        " " +
        p1.y.toFixed(1) +
        " C " +
        (p1.x + dx).toFixed(1) +
        " " +
        p1.y.toFixed(1) +
        ", " +
        (p2.x - dx).toFixed(1) +
        " " +
        p2.y.toFixed(1) +
        ", " +
        p2.x.toFixed(1) +
        " " +
        p2.y.toFixed(1)
      );
    }

    const paths = [];
    const dots = [];
    const originRight = anchor(originEl, "right");

    ["A", "B"].forEach(function (branch) {
      const cls = branch === "A" ? "svg-connector-a" : "svg-connector-b";
      const fill = branch === "A" ? "#6d8bff" : "#fb923c";

      const d1El = canvasEl.querySelector("#treeNode-" + branch + "-d1");
      const m1El = canvasEl.querySelector("#treeNode-" + branch + "-m1");
      const y1El = canvasEl.querySelector("#treeNode-" + branch + "-y1");

      if (d1El) {
        const pEnd1 = anchor(d1El, "left");
        paths.push('<path class="' + cls + '" d="' + curvePath(originRight, pEnd1) + '" />');
        dots.push('<circle cx="' + pEnd1.x.toFixed(1) + '" cy="' + pEnd1.y.toFixed(1) + '" r="3.5" fill="' + fill + '" />');
      }
      if (d1El && m1El) {
        const pStart2 = anchor(d1El, "right");
        const pEnd2 = anchor(m1El, "left");
        paths.push('<path class="' + cls + '" d="' + curvePath(pStart2, pEnd2) + '" />');
        dots.push('<circle cx="' + pEnd2.x.toFixed(1) + '" cy="' + pEnd2.y.toFixed(1) + '" r="3.5" fill="' + fill + '" />');
      }
      if (m1El && y1El) {
        const pStart3 = anchor(m1El, "right");
        const pEnd3 = anchor(y1El, "left");
        paths.push('<path class="' + cls + '" d="' + curvePath(pStart3, pEnd3) + '" />');
        dots.push('<circle cx="' + pEnd3.x.toFixed(1) + '" cy="' + pEnd3.y.toFixed(1) + '" r="3.5" fill="' + fill + '" />');
      }
    });

    svgEl.innerHTML =
      "<defs>" +
      '<linearGradient id="gradA" x1="0%" y1="0%" x2="100%" y2="0%">' +
      '<stop offset="0%" stop-color="#4F8CFF" stop-opacity="0.85" />' +
      '<stop offset="100%" stop-color="#8B5CF6" stop-opacity="0.9" />' +
      "</linearGradient>" +
      '<linearGradient id="gradB" x1="0%" y1="0%" x2="100%" y2="0%">' +
      '<stop offset="0%" stop-color="#F59E0B" stop-opacity="0.85" />' +
      '<stop offset="100%" stop-color="#FB7185" stop-opacity="0.9" />' +
      "</linearGradient>" +
      "</defs>" +
      '<circle cx="' +
      originRight.x.toFixed(1) +
      '" cy="' +
      originRight.y.toFixed(1) +
      '" r="4.5" fill="#c4b5fd" />' +
      paths.join("") +
      dots.join("");
  }

  function renderUniverseTree(opts) {
    const containerEl = opts.containerEl;
    const scenarioData = opts.scenarioData;
    if (!containerEl || !scenarioData) return;

    const activeId = opts.selectedNodeId || "A-y1";

    function renderBranchRow(branchLetter, branchObj) {
      const cls = branchLetter === "A" ? "node-a" : "node-b";
      const gName = galaxyName(branchLetter);
      return (
        '<div class="branch-row" data-branch="' +
        branchLetter +
        '">' +
        HORIZONS.map(function (h) {
          const id = branchLetter + "-" + h.key;
          const node = branchObj[h.key];
          const isSelected = id === activeId;
          return (
            '<button type="button" class="timeline-node ' +
            cls +
            (isSelected ? " selected" : "") +
            '" data-node-id="' +
            id +
            '" id="treeNode-' +
            id +
            '">' +
            '<div class="node-top-meta">' +
            '<span class="horizon-pill">' +
            gName +
            " · " +
            h.label +
            "</span>" +
            '<span class="node-mood">' +
            esc(node.mood) +
            "</span>" +
            "</div>" +
            '<h3 class="node-headline">' +
            esc(node.headline) +
            "</h3>" +
            '<p class="node-summary">' +
            esc(node.summary) +
            "</p>" +
            "</button>"
          );
        }).join("") +
        "</div>"
      );
    }

    containerEl.innerHTML =
      '<div class="origin-node-card" id="treeOriginNode">' +
      '<div class="origin-kicker">İndiki An</div>' +
      '<div class="origin-title">' +
      esc(truncateText(opts.decision.topic, 56)) +
      "</div>" +
      '<div class="origin-sub">' +
      esc(SCENARIO_TITLES[opts.scenarioKey] || "Realist") +
      "</div>" +
      "</div>" +
      '<div class="branches-stack">' +
      renderBranchRow("A", scenarioData.pathA) +
      renderBranchRow("B", scenarioData.pathB) +
      "</div>";

    containerEl.querySelectorAll("[data-node-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const nextId = btn.getAttribute("data-node-id");
        if (opts.onSelectNode) opts.onSelectNode(nextId);
      });
    });

    renderNodeDetail(opts.detailEl, activeId, scenarioData);
    renderMetricsComparison(opts.metricsEl, scenarioData.metrics);

    if (opts.synthesisEl) {
      opts.synthesisEl.textContent = scenarioData.synthesis || "";
    }
    if (opts.scenarioBadgeEl) {
      opts.scenarioBadgeEl.textContent = SCENARIO_TITLES[opts.scenarioKey] || "Realist ssenari";
    }

    requestAnimationFrame(function () {
      drawTreeConnectors(containerEl.parentElement, opts.svgEl);
    });
  }

  TwoMe.treeRenderer = {
    renderUniverseTree: renderUniverseTree,
    drawTreeConnectors: drawTreeConnectors
  };
})(window);
