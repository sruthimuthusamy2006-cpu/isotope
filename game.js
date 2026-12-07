(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const energyEl = document.getElementById("energy");
  const livesEl = document.getElementById("lives");
  const levelEl = document.getElementById("level");
  const bestEl = document.getElementById("best-score");
  const overlay = document.getElementById("overlay");
  const overlayEyebrow = document.getElementById("overlay-eyebrow");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayMessage = document.getElementById("overlay-message");
  const startButton = document.getElementById("start-button");
  const pauseButton = document.getElementById("pause-button");
  const restartButton = document.getElementById("restart-button");
  const soundButton = document.getElementById("sound-button");
  const touchButtons = document.querySelectorAll(".touch-button");

  const W = canvas.width;
  const H = canvas.height;
  const FLOOR = 454;
  const LEVELS = [
    { name: "NEON LAB", target: 8, hazards: 3, hazardSpeed: 1.00, crystals: 1, top: "#102a45", bottom: "#091426", accent: "#62e8db" },
    { name: "CRYO VAULT", target: 9, hazards: 4, hazardSpeed: 1.18, crystals: 2, top: "#182b52", bottom: "#0a142c", accent: "#83cfff" },
    { name: "SOLAR REACTOR", target: 10, hazards: 5, hazardSpeed: 1.34, crystals: 3, top: "#3b2448", bottom: "#160f2b", accent: "#ffad70" },
    { name: "QUANTUM CORE", target: 12, hazards: 6, hazardSpeed: 1.52, crystals: 4, top: "#39204d", bottom: "#130d2b", accent: "#ff82bd" }
  ];
  const MAX_LEVEL = LEVELS.length;
  const keys = new Set();

  let player, orbs, crystals, hazards, particles, score, energy, lives, level, target;
  let state = "ready";
  let lastTime = 0;
  let soundOn = true;
  let audioContext = null;
  let bestScore = loadBestScore();

  function loadBestScore() {
    try {
      return Number(localStorage.getItem("isotopePantographBest") || 0);
    } catch (_) {
      return 0;
    }
  }

  function saveBestScore() {
    if (score > bestScore) {
      bestScore = score;
      try {
        localStorage.setItem("isotopePantographBest", String(bestScore));
      } catch (_) {
        // The game still works if browser storage is unavailable.
      }
    }
    bestEl.textContent = String(bestScore).padStart(4, "0");
  }

  function playTone(frequency, duration = 0.1, type = "sine", volume = 0.035) {
    if (!soundOn) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioContext = audioContext || new AudioContextClass();
      if (audioContext.state === "suspended") audioContext.resume();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
      gain.gain.setValueAtTime(volume, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + duration);
    } catch (_) {
      // Audio is optional; the game remains playable without it.
    }
  }

  function buildLevel() {
    const config = LEVELS[level - 1];
    target = config.target;
    energy = 0;
    orbs = [];
    crystals = [];
    hazards = [];
    particles = [];
    player = { x: 90, y: FLOOR - 42, w: 30, h: 42, vx: 0, vy: 0, onGround: true, invulnerable: 0, walk: 0 };
    for (let i = 0; i < 5; i++) {
      spawnOrb(220 + i * 150, 300 - (i % 2) * 65);
    }
    for (let i = 0; i < config.crystals; i++) {
      const x = 270 + i * (560 / Math.max(1, config.crystals - 1));
      crystals.push({ x, y: 205 + (i % 2) * 55, r: 12, phase: i * 2.1, taken: false });
    }
    for (let i = 0; i < config.hazards; i++) {
      hazards.push({
        x: 250 + i * (590 / Math.max(1, config.hazards - 1)),
        y: FLOOR - 20,
        w: 35,
        h: 20,
        phase: i * 1.7,
        speed: config.hazardSpeed + i * 0.07
      });
    }
    updateHud();
    draw();
  }

  function newGame() {
    score = 0;
    lives = 3;
    level = 1;
    buildLevel();
  }

  function spawnOrb(x, y) {
    orbs.push({ x, y, r: 10, phase: Math.random() * Math.PI * 2, taken: false });
  }

  function updateHud() {
    scoreEl.textContent = String(score).padStart(4, "0");
    energyEl.textContent = energy + " / " + target;
    livesEl.textContent = "♥ ".repeat(lives).trim() || "—";
    livesEl.setAttribute("aria-label", lives + " lives");
    levelEl.textContent = String(level).padStart(2, "0") + " / " + String(MAX_LEVEL).padStart(2, "0");
    bestEl.textContent = String(bestScore).padStart(4, "0");
  }

  function showOverlay(eyebrow, title, message, buttonText) {
    overlayEyebrow.textContent = eyebrow;
    overlayTitle.textContent = title;
    overlayMessage.textContent = message;
    startButton.innerHTML = buttonText + " <span>→</span>";
    overlay.classList.remove("hidden");
  }

  function startGame() {
    if (state === "ready" || state === "won" || state === "lost") newGame();
    if (state === "levelup") {
      level++;
      buildLevel();
    }
    state = "playing";
    overlay.classList.add("hidden");
    pauseButton.disabled = false;
    pauseButton.textContent = "Pause";
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      showOverlay("MISSION PAUSED", "Take a breather", "Your progress is safe. Resume when you're ready.", "Resume");
      pauseButton.textContent = "Resume";
    } else if (state === "paused") {
      startGame();
    }
  }

  function finishLevel() {
    score += 500;
    updateHud();
    playTone(660, 0.16, "triangle");
    setTimeout(() => playTone(880, 0.2, "triangle"), 120);
    if (level >= MAX_LEVEL) {
      state = "won";
      pauseButton.disabled = true;
      saveBestScore();
      showOverlay("ALL FOUR ZONES CLEARED", "Research complete!",
        "Final score: " + score + " · Best score: " + bestScore + ". You mastered all four research zones!",
        "Play again");
    } else {
      state = "levelup";
      pauseButton.disabled = true;
      showOverlay(LEVELS[level - 1].name + " COMPLETE",
        "Zone " + (level + 1) + " is ready",
        "Zone clear bonus: 500 points. Your score and remaining lives carry forward. Next zone: " + LEVELS[level].name + ".",
        "Enter next zone");
    }
  }

  function endGame() {
    state = "lost";
    pauseButton.disabled = true;
    saveBestScore();
    playTone(170, 0.35, "sawtooth", 0.025);
    showOverlay("MISSION ENDED", "Game over",
      "Final score: " + score + " · Best score: " + bestScore + ". Try again and see how far you can travel!",
      "Play again");
  }

  function loop(now) {
    if (state !== "playing") return;
    const dt = Math.min((now - lastTime) / 16.667, 2);
    lastTime = now;
    update(dt);
    draw();
    if (state === "playing") requestAnimationFrame(loop);
  }

  function jump() {
    if (state === "playing" && player.onGround) {
      player.vy = -11.5;
      player.onGround = false;
      playTone(300, 0.08, "triangle", 0.02);
    }
  }

  function update(dt) {
    const move = (keys.has("ArrowRight") || keys.has("d") || keys.has("D") || keys.has("right") ? 1 : 0) -
      (keys.has("ArrowLeft") || keys.has("a") || keys.has("A") || keys.has("left") ? 1 : 0);
    player.vx = move * (4.1 + level * 0.15);
    player.x = Math.max(12, Math.min(W - player.w - 12, player.x + player.vx * dt));
    if (move !== 0 && player.onGround) player.walk += Math.abs(player.vx) * 0.09 * dt;

    player.vy += 0.52 * dt;
    player.y += player.vy * dt;
    if (player.y + player.h >= FLOOR) {
      player.y = FLOOR - player.h;
      player.vy = 0;
      player.onGround = true;
    }
    if (player.invulnerable > 0) player.invulnerable -= dt;

    for (const orb of orbs) {
      orb.phase += 0.045 * dt;
      if (!orb.taken && circleRect(orb.x, orb.y + Math.sin(orb.phase) * 5, orb.r, player)) {
        orb.taken = true;
        energy++;
        score += 100;
        burst(orb.x, orb.y, "#62e8db");
        playTone(520 + energy * 24, 0.09, "sine");
        updateHud();
        if (energy >= target) {
          finishLevel();
          return;
        }
        if (orbs.filter(item => !item.taken).length < 3) {
          spawnOrb(650 + Math.random() * 180, 270 + Math.random() * 100);
        }
      }
    }

    for (const crystal of crystals) {
      crystal.phase += 0.05 * dt;
      if (!crystal.taken && circleRect(crystal.x, crystal.y + Math.sin(crystal.phase) * 6, crystal.r, player)) {
        crystal.taken = true;
        score += 250;
        burst(crystal.x, crystal.y, "#ffd36a");
        playTone(880, 0.16, "triangle");
        updateHud();
      }
    }

    for (const hazard of hazards) {
      hazard.phase += 0.025 * dt * hazard.speed;
      hazard.x += Math.sin(hazard.phase) * (1.2 + level * 0.15) * dt;
      hazard.y = FLOOR - hazard.h - Math.abs(Math.sin(hazard.phase * 1.35)) * (45 + level * 5);
      hazard.x = Math.max(80, Math.min(W - 80, hazard.x));
      if (player.invulnerable <= 0 && rectsOverlap(player, hazard)) {
        lives--;
        player.invulnerable = 85;
        player.vy = -7;
        player.x = Math.max(12, Math.min(W - player.w - 12, player.x + (player.x < hazard.x ? -35 : 35)));
        burst(player.x + player.w / 2, player.y + player.h / 2, "#ff7b9d");
        playTone(130, 0.18, "square", 0.025);
        updateHud();
        if (lives <= 0) {
          endGame();
          return;
        }
      }
    }

    particles = particles.filter(p => p.life > 0);
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
  }

  function circleRect(cx, cy, r, rect) {
    const x = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const y = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    return (cx - x) ** 2 + (cy - y) ** 2 < r ** 2;
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function burst(x, y, color) {
    for (let i = 0; i < 12; i++) {
      const angle = Math.PI * 2 * i / 12;
      particles.push({
        x, y,
        vx: Math.cos(angle) * (1 + Math.random() * 2),
        vy: Math.sin(angle) * (1 + Math.random() * 2),
        life: 24,
        color
      });
    }
  }

  function drawBackground() {
    const config = LEVELS[level - 1];
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, config.top);
    gradient.addColorStop(1, config.bottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#8195c012";
    ctx.lineWidth = 1;
    for (let x = 25; x < W; x += 45) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FLOOR); ctx.stroke();
    }
    for (let y = 25; y < FLOOR; y += 45) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    for (let i = 0; i < 34; i++) {
      const x = (i * 173 + 37) % W;
      const y = (i * 79 + 19) % 390;
      ctx.fillStyle = "#b9d8ff55";
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = "#1a3150";
    ctx.fillRect(0, FLOOR, W, H - FLOOR);
    ctx.fillStyle = config.accent;
    ctx.fillRect(0, FLOOR, W, 3);
    ctx.fillStyle = "#345071";
    for (let x = 0; x < W; x += 36) ctx.fillRect(x + 8, FLOOR + 18, 15, 2);
  }

  function drawOrb(orb) {
    if (orb.taken) return;
    const y = orb.y + Math.sin(orb.phase) * 5;
    const glow = ctx.createRadialGradient(orb.x, y, 1, orb.x, y, 23);
    glow.addColorStop(0, "#62e8db77");
    glow.addColorStop(1, "#62e8db00");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(orb.x, y, 23, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#b9fff4";
    ctx.beginPath(); ctx.arc(orb.x, y, orb.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#62e8db";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(orb.x, y, orb.r + 4, 0, Math.PI * 2); ctx.stroke();
  }

  function drawCrystal(crystal) {
    if (crystal.taken) return;
    const y = crystal.y + Math.sin(crystal.phase) * 6;
    ctx.save();
    ctx.translate(crystal.x, y);
    ctx.rotate(crystal.phase * 0.35);
    ctx.shadowColor = "#ffd36a";
    ctx.shadowBlur = 20;
    ctx.fillStyle = "#ffd36a";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? 13 : 6;
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    if (player.invulnerable > 0 && Math.floor(player.invulnerable / 5) % 2 === 0) return;
    const bob = player.onGround && Math.abs(player.vx) > 0 ? Math.sin(player.walk) * 2 : 0;
    ctx.save();
    ctx.shadowColor = "#a18bff";
    ctx.shadowBlur = 18;
    const g = ctx.createLinearGradient(player.x, player.y, player.x + player.w, player.y + player.h);
    g.addColorStop(0, "#d5caff");
    g.addColorStop(1, "#8d77f4");
    ctx.fillStyle = g;
    roundRect(player.x, player.y + bob, player.w, player.h, 9);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#172044";
    ctx.fillRect(player.x + 7, player.y + 12 + bob, 5, 5);
    ctx.fillRect(player.x + 19, player.y + 12 + bob, 5, 5);
    ctx.fillStyle = "#62e8db";
    ctx.fillRect(player.x + 10, player.y + 27 + bob, 11, 3);
    ctx.fillStyle = "#c5b8ff";
    const legSwing = player.onGround ? Math.sin(player.walk) * 3 : 0;
    ctx.fillRect(player.x + 5, player.y + 38 + bob, 7, 4 + legSwing);
    ctx.fillRect(player.x + 19, player.y + 38 + bob, 7, 4 - legSwing);
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawHazard(h) {
    ctx.save();
    ctx.shadowColor = "#ff789c";
    ctx.shadowBlur = 15;
    ctx.fillStyle = "#ff789c";
    roundRect(h.x, h.y, h.w, h.h, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#5d244b";
    ctx.fillRect(h.x + 8, h.y + 7, h.w - 16, 4);
    ctx.restore();
  }

  function draw() {
    drawBackground();
    ctx.fillStyle = "#7d91b9";
    ctx.font = "11px monospace";
    ctx.fillText("ISOTOPE PANTOGRAPH  /  " + LEVELS[level - 1].name, 22, 28);
    ctx.fillStyle = "#9aabc9";
    ctx.fillText("ENERGY " + energy + " / " + target, W - 165, 28);
    orbs.forEach(drawOrb);
    crystals.forEach(drawCrystal);
    hazards.forEach(drawHazard);
    drawPlayer();
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 24);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 4, 4);
    }
    ctx.globalAlpha = 1;
    if (state === "ready") {
      ctx.fillStyle = "#d9e7ff";
      ctx.font = "14px monospace";
      ctx.fillText("PRESS START TO BEGIN", W / 2 - 90, H - 25);
    }
  }

  window.addEventListener("keydown", event => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", " ", "Spacebar"].includes(event.key)) event.preventDefault();
    keys.add(event.key);
    if (event.key === " " || event.key === "ArrowUp" || event.key === "w" || event.key === "W") jump();
    if (event.key === "Escape") togglePause();
  });
  window.addEventListener("keyup", event => keys.delete(event.key));
  window.addEventListener("blur", () => keys.clear());

  touchButtons.forEach(button => {
    const control = button.dataset.control;
    const press = event => {
      event.preventDefault();
      button.classList.add("pressed");
      if (control === "jump") jump();
      else keys.add(control);
      if (button.setPointerCapture && event.pointerId !== undefined) button.setPointerCapture(event.pointerId);
    };
    const release = event => {
      event.preventDefault();
      button.classList.remove("pressed");
      if (control !== "jump") keys.delete(control);
    };
    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  });

  startButton.addEventListener("click", startGame);
  pauseButton.addEventListener("click", togglePause);
  restartButton.addEventListener("click", () => {
    newGame();
    state = "ready";
    pauseButton.disabled = true;
    showOverlay("FRESH START", "Enter the chamber", "Collect isotope orbs and bonus crystals across four unique research zones.", "Start mission");
  });
  soundButton.addEventListener("click", () => {
    soundOn = !soundOn;
    soundButton.textContent = "Sound: " + (soundOn ? "On" : "Off");
    soundButton.setAttribute("aria-pressed", String(soundOn));
    if (soundOn) playTone(600, 0.08);
  });

  newGame();
  updateHud();
  showOverlay("READY, EXPLORER?", "Enter the chamber",
    "Collect isotope orbs and golden bonus crystals across four unique research zones.", "Start mission");
})();