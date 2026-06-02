(() => {
  "use strict";

  // ============================================================
  // AUTO SNAKE 8x8 RANDOM APPLE
  // - Grid kecil 8x8, snake lebih compact
  // - Apple spawn random di cell kosong
  // - Snake mengikuti Hamiltonian cycle, jadi tetap aman/no crash
  // ============================================================

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  const W = canvas.width;
  const H = canvas.height;

  const COLS = 8;
  const ROWS = 8;

  const BOARD = {
    x: 72,
    y: 292,
    cell: 72,
    gap: 6,
    get w() { return COLS * this.cell; },
    get h() { return ROWS * this.cell; }
  };

  const PRESETS = {
    cycle: "CLASSIC",
    reverse: "REVERSE",
    mirrorX: "MIRROR X",
    mirrorY: "MIRROR Y",
    shifted: "SHIFTED"
  };

  const THEMES = {
    neon: {
      name: "NEON LIME",
      snake: "#78ff35",
      snake2: "#a7ff63",
      head: "#d8ff82",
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
    preset: "cycle",
    path: [],
    headPos: 8,          // index di path, bergerak modulo path.length
    length: 4,
    applePos: 20,
    score: 0,
    level: 1,
    baseSpeed: 4,
    moveEvery: 1000 / 4,
    lastMove: 0,
    paused: false,
    showPath: false,
    randomApple: true,
    theme: "neon",
    roundFlash: 0,
    eatenPulse: 0,
    particles: []
  };

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function mod(n, m) {
    return ((n % m) + m) % m;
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

  // Hamiltonian cycle 8x8:
  // Mengunjungi semua cell dan kembali adjacent ke awal.
  // Aman untuk auto snake karena snake selalu mengikuti cycle.
  function generateCyclePath() {
    const path = [];

    // Top row: left to right
    for (let x = 0; x < COLS; x++) path.push({ x, y: 0 });

    // Rows 1..7: snake through x 1..7 only
    for (let y = 1; y < ROWS; y++) {
      if (y % 2 === 1) {
        for (let x = COLS - 1; x >= 1; x--) path.push({ x, y });
      } else {
        for (let x = 1; x < COLS; x++) path.push({ x, y });
      }
    }

    // Return through left column bottom to top, excluding (0,0) already used
    for (let y = ROWS - 1; y >= 1; y--) path.push({ x: 0, y });

    return path; // length = 64
  }

  function transformPath(path, preset) {
    let p = path.map(c => ({ ...c }));

    if (preset === "reverse") {
      p = p.reverse();
    }

    if (preset === "mirrorX") {
      p = p.map(c => ({ x: COLS - 1 - c.x, y: c.y }));
    }

    if (preset === "mirrorY") {
      p = p.map(c => ({ x: c.x, y: ROWS - 1 - c.y }));
    }

    if (preset === "shifted") {
      const shift = 15;
      p = p.slice(shift).concat(p.slice(0, shift));
    }

    return p;
  }

  function getPathByPreset(preset) {
    return transformPath(generateCyclePath(), preset);
  }

  function resetGame(keepScore = false) {
    state.path = getPathByPreset(state.preset);
    state.headPos = 8;
    state.length = 4;

    if (!keepScore) {
      state.score = 0;
      state.level = 1;
    }

    state.roundFlash = 1;
    state.eatenPulse = 0;
    spawnApple();
  }

  function changePreset(preset) {
    if (!PRESETS[preset]) return;
    state.preset = preset;
    resetGame(false);
  }

  function getSnakePositions() {
    const positions = [];
    for (let i = 0; i < state.length; i++) {
      positions.push(mod(state.headPos - i, state.path.length));
    }
    return positions;
  }

  function isSnakePosition(pos) {
    return getSnakePositions().includes(mod(pos, state.path.length));
  }

  function spawnApple() {
    const available = [];

    for (let i = 0; i < state.path.length; i++) {
      if (!isSnakePosition(i)) available.push(i);
    }

    if (available.length <= 1) {
      // Full map challenge completed, reset but keep accumulated score visible.
      state.length = 4;
      state.headPos = 8;
      state.level += 1;
      state.roundFlash = 1;
      return spawnApple();
    }

    if (state.randomApple) {
      state.applePos = available[randInt(0, available.length - 1)];
    } else {
      // Mode semi-terkontrol: spawn beberapa langkah di depan.
      const ahead = randInt(5, 20);
      let target = mod(state.headPos + ahead, state.path.length);
      let tries = 0;
      while (isSnakePosition(target) && tries < 80) {
        target = mod(target + 1, state.path.length);
        tries++;
      }
      state.applePos = target;
    }
  }

  function eatApple() {
    state.score += 1;
    state.length = clamp(state.length + 1, 4, state.path.length - 1);
    state.level = 1 + Math.floor(state.score / 6);
    state.eatenPulse = 1;

    spawnParticles(cellToPixel(state.path[state.applePos]), THEMES[state.theme].apple);
    spawnApple();
  }

  function moveSnake(now) {
    const speed = clamp(state.baseSpeed + (state.level - 1) * 0.35, 2, 16);
    state.moveEvery = 1000 / speed;

    if (state.paused) return;
    if (now - state.lastMove < state.moveEvery) return;

    state.lastMove = now;
    state.headPos = mod(state.headPos + 1, state.path.length);

    if (state.headPos === state.applePos) {
      eatApple();
    }
  }

  function spawnParticles(pos, color) {
    for (let i = 0; i < 24; i++) {
      state.particles.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos((Math.PI * 2 * i) / 24) * randInt(3, 10),
        vy: Math.sin((Math.PI * 2 * i) / 24) * randInt(3, 10),
        life: randInt(24, 44),
        maxLife: 44,
        color,
        size: randInt(4, 9)
      });
    }
  }

  function updateParticles() {
    for (const p of state.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= 1;
    }
    state.particles = state.particles.filter(p => p.life > 0);
  }

  function drawBackground(t) {
    const th = THEMES[state.theme];

    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, th.bg);
    g.addColorStop(0.5, "#081326");
    g.addColorStop(1, "#030816");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < 5; i++) {
      const x = W * (0.14 + i * 0.19) + Math.sin(t / 1400 + i) * 28;
      const y = H * (0.10 + (i % 3) * 0.27) + Math.cos(t / 1600 + i) * 22;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, 170);
      rg.addColorStop(0, hexToRgba(i % 2 ? th.accent : th.accent2, 0.13));
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(x, y, 190, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    for (let k = 0; k < 9; k++) {
      ctx.beginPath();
      const cy = 90 + k * 135 + Math.sin(t / 1900 + k) * 14;
      for (let x = -80; x <= W + 80; x += 18) {
        const y = cy + Math.sin((x + k * 40) / 70) * 22 + Math.sin((x + t / 40) / 130) * 16;
        if (x === -80) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHud() {
    const th = THEMES[state.theme];

    ctx.save();

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 52px system-ui, Segoe UI, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("AUTO SNAKE", 42, 78);

    ctx.font = "900 22px system-ui, Segoe UI, sans-serif";
    ctx.fillStyle = th.accent;
    ctx.fillText("8x8 RANDOM APPLE", 46, 112);

    drawPill(42, 138, 150, 38, `SCORE ${String(state.score).padStart(3, "0")}`, th.accent);
    drawPill(206, 138, 118, 38, `LVL ${String(state.level).padStart(2, "0")}`, th.accent2);
    drawPill(338, 138, 340, 38, `PRESET ${presetNumber(state.preset)} • ${PRESETS[state.preset]}`, th.apple);

    ctx.font = "30px serif";
    ctx.textAlign = "right";
    ctx.fillText("❤️ ❤️ ❤️", 676, 78);

    ctx.restore();
  }

  function drawPill(x, y, w, h, text, color) {
    ctx.save();
    ctx.fillStyle = hexToRgba(color, 0.15);
    ctx.strokeStyle = hexToRgba(color, 0.46);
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

    roundRect(ctx, BOARD.x - 16, BOARD.y - 16, BOARD.w + 32, BOARD.h + 32, 28, true, true);

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const px = BOARD.x + x * BOARD.cell;
        const py = BOARD.y + y * BOARD.cell;
        ctx.fillStyle = (x + y) % 2 === 0 ? "rgba(255,255,255,0.060)" : "rgba(255,255,255,0.035)";
        roundRect(ctx, px + BOARD.gap, py + BOARD.gap, BOARD.cell - BOARD.gap * 2, BOARD.cell - BOARD.gap * 2, 12);
      }
    }

    if (state.showPath) drawPresetPath();

    const shine = ctx.createLinearGradient(BOARD.x, BOARD.y, BOARD.x + BOARD.w, BOARD.y + BOARD.h);
    shine.addColorStop(0, "rgba(255,255,255,0.08)");
    shine.addColorStop(0.5, "rgba(255,255,255,0)");
    shine.addColorStop(1, "rgba(255,255,255,0.06)");
    ctx.fillStyle = shine;
    roundRect(ctx, BOARD.x - 16, BOARD.y - 16, BOARD.w + 32, BOARD.h + 32, 28);

    ctx.restore();
  }

  function drawPresetPath() {
    const th = THEMES[state.theme];

    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = th.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();

    for (let i = 0; i < state.path.length; i++) {
      const p = cellToPixel(state.path[i]);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }

    // Close cycle visually
    const first = cellToPixel(state.path[0]);
    ctx.lineTo(first.x, first.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawApple(t) {
    const th = THEMES[state.theme];
    const appleCell = state.path[state.applePos];
    if (!appleCell) return;

    const pos = cellToPixel(appleCell);
    const pulse = 1 + Math.sin(t / 130) * 0.10 + state.eatenPulse * 0.15;

    ctx.save();
    ctx.shadowColor = th.apple;
    ctx.shadowBlur = 32;

    const rg = ctx.createRadialGradient(pos.x - 8, pos.y - 9, 3, pos.x, pos.y, 30 * pulse);
    rg.addColorStop(0, th.apple2);
    rg.addColorStop(0.45, th.apple);
    rg.addColorStop(1, "#7f1230");

    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 21 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#8b5a2b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pos.x + 4, pos.y - 18);
    ctx.quadraticCurveTo(pos.x + 8, pos.y - 31, pos.x + 22, pos.y - 32);
    ctx.stroke();

    ctx.globalAlpha = 0.36;
    ctx.strokeStyle = th.apple2;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 34 + Math.sin(t / 150) * 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  function drawSnake() {
    const th = THEMES[state.theme];
    const positions = getSnakePositions();

    for (let i = positions.length - 1; i >= 0; i--) {
      const posIndex = positions[i];
      const cell = state.path[posIndex];
      if (!cell) continue;

      const pos = cellToPixel(cell);
      const age = 1 - i / Math.max(1, positions.length - 1);
      const size = 46 + age * 10;

      ctx.save();
      ctx.globalAlpha = 0.82 + age * 0.18;
      ctx.shadowColor = th.snake;
      ctx.shadowBlur = age > 0.85 ? 28 : 12;

      const grad = ctx.createLinearGradient(pos.x - 24, pos.y - 24, pos.x + 24, pos.y + 24);
      grad.addColorStop(0, th.snake2);
      grad.addColorStop(1, th.snake);
      ctx.fillStyle = grad;

      roundRect(ctx, pos.x - size / 2, pos.y - size / 2, size, size, 16);
      ctx.restore();
    }

    drawSnakeHeadDetails();
  }

  function drawSnakeHeadDetails() {
    const head = state.path[state.headPos];
    const next = state.path[mod(state.headPos + 1, state.path.length)];
    if (!head || !next) return;

    const th = THEMES[state.theme];
    const hp = cellToPixel(head);
    const np = cellToPixel(next);

    const dx = Math.sign(np.x - hp.x);
    const dy = Math.sign(np.y - hp.y);

    // Avoid weird eye placement on cycle closing step.
    const dirX = Math.abs(np.x - hp.x) > BOARD.cell * 3 ? 0 : dx;
    const dirY = Math.abs(np.y - hp.y) > BOARD.cell * 3 ? 0 : dy;

    ctx.save();

    ctx.shadowColor = th.head;
    ctx.shadowBlur = 38;
    ctx.strokeStyle = th.head;
    ctx.lineWidth = 3;
    ctx.strokeRect(hp.x - 28, hp.y - 28, 56, 56);

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#06111f";

    const exOffsetX = dirY !== 0 ? 12 : dirX * 17;
    const exOffsetY = dirX !== 0 ? 12 : dirY * 17;

    ctx.beginPath();
    ctx.arc(hp.x + exOffsetX - dirY * 9, hp.y + exOffsetY - dirX * 9, 5, 0, Math.PI * 2);
    ctx.arc(hp.x + exOffsetX + dirY * 9, hp.y + exOffsetY + dirX * 9, 5, 0, Math.PI * 2);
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

  function drawFooter() {
    const th = THEMES[state.theme];

    ctx.save();

    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.strokeStyle = hexToRgba(th.accent, 0.35);
    ctx.lineWidth = 2;
    roundRect(ctx, 42, 930, 636, 250, 26, true, true);

    ctx.font = "900 38px system-ui, Segoe UI, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText("RANDOM APPLE CHALLENGE", W / 2, 990);

    ctx.font = "800 24px system-ui, Segoe UI, sans-serif";
    ctx.fillStyle = th.accent;
    ctx.fillText("COMMENT 1–5 UNTUK GANTI JALUR", W / 2, 1035);

    ctx.font = "700 21px system-ui, Segoe UI, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.86)";
    ctx.fillText("Target: full map tanpa nabrak", W / 2, 1080);
    ctx.fillText("Setiap 6 apple = level dan speed naik", W / 2, 1116);

    const badges = ["8x8", "RANDOM", "NO CRASH", "LIVE LOOP"];
    let x = 78;
    for (const b of badges) {
      ctx.fillStyle = hexToRgba(th.accent, 0.12);
      ctx.strokeStyle = hexToRgba(th.accent, 0.45);
      roundRect(ctx, x, 1142, 128, 38, 14, true, true);

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 15px system-ui, Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b, x + 64, 1161);
      x += 150;
    }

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
      ctx.fillText("NEW 8x8 ROUTE", W / 2, 1240);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  function render(t) {
    drawBackground(t);
    drawHud();
    drawBoard(t);
    drawApple(t);
    drawSnake();
    drawParticles();
    drawFooter();

    state.eatenPulse *= 0.86;
    state.roundFlash *= 0.90;
  }

  function loop(now) {
    moveSnake(now);
    updateParticles();
    render(now);
    requestAnimationFrame(loop);
  }

  function presetNumber(preset) {
    return { cycle: 1, reverse: 2, mirrorX: 3, mirrorY: 4, shifted: 5 }[preset] || 1;
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace("#", "");
    const bigint = parseInt(clean, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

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

    document.getElementById("randomApple").addEventListener("change", (e) => {
      state.randomApple = e.target.checked;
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

      if (key === "1") changePreset("cycle");
      if (key === "2") changePreset("reverse");
      if (key === "3") changePreset("mirrorX");
      if (key === "4") changePreset("mirrorY");
      if (key === "5") changePreset("shifted");

      if (key === "=" || key === "+") {
        state.baseSpeed = clamp(state.baseSpeed + 1, 2, 12);
        document.getElementById("speedRange").value = state.baseSpeed;
      }

      if (key === "-" || key === "_") {
        state.baseSpeed = clamp(state.baseSpeed - 1, 2, 12);
        document.getElementById("speedRange").value = state.baseSpeed;
      }
    });
  }

  bindUI();
  resetGame(false);
  requestAnimationFrame(loop);
})();
