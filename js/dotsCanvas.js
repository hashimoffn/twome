/**
 * TwoMe — İnteraktiv 3D Nöqtəli Arxa Plan Canvas-ı (dotsCanvas.js)
 * Kursor yaxınlaşdıqda arxa plandakı kiçik nöqtələr 3D linza effekti ilə
 * böyüyərək və parlayaraq önə (irəli) gəlir, uzaqlaşdıqda axıcı şəkildə yerinə qayıdır.
 */
(function (global) {
  "use strict";

  const TwoMe = (global.TwoMe = global.TwoMe || {});

  function initInteractiveDots() {
    const canvas = document.getElementById("interactiveDotCanvas");
    if (!canvas || !canvas.getContext) return;

    const ctx = canvas.getContext("2d");
    const SPACING = 24;
    const HOVER_RADIUS = 155;
    const BASE_RADIUS = 1.05;
    const MAX_EXTRA_RADIUS = 3.35;
    const MAX_LIFT_PX = 9.5;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let dots = [];
    let rafId = null;

    const pointer = {
      targetX: -9999,
      targetY: -9999,
      x: -9999,
      y: -9999,
      active: false
    };

    function rebuildGrid() {
      dpr = Math.min(global.devicePixelRatio || 1, 2);
      width = global.innerWidth;
      height = global.innerHeight;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      dots = [];
      const cols = Math.ceil(width / SPACING) + 1;
      const rows = Math.ceil(height / SPACING) + 1;
      const offsetX = (width % SPACING) * 0.5;
      const offsetY = (height % SPACING) * 0.5;

      for (let r = 0; r < rows; r += 1) {
        const by = offsetY + r * SPACING;
        for (let c = 0; c < cols; c += 1) {
          const bx = offsetX + c * SPACING;
          dots.push({
            bx: bx,
            by: by,
            lift: 0
          });
        }
      }
      renderFrame();
    }

    function scheduleTick() {
      if (rafId === null) {
        rafId = global.requestAnimationFrame(renderFrame);
      }
    }

    function renderFrame() {
      rafId = null;
      ctx.clearRect(0, 0, width, height);

      if (pointer.active) {
        pointer.x += (pointer.targetX - pointer.x) * 0.24;
        pointer.y += (pointer.targetY - pointer.y) * 0.24;
      }

      const cx = width * 0.5;
      const cy = height * 0.42;
      const maxEllipX = width * 0.56;
      const maxEllipY = height * 0.62;
      const radiusSq = HOVER_RADIUS * HOVER_RADIUS;

      let needsNextFrame = false;

      for (let i = 0; i < dots.length; i += 1) {
        const d = dots[i];

        // Kənarlara doğru yumşaq vinyet maskası
        const nx = (d.bx - cx) / maxEllipX;
        const ny = (d.by - cy) / maxEllipY;
        const edgeFade = Math.max(0.18, 1 - (nx * nx + ny * ny) * 0.42);

        let targetLift = 0;
        let dx = 0;
        let dy = 0;

        if (pointer.active) {
          dx = d.bx - pointer.x;
          dy = d.by - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < radiusSq) {
            const dist = Math.sqrt(distSq);
            const t = 1 - dist / HOVER_RADIUS;
            // Smoothstep kubik əyri — mərkəzdə qabarıq 3D linza hissi
            targetLift = t * t * (3 - 2 * t);
          }
        }

        d.lift += (targetLift - d.lift) * 0.22;
        if (Math.abs(targetLift - d.lift) > 0.004) {
          needsNextFrame = true;
        }

        if (d.lift < 0.005) {
          ctx.fillStyle = "rgba(255, 255, 255, " + (0.125 * edgeFade).toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(d.bx, d.by, BASE_RADIUS, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 3D "irəli gəlmə" perspektiv yerdəyişməsi və böyümə
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const pushFactor = Math.sin(d.lift * Math.PI) * MAX_LIFT_PX;
          const drawX = d.bx - (dx / dist) * (pushFactor * 0.35);
          const drawY = d.by - (dy / dist) * (pushFactor * 0.35) - d.lift * 4.5;
          const radius = BASE_RADIUS + d.lift * MAX_EXTRA_RADIUS;

          // Xarici yumşaq neon oreol (Andromeda mavi-bənövşəyi + Macellan isti çaları)
          const isWarmSide = d.bx > width * 0.52;
          const glowR = isWarmSide ? 251 : 112;
          const glowG = isWarmSide ? 168 : 148;
          const glowB = isWarmSide ? 92 : 255;

          if (d.lift > 0.18) {
            ctx.fillStyle =
              "rgba(" + glowR + "," + glowG + "," + glowB + "," + (d.lift * 0.26).toFixed(3) + ")";
            ctx.beginPath();
            ctx.arc(drawX, drawY, radius * 2.15, 0, Math.PI * 2);
            ctx.fill();
          }

          // Parlaq ön nüvə
          const coreAlpha = Math.min(0.98, 0.16 + d.lift * 0.84);
          const rCol = Math.round(185 + d.lift * 70);
          const gCol = Math.round(198 + d.lift * 57);
          const bCol = 255;
          ctx.fillStyle = "rgba(" + rCol + "," + gCol + "," + bCol + "," + coreAlpha.toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (pointer.active && (Math.abs(pointer.targetX - pointer.x) > 0.3 || Math.abs(pointer.targetY - pointer.y) > 0.3)) {
        needsNextFrame = true;
      }

      if (needsNextFrame) {
        scheduleTick();
      }
    }

    global.addEventListener(
      "mousemove",
      function (e) {
        if (!pointer.active) {
          pointer.x = e.clientX;
          pointer.y = e.clientY;
        }
        pointer.targetX = e.clientX;
        pointer.targetY = e.clientY;
        pointer.active = true;
        scheduleTick();
      },
      { passive: true }
    );

    global.addEventListener(
      "touchmove",
      function (e) {
        if (e.touches && e.touches[0]) {
          pointer.targetX = e.touches[0].clientX;
          pointer.targetY = e.touches[0].clientY;
          pointer.active = true;
          scheduleTick();
        }
      },
      { passive: true }
    );

    document.addEventListener("mouseleave", function () {
      pointer.active = false;
      scheduleTick();
    });

    global.addEventListener("resize", rebuildGrid);
    rebuildGrid();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initInteractiveDots);
  } else {
    initInteractiveDots();
  }

  TwoMe.dotsCanvas = { initInteractiveDots: initInteractiveDots };
})(window);
