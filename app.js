(() => {
  "use strict";

  // ============================================================
  // AUTO SNAKE LIVE GENERATOR
  // - 720 x 1280 vertical canvas
  // - Safe auto-play using preset paths
  // - Best captured as browser/window source for TikTok Live Studio / OBS
  // ============================================================

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  const W = canvas.width;
  const H = canvas.height;

  const COLS = 24;
  const ROWS = 38;

  const BOARD = {
    x: 42,
    y: 190,
    cell: 26,
    gap: 2,
    get w() { return COLS * this.cell; },
    get h() { return ROWS * this.cell; }
  };

  const PRESETS = {
    row: "ROW SWEEP",
    column: "COLUMN SWEEP",
    spiralIn: "SPIRAL IN",
    spiralOut: "SPIRAL OUT",
    wave: "WAVE"
  };

  const THEMES = {
    neon: {
      name: "NEON LIME",
      snake: "#78ff35",
      snake2: "#a7ff63",
      head: "#c9ff5e",
      apple: "#ff3e6c",
      apple2: "#ffd166",
      accent: "#78ff35",
      accent2: "#14b8a6",
      board: "#101a35",
      board2: "#1a2445",
      bg: "#071126"
    },
    cyan: {
      name: "CYBER CYAN",
      snake: "#22d3ee",
      snake2: "#67e8f9",
      head: "#cffafe",
      apple: "#fb7185",
      apple2: "#fbbf24",
      accent: "#22d3ee",
      accent2: "#3b82f6",
      board: "#071a2d",
      board2: "#0d2b45",
      bg: "#03111f"
    },
    orange: {
      name: "ORANGE POP",
      snake: "#fb923c",
      snake2: "#fed7aa",
      head: "#ffedd5",
      apple: "#84cc16",
      apple2: "#bef264",
      accent: "#fb923c",
      accent2: "#f59e0b",
      board: "#18121f",
      board2: "#2b1d35",
      bg: "#0d0b16"
    },
    purple: {
      name: "PURPLE GLOW",
      snake: "#a855f7",
      snake2: "#d8b4fe",
      head: "#f3e8ff",
      apple: "#f43f5e",
      apple2: "#fbbf24",
      accent: "#a855f7",
      accent2: "#22d3ee",
      board: "#141126",
      board2: "#231a45",
      bg: "#0b0820"
    },
    retro: {
      name: "RETRO PIXEL",
      snake: "#7ac943",
      snake2: "#b6f26b",
      head: "#eaff9f",
      apple: "#ff4f4f",
      apple2: "#ffd166",
      accent: "#ffd166",
      accent2: "#7ac943",
      board: "#1f2c3d",
      board2: "#27364c",
      bg: "#101624"
    }
  };

  const state = {
    preset: "row",
    path: [],
    headIndex: 10,
    length: 8,
    appleIndex: 30,
    score: 0,
    level: 1,
    baseSpeed: 8,
    moveEvery: 1000 / 8,
    lastMove: 0,
    paused: false,
    showPath: false,
    safeSpawn: true,
    theme: "neon",
    roundFlash: 0,
    particles: [],
    eatenPulse: 0,
    pathSwitchPulse: 0,
    tick: 0
  };

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function cellToPixel(cell) {
    return {
      x: BOARD.x + cell.x * BOARD.cell + BOARD.cell / 2,
      y: BOARD.y + cell.y * BOARD.cell + BOARD.cell / 2
    };
  }

  function roundRect(c, x, y, w, h, r, fill = true, stroke = false) {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
    if (fill) c.fill();
    if (stroke) c.stroke();
  }

  // -------------------------
  // Path generators
  // -------------------------

  function generateRowPath() {
    const path = [];
    for (let y = 0; y < ROWS; y++) {
      if (y % 2 === 0) {
        for (let x = 0; x < COLS; x++) path.push({ x, y });
      } else {
        for (let x = COLS - 1; x >= 0; x--) path.push({ x, y });
      }
    }
    return path;
  }

  function generateColumnPath() {
    const path = [];
    for (let x = 0; x < COLS; x++) {
      if (x % 2 === 0) {
        for (let y = 0; y < ROWS; y++) path.push({ x, y });
      } else {
        for (let y = ROWS - 1; y >= 0; y--) path.push({ x, y });
      }
    }
    return path;
  }

  function generateSpiralPath() {
    const path = [];
    let left = 0;
    let right = COLS - 1;
    let top = 0;
    let bottom = ROWS - 1;

    while (left <= right && top <= bottom) {
      for (let x = left; x <= right; x++) path.push({ x, y: top });
      top++;

      for (let y = top; y <= bottom; y++) path.push({ x: right, y });
      right--;

      if (top <= bottom) {
        for (let x = right; x >= left; x--) path.push({ x, y: bottom });
        bottom--;
      }

      if (left <= right) {
        for (let y = bottom; y >= top; y--) path.push({ x: left, y });
        left++;
      }
    }

    return path;
  }

  function generateWavePath() {
    // Similar to row sweep, but starts in the middle and creates a satisfying wave path.
    const topHalf = [];
    const bottomHalf = [];

    const mid = Math.floor(ROWS / 2);

    for (let y = mid; y >= 0; y--) {
      if ((mid - y) % 2 === 0) {
        for (let x = 0; x < COLS; x++) topHalf.push({ x, y });
      } else {
        for (let x = COLS - 1; x >= 0; x--) topHalf.push({ x, y });
      }
    }

    for (let y = mid + 1; y < ROWS; y++) {
      if ((y - (mid + 1)) % 2 === 0) {
        for (let x = COLS - 1; x >= 0; x--) bottomHalf.push({ x, y });
      } else {
        for (let x = 0; x < COLS; x++) bottomHalf.push({ x, y });
      }
    }

    // If connection is awkward, fall back to row path. This keeps movement clean.
    const combined = topHalf.concat(bottomHalf);
    if (!isPathContinuous(combined)) return generateRowPath();
    return combined;
  }

  function isPathContinuous(path) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      const d = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      if (d !== 1) return false;
    }
    return true;
  }

  function getPathByPreset(preset) {
    if (preset === "column") return generateColumnPath();
    if (preset === "spiralIn") return generateSpiralPath();
    if (preset === "spiralOut") return generateSpiralPath().reverse();
    if (preset === "wave") return generateWavePath();
    return generateRowPath();
  }

  // -------------------------
  // Game control
  // -------------------------

  function resetGame(keepScore = false) {
    state.path = getPathByPreset(state.preset);
    state.headIndex = 10;
    state.length = 8;

    if (!keepScore) {
      state.score = 0;
      state.level = 1;
    }

    state.roundFlash = 1;
    state.eatenPulse = 0;
    state.pathSwitchPulse = 1;
    spawnApple();
  }

  function changePreset(preset) {
    if (!PRESETS[preset]) return;
    state.preset = preset;
    resetGame(false);
  }

  function getSnakeIndexes() {
    const indexes = [];
    const tail = Math.max(0, state.headIndex - state.length + 1);
    for (let i = state.headIndex; i >= tail; i--) indexes.push(i);
    return indexes;
  }

  function isSnakeIndex(idx) {
    const tail = Math.max(0, state.headIndex - state.length + 1);
    return idx <= state.headIndex && idx >= tail;
  }

  function spawnApple() {
    if (state.path.length < 80) return;

    const remaining = state.path.length - state.headIndex - 30;
    if (remaining < 40) {
      resetGame(true);
      return;
    }

    if (state.safeSpawn) {
      const minAhead = 12;
      const maxAhead = clamp(28 + state.level * 4, minAhead + 5, 95);
      let target = state.headIndex + randInt(minAhead, maxAhead);
      target = clamp(target, state.headIndex + minAhead, state.path.length - 10);

      if (isSnakeIndex(target)) target += state.length + 5;
      if (target >= state.path.length - 5) {
        resetGame(true);
        return;
      }
      state.appleIndex = target;
    } else {
      let target = randInt(state.headIndex + 8, state.path.length - 10);
      if (isSnakeIndex(target)) target = state.headIndex + 20;
      state.appleIndex = clamp(target, state.headIndex + 8, state.path.length - 10);
    }
  }

  function eatApple() {
    state.score += 1;
    state.length += 2;
    state.level = 1 + Math.floor(state.score / 5);
    state.eatenPulse = 1;

    spawnParticles(cellToPixel(state.path[state.appleIndex]), THEMES[state.theme].apple);
    spawnApple();
  }

  function moveSnake(now) {
    const speed = clamp(state.baseSpeed + (state.level - 1) * 0.45, 4, 22);
    state.moveEvery = 1000 / speed;

    if (state.paused) return;
    if (now - state.lastMove < state.moveEvery) return;

    state.lastMove = now;
    state.headIndex += 1;

    if (state.headIndex >= state.path.length - 12) {
      resetGame(true);
      return;
    }

    if (state.headIndex === state.appleIndex) {
      eatApple();
    }
  }

  function spawnParticles(pos, color) {
    for (let i = 0; i < 28; i++) {
      state.particles.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos((Math.PI * 2 * i) / 28) * randInt(2, 8),
        vy: Math.sin((Math.PI * 2 * i) / 28) * randInt(2, 8),
        life: randInt(26, 48),
        maxLife: 48,
        color,
        size: randInt(3, 7)
      });
    }
  }

  function updateParticles() {
    for (const p of state.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= 1;
    }
    state.particles = state.particles.filter(p => p.life > 0);
  }

  // -------------------------
  // Drawing
  // -------------------------

  function drawBackground(t) {
    const th = THEMES[state.theme];

    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, th.bg);
    g.addColorStop(0.45, "#081326");
    g.addColorStop(1, "#030816");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Soft moving blobs
    for (let i = 0; i < 5; i++) {
      const x = W * (0.16 + i * 0.18) + Math.sin(t / 1400 + i) * 28;
      const y = H * (0.10 + (i % 3) * 0.25) + Math.cos(t / 1600 + i) * 22;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, 160);
      rg.addColorStop(0, hexToRgba(i % 2 ? th.accent : th.accent2, 0.12));
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(x, y, 180, 0, Math.PI * 2);
      ctx.fill();
    }

    // Contour-ish lines
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    for (let k = 0; k < 10; k++) {
      ctx.beginPath();
      const cy = 90 + k * 125 + Math.sin(t / 1900 + k) * 14;
      for (let x = -80; x <= W + 80; x += 18) {
        const y = cy + Math.sin((x + k * 40) / 70) * 22 + Math.sin((x + t / 40) / 130) * 16;
        if (x === -80) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHud(t) {
    const th = THEMES[state.theme];

    ctx.save();

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 52px system-ui, Segoe UI, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("AUTO SNAKE", 42, 78);

    ctx.font = "800 22px system-ui, Segoe UI, sans-serif";
    ctx.fillStyle = th.accent;
    ctx.fillText("LIVE GENERATOR • 9:16", 46, 112);

    const pillY = 132;
    drawPill(42, pillY, 188, 38, `SCORE ${String(state.score).padStart(3, "0")}`, th.accent);
    drawPill(248, pillY, 132, 38, `LVL ${String(state.level).padStart(2, "0")}`, th.accent2);
    drawPill(398, pillY, 280, 38, `PRESET ${presetNumber(state.preset)} • ${PRESETS[state.preset]}`, th.apple);

    // hearts
    ctx.font = "30px serif";
    ctx.textAlign = "right";
    ctx.fillText("❤️ ❤️ ❤️", 676, 80);

    // Progress bar
    const progress = clamp(state.headIndex / (state.path.length - 1), 0, 1);
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    roundRect(ctx, 42, 122, 636, 6, 10);
    ctx.fillStyle = th.accent;
    roundRect(ctx, 42, 122, 636 * progress, 6, 10);

    ctx.restore();
  }

  function drawPill(x, y, w, h, text, color) {
    ctx.save();
    ctx.fillStyle = hexToRgba(color, 0.16);
    ctx.strokeStyle = hexToRgba(color, 0.45);
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, 14, true, true);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 15px system-ui, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + w / 2, y + h / 2);
    ctx.restore();
  }

  function drawBoard(t) {
    const th = THEMES[state.theme];

    ctx.save();

    const boardGradient = ctx.createLinearGradient(BOARD.x, BOARD.y, BOARD.x, BOARD.y + BOARD.h);
    boardGradient.addColorStop(0, th.board2);
    boardGradient.addColorStop(1, th.board);
    ctx.fillStyle = boardGradient;
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;

    roundRect(ctx, BOARD.x - 12, BOARD.y - 12, BOARD.w + 24, BOARD.h + 24, 26, true, true);

    // grid cells
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const px = BOARD.x + x * BOARD.cell;
        const py = BOARD.y + y * BOARD.cell;
        ctx.fillStyle = (x + y) % 2 === 0 ? "rgba(255,255,255,0.045)" : "rgba(255,255,255,0.025)";
        roundRect(ctx, px + BOARD.gap, py + BOARD.gap, BOARD.cell - BOARD.gap * 2, BOARD.cell - BOARD.gap * 2, 5);
      }
    }

    if (state.showPath) drawPresetPath();

    // Board shine
    const shine = ctx.createLinearGradient(BOARD.x, BOARD.y, BOARD.x + BOARD.w, BOARD.y + BOARD.h);
    shine.addColorStop(0, "rgba(255,255,255,0.08)");
    shine.addColorStop(0.45, "rgba(255,255,255,0)");
    shine.addColorStop(1, "rgba(255,255,255,0.06)");
    ctx.fillStyle = shine;
    roundRect(ctx, BOARD.x - 12, BOARD.y - 12, BOARD.w + 24, BOARD.h + 24, 26);

    ctx.restore();
  }

  function drawPresetPath() {
    const th = THEMES[state.theme];
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.strokeStyle = th.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = Math.max(0, state.headIndex - 2); i < Math.min(state.path.length, state.headIndex + 150); i++) {
      const p = cellToPixel(state.path[i]);
      if (i === Math.max(0, state.headIndex - 2)) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawApple(t) {
    const th = THEMES[state.theme];
    const appleCell = state.path[state.appleIndex];
    if (!appleCell) return;

    const pos = cellToPixel(appleCell);
    const pulse = 1 + Math.sin(t / 130) * 0.10 + state.eatenPulse * 0.15;

    ctx.save();
    ctx.shadowColor = th.apple;
    ctx.shadowBlur = 26;

    const rg = ctx.createRadialGradient(pos.x - 4, pos.y - 6, 2, pos.x, pos.y, 17 * pulse);
    rg.addColorStop(0, th.apple2);
    rg.addColorStop(0.45, th.apple);
    rg.addColorStop(1, "#7f1230");

    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 11 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // stem
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#8b5a2b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pos.x + 2, pos.y - 10);
    ctx.quadraticCurveTo(pos.x + 5, pos.y - 18, pos.x + 11, pos.y - 20);
    ctx.stroke();

    // mini target ring
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = th.apple2;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 19 + Math.sin(t / 150) * 4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  function drawSnake(t) {
    const th = THEMES[state.theme];
    const indexes = getSnakeIndexes();

    // draw tail first
    for (let i = indexes.length - 1; i >= 0; i--) {
      const idx = indexes[i];
      const cell = state.path[idx];
      if (!cell) continue;

      const pos = cellToPixel(cell);
      const age = i / Math.max(1, indexes.length - 1);
      const size = lerp(17, 22, age);
      const alpha = lerp(0.72, 1, age);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowColor = th.snake;
      ctx.shadowBlur = age > 0.85 ? 20 : 8;

      const grad = ctx.createLinearGradient(pos.x - 12, pos.y - 12, pos.x + 12, pos.y + 12);
      grad.addColorStop(0, th.snake2);
      grad.addColorStop(1, th.snake);
      ctx.fillStyle = grad;

      roundRect(ctx, pos.x - size / 2, pos.y - size / 2, size, size, 7);
      ctx.restore();
    }

    // draw head details
    const head = state.path[state.headIndex];
    const next = state.path[Math.min(state.headIndex + 1, state.path.length - 1)];
    if (!head) return;
    const hp = cellToPixel(head);
    const np = next ? cellToPixel(next) : { x: hp.x + 1, y: hp.y };
    const dx = Math.sign(np.x - hp.x);
    const dy = Math.sign(np.y - hp.y);

    ctx.save();
    ctx.shadowColor = th.head;
    ctx.shadowBlur = 30;

    const headGrad = ctx.createRadialGradient(hp.x - 5, hp.y - 6, 2, hp.x, hp.y, 18);
    headGrad.addColorStop(0, th.head);
    headGrad.addColorStop(0.45, th.snake2);
    headGrad.addColorStop(1, th.snake);
    ctx.fillStyle = headGrad;
    roundRect(ctx, hp.x - 15, hp.y - 15, 30, 30, 10);

    // eyes direction
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#06111f";
    const exOffsetX = dy !== 0 ? 6 : dx * 7;
    const exOffsetY = dx !== 0 ? 6 : dy * 7;
    ctx.beginPath();
    ctx.arc(hp.x + exOffsetX - dy * 4, hp.y + exOffsetY - dx * 4, 3.2, 0, Math.PI * 2);
    ctx.arc(hp.x + exOffsetX + dy * 4, hp.y + exOffsetY + dx * 4, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    for (const p of state.particles) {
      const alpha = p.life / p.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFooter(t) {
    const th = THEMES[state.theme];

    ctx.save();

    const boxY = 1202;
    ctx.fillStyle = "rgba(0,0,0,0.30)";
    ctx.strokeStyle = hexToRgba(th.accent, 0.35);
    ctx.lineWidth = 1.5;
    roundRect(ctx, 42, boxY, 636, 54, 18, true, true);

    ctx.font = "800 18px system-ui, Segoe UI, sans-serif";
    ctx.fillStyle = th.accent;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("AUTO PLAY MODE", 66, boxY + 27);

    ctx.font = "700 16px system-ui, Segoe UI, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.textAlign = "right";
    ctx.fillText("1–5 Preset Path • No Crash Route", 654, boxY + 27);

    if (state.paused) {
      ctx.fillStyle = "rgba(0,0,0,0.62)";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 62px system-ui, Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PAUSED", W / 2, H / 2);
      ctx.font = "700 24px system-ui, Segoe UI, sans-serif";
      ctx.fillText("Press SPACE to continue", W / 2, H / 2 + 42);
    }

    if (state.roundFlash > 0.02) {
      ctx.globalAlpha = state.roundFlash;
      ctx.fillStyle = th.accent;
      ctx.font = "900 42px system-ui, Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("NEW ROUTE LOADED", W / 2, 1160);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  function drawDebugSafeZone() {
    // Empty by default. Can be used if you want to mark TikTok UI-safe zones later.
  }

  function render(t) {
    const th = THEMES[state.theme];

    drawBackground(t);
    drawHud(t);
    drawBoard(t);
    drawApple(t);
    drawSnake(t);
    drawParticles();
    drawFooter(t);
    drawDebugSafeZone();

    // Decay pulses
    state.eatenPulse *= 0.86;
    state.roundFlash *= 0.90;
    state.pathSwitchPulse *= 0.88;
  }

  function loop(now) {
    state.tick += 1;
    moveSnake(now);
    updateParticles();
    render(now);
    requestAnimationFrame(loop);
  }

  function presetNumber(preset) {
    return { row: 1, column: 2, spiralIn: 3, spiralOut: 4, wave: 5 }[preset] || 1;
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace("#", "");
    const bigint = parseInt(clean, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // -------------------------
  // UI bindings
  // -------------------------

  function bindUI() {
    document.querySelectorAll("[data-preset]").forEach(btn => {
      btn.addEventListener("click", () => changePreset(btn.dataset.preset));
    });

    document.getElementById("resetBtn").addEventListener("click", () => resetGame(false));

    document.getElementById("speedRange").addEventListener("input", (e) => {
      state.baseSpeed = Number(e.target.value);
    });

    document.getElementById("themeSelect").addEventListener("change", (e) => {
      state.theme = e.target.value;
    });

    document.getElementById("showPath").addEventListener("change", (e) => {
      state.showPath = e.target.checked;
    });

    document.getElementById("safeSpawn").addEventListener("change", (e) => {
      state.safeSpawn = e.target.checked;
      spawnApple();
    });

    document.getElementById("hideBtn").addEventListener("click", () => {
      document.getElementById("panel").classList.add("hidden");
      document.querySelector(".app").style.gridTemplateColumns = "minmax(340px, 720px)";
      canvas.style.width = "min(56.25vh, 100vw)";
    });

    window.addEventListener("keydown", (e) => {
      const key = e.key.toLowerCase();

      if (key === " ") {
        e.preventDefault();
        state.paused = !state.paused;
      }

      if (key === "r") resetGame(false);
      if (key === "h") {
        const panel = document.getElementById("panel");
        panel.classList.toggle("hidden");
        document.querySelector(".app").style.gridTemplateColumns = panel.classList.contains("hidden")
          ? "minmax(340px, 720px)"
          : "minmax(340px, 720px) 360px";
      }
      if (key === "f") {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
        else document.exitFullscreen().catch(() => {});
      }

      if (key === "1") changePreset("row");
      if (key === "2") changePreset("column");
      if (key === "3") changePreset("spiralIn");
      if (key === "4") changePreset("spiralOut");
      if (key === "5") changePreset("wave");

      if (key === "=" || key === "+") {
        state.baseSpeed = clamp(state.baseSpeed + 1, 4, 18);
        document.getElementById("speedRange").value = state.baseSpeed;
      }
      if (key === "-" || key === "_") {
        state.baseSpeed = clamp(state.baseSpeed - 1, 4, 18);
        document.getElementById("speedRange").value = state.baseSpeed;
      }
    });
  }

  // -------------------------
  // Start
  // -------------------------

  bindUI();
  resetGame(false);
  requestAnimationFrame(loop);
})();
