(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const $ = (id) => document.getElementById(id);
  const ui = {
    score: $("score"), energy: $("energy"), lives: $("lives"), level: $("level"),
    best: $("best-score"), layer: $("screen-layer"), card: $("screen-card"),
    pause: $("pause-button"), restart: $("restart-button"), menu: $("menu-button"),
    sound: $("header-sound"), toast: $("toast")
  };

  const VIEW_W = canvas.width;
  const VIEW_H = canvas.height;
  const FLOOR_Y = 470;
  const WORLD_W = 1840;
  const GRAVITY = 0.62;
  const LEVELS = [
    {
      name: "NEON LAB", subtitle: "The abandoned training facility",
      target: 6, lives: 3, accent: "#66eadb", sky: ["#102d48", "#091426"],
      platforms: [[220,380,150,18],[455,325,145,18],[700,375,150,18],[960,315,155,18],[1230,365,160,18],[1510,320,150,18]],
      orbs: [[150,420],[275,338],[500,282],[755,333],[1015,272],[1280,323],[1555,277],[1690,420]],
      crystals: [[590,275],[1390,275]],
      hazards: [[380,438,330,430,1.1],[860,438,790,900,1.25],[1430,438,1370,1480,1.35]],
      tutorial: "Training zone: move, jump, collect six isotope cells, then enter the exit portal."
    },
    {
      name: "CRYO VAULT", subtitle: "A frozen archive of unstable energy",
      target: 7, lives: 3, accent: "#82caff", sky: ["#1a3159", "#0a142d"],
      platforms: [[170,390,130,18],[370,330,135,18],[575,270,130,18],[790,350,145,18],[1030,290,145,18],[1270,350,140,18],[1510,285,150,18]],
      orbs: [[110,420],[210,348],[415,298],[620,238],[835,318],[1075,258],[1315,318],[1555,253],[1730,420]],
      crystals: [[505,270],[1160,230],[1640,220]],
      hazards: [[315,438,260,370,1.4],[720,438,665,775,1.5],[1120,438,1060,1180,1.55],[1480,438,1410,1540,1.65]],
      tutorial: "Cryo warning: the drones move faster. Use the raised platforms to cross the vault safely."
    },
    {
      name: "SOLAR REACTOR", subtitle: "The overheated power distribution deck",
      target: 8, lives: 3, accent: "#ffb36f", sky: ["#482b42", "#1a112b"],
      platforms: [[190,370,130,18],[390,300,120,18],[585,365,130,18],[790,285,125,18],[1000,355,130,18],[1210,275,135,18],[1430,350,125,18],[1620,285,120,18]],
      orbs: [[110,420],[230,328],[430,258],[630,323],[835,243],[1045,313],[1250,233],[1470,308],[1660,243],[1770,420]],
      crystals: [[510,245],[920,225],[1370,215],[1700,220]],
      hazards: [[330,438,270,390,1.7],[690,438,620,760,1.8],[980,438,910,1050,1.9],[1320,438,1250,1390,2.0],[1590,438,1530,1660,2.05]],
      tutorial: "Reactor warning: more drones patrol the deck. Watch their movement and keep momentum."
    },
    {
      name: "QUANTUM CORE", subtitle: "The unstable heart of the Pantograph",
      target: 9, lives: 3, accent: "#ff83c1", sky: ["#43234f", "#170e2c"],
      platforms: [[150,390,125,18],[345,315,120,18],[535,245,120,18],[730,330,125,18],[925,255,120,18],[1120,335,125,18],[1315,255,120,18],[1510,330,125,18],[1690,255,110,18]],
      orbs: [[95,420],[190,348],[390,273],[580,203],[775,288],[970,213],[1165,293],[1360,213],[1555,288],[1735,213],[1790,420]],
      crystals: [[465,235],[850,215],[1240,215],[1640,215],[1770,170]],
      hazards: [[280,438,220,340,2.0],[640,438,570,710,2.1],[900,438,830,970,2.15],[1190,438,1120,1260,2.2],[1460,438,1390,1530,2.3],[1690,438,1620,1760,2.4]],
      tutorial: "Final protocol: recover nine isotope cells, avoid the drone network, and reach the core portal."
    }
  ];

  const input = new Set();
  const touch = new Set();
  let state = "menu";
  let levelIndex = 0;
  let score = 0;
  let lives = 3;
  let energy = 0;
  let best = readNumber("ip-best", 0);
  let unlocked = Math.max(1, Math.min(4, readNumber("ip-unlocked", 1)));
  let soundOn = readBoolean("ip-sound", true);
  let player = null;
  let platforms = [];
  let orbs = [];
  let crystals = [];
  let hazards = [];
  let particles = [];
  let exit = null;
  let cameraX = 0;
  let lastTime = 0;
  let audio = null;
  let toastTimer = 0;
  let animFrame = 0;

  function readNumber(key, fallback) {
    try { const n = Number(localStorage.getItem(key)); return Number.isFinite(n) && n > 0 ? n : fallback; }
    catch (_) { return fallback; }
  }
  function readBoolean(key, fallback) {
    try { const value = localStorage.getItem(key); return value === null ? fallback : value === "true"; }
    catch (_) { return fallback; }
  }
  function persist(key, value) { try { localStorage.setItem(key, String(value)); } catch (_) {} }
  function setBest() {
    if (score > best) { best = score; persist("ip-best", best); }
    ui.best.textContent = String(best).padStart(5, "0");
  }
  function tone(freq, duration = .09, type = "sine", volume = .025) {
    if (!soundOn) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audio = audio || new Audio();
      if (audio.state === "suspended") audio.resume();
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, audio.currentTime);
      gain.gain.setValueAtTime(volume, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
      osc.connect(gain); gain.connect(audio.destination);
      osc.start(); osc.stop(audio.currentTime + duration);
    } catch (_) {}
  }
  function beepSequence() { tone(520,.12,"triangle"); window.setTimeout(() => tone(690,.16,"triangle"),110); window.setTimeout(() => tone(880,.2,"triangle"),220); }

  function updateHud() {
    const config = LEVELS[levelIndex];
    ui.score.textContent = String(score).padStart(5, "0");
    ui.energy.textContent = energy + " / " + config.target;
    ui.lives.textContent = "♥ ".repeat(Math.max(0,lives)).trim() || "—";
    ui.lives.setAttribute("aria-label", lives + " lives");
    ui.level.textContent = String(levelIndex + 1).padStart(2,"0") + " / 04";
    ui.best.textContent = String(best).padStart(5,"0");
  }
  function setState(next) {
    state = next;
    ui.pause.disabled = next !== "playing" && next !== "paused";
    ui.pause.textContent = next === "paused" ? "Resume" : "Pause";
  }
  function showScreen(markup, wide = false) {
    ui.card.classList.toggle("wide", wide);
    ui.card.innerHTML = markup;
    ui.layer.classList.remove("hidden");
    ui.layer.scrollTop = 0;
  }
  function hideScreen() { ui.layer.classList.add("hidden"); }
  function button(label, action, primary = false) {
    return '<button type="button" class="' + (primary ? "primary-button" : "secondary-button") + '" data-action="' + action + '">' + label + '</button>';
  }
  function mainMenu() {
    setState("menu");
    showScreen(
      '<p class="eyebrow">WELCOME, EXPLORER</p><h2>Isotope Pantograph</h2>' +
      '<p class="screen-copy">The facility is offline. Recover the isotope cells from four research zones and restart the quantum core.</p>' +
      '<div class="button-row">' + button("Start mission →","start",true) + button("Choose zone","select") + '</div>' +
      '<div class="button-row">' + button("How to play","instructions") + button("Settings","settings") + '</div>' +
      '<p class="screen-copy">Zones unlocked: ' + unlocked + ' / 4 &nbsp;·&nbsp; Best score: ' + best + '</p>'
    );
  }
  function levelSelect() {
    setState("select");
    const cards = LEVELS.map((level, i) => {
      const locked = i + 1 > unlocked;
      const tags = ["BEGINNER","INTERMEDIATE","ADVANCED","EXPERT"];
      return '<button type="button" class="level-button ' + (i === levelIndex ? "current" : "") + '" data-action="level" data-level="' + i + '"' + (locked ? " disabled" : "") + '>' +
        '<small>ZONE 0' + (i+1) + ' · ' + tags[i] + '</small><strong>' + level.name + '</strong><small>' + (locked ? "LOCKED — COMPLETE PREVIOUS ZONE" : level.subtitle) + '</small></button>';
    }).join("");
    showScreen('<p class="eyebrow">MISSION SELECT</p><h2>Choose a research zone</h2><p class="screen-copy">Complete a zone to unlock the next one. Your progress is saved on this device.</p><div class="menu-grid">' + cards + '</div><div class="button-row">' + button("Back to menu","menu") + '</div>', true);
  }
  function instructions() {
    setState("instructions");
    showScreen('<p class="eyebrow">FIELD MANUAL</p><h2>How to play</h2><div class="screen-list">' +
      '<div><b>MOVE</b> — Arrow keys or A / D. On phones, use the left and right buttons.</div>' +
      '<div><b>JUMP</b> — Space, W, or Up arrow. Use jumps to reach raised platforms and avoid drones.</div>' +
      '<div><b>RECOVER</b> — Collect the required glowing isotope cells. Golden crystals award bonus points.</div>' +
      '<div><b>EXIT</b> — Reach the glowing portal at the far end after collecting the required isotope cells.</div>' +
      '<div><b>SURVIVE</b> — Contact with a drone costs one life. You have three attempts in each zone.</div>' +
      '<div><b>PAUSE</b> — Press Escape or use the Pause button. Your zone progress is preserved.</div>' +
      '</div><div class="button-row">' + button("Back to menu","menu",true) + '</div>');
  }
  function settings() {
    setState("settings");
    showScreen('<p class="eyebrow">SYSTEM CONFIGURATION</p><h2>Settings</h2>' +
      '<div class="setting-row"><span>Sound effects</span><button type="button" class="toggle-button" data-action="sound">' + (soundOn ? "ON" : "OFF") + '</button></div>' +
      '<div class="setting-row"><span>Saved progress</span><strong>' + unlocked + ' / 4 zones unlocked</strong></div>' +
      '<div class="setting-row"><span>Best score</span><strong>' + best + '</strong></div>' +
      '<div class="button-row">' + button("Back to menu","menu",true) + '</div>');
  }
  function pauseScreen() {
    setState("paused");
    showScreen('<p class="eyebrow">MISSION PAUSED</p><h2>Take a breather</h2><p class="screen-copy">Your position, score, and collected cells are safe.</p><div class="button-row">' +
      button("Resume mission","resume",true) + button("Restart zone","restart") + '</div><div class="button-row">' + button("Settings","settings") + button("Main menu","menu") + '</div>');
  }
  function gameOverScreen() {
    setState("gameover"); setBest();
    showScreen('<p class="eyebrow">SIGNAL LOST</p><h2>Zone failed</h2><p class="screen-copy">You collected ' + energy + ' of ' + LEVELS[levelIndex].target + ' isotope cells. Final score: ' + score + '.</p><div class="button-row">' +
      button("Try this zone again","retry",true) + button("Choose zone","select") + '</div><div class="button-row">' + button("Main menu","menu") + '</div>');
  }
  function completedScreen() {
    setState("complete"); setBest();
    const final = levelIndex === LEVELS.length - 1;
    showScreen('<p class="eyebrow">' + (final ? "FACILITY RESTORED" : "ZONE COMPLETE") + '</p><h2>' + (final ? "You saved the Pantograph!" : LEVELS[levelIndex].name + " secured") + '</h2>' +
      '<p class="screen-copy">' + (final ? "All four research zones are complete. The quantum core is stable!" : "Zone clear bonus: 500 points. The next research zone is now unlocked.") + '<br>Score: ' + score + ' · Best: ' + best + '</p>' +
      '<div class="button-row">' + (final ? button("Play again","retry",true) : button("Continue to next zone →","next",true)) + button("Zone select","select") + '</div>' +
      '<div class="button-row">' + button("Main menu","menu") + '</div>');
  }

  function loadLevel(index, freshLives = false) {
    levelIndex = index;
    const config = LEVELS[index];
    if (freshLives) lives = config.lives;
    energy = 0;
    cameraX = 0;
    particles = [];
    platforms = config.platforms.map(([x,y,w,h]) => ({x,y,w,h}));
    orbs = config.orbs.map(([x,y],i) => ({x,y,r:9,phase:i*.8,taken:false}));
    crystals = config.crystals.map(([x,y],i) => ({x,y,r:11,phase:i*1.3,taken:false}));
    hazards = config.hazards.map(([x,y,min,max,speed],i) => ({x,y,w:34,h:25,min,max,baseX:x,speed,phase:i*1.8}));
    exit = {x:WORLD_W-95,y:FLOOR_Y-78,w:48,h:78};
    player = {x:55,y:FLOOR_Y-48,w:30,h:48,vx:0,vy:0,onGround:true,invulnerable:0,walk:0,checkpointX:55};
    updateHud();
    draw();
  }
  function startMission() {
    score = 0;
    const startAt = Math.max(0, Math.min(unlocked-1, levelIndex));
    loadLevel(startAt,true);
    setState("playing"); hideScreen();
    if (startAt === 0) toast("Collect six isotope cells, then find the exit portal.");
    lastTime = performance.now();
    requestLoop();
  }
  function beginSelected(index) {
    if (index + 1 > unlocked) return;
    score = 0; loadLevel(index,true); setState("playing"); hideScreen();
    toast(LEVELS[index].tutorial);
    lastTime = performance.now(); requestLoop();
  }
  function restartLevel() {
    loadLevel(levelIndex,true); setState("playing"); hideScreen();
    lastTime = performance.now(); requestLoop();
    toast("Zone restarted.");
  }
  function resume() {
    setState("playing"); hideScreen(); lastTime = performance.now(); requestLoop();
  }
  function requestLoop() {
    if (animFrame) cancelAnimationFrame(animFrame);
    animFrame = requestAnimationFrame(loop);
  }
  function toast(message) {
    ui.toast.textContent = message;
    ui.toast.classList.add("visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => ui.toast.classList.remove("visible"), 2600);
  }

  function jump() {
    if (state !== "playing" || !player || !player.onGround) return;
    player.vy = -13.1; player.onGround = false;
    tone(310,.07,"triangle",.018);
  }
  function moveAxis(dt) {
    const right = input.has("right") || touch.has("right");
    const left = input.has("left") || touch.has("left");
    const direction = (right ? 1 : 0) - (left ? 1 : 0);
    player.vx = direction * 4.25;
    player.x = Math.max(0,Math.min(WORLD_W-player.w,player.x+player.vx*dt));
    if (direction && player.onGround) player.walk += Math.abs(player.vx)*.1*dt;
    player.vy = Math.min(15,player.vy + GRAVITY*dt);
    const oldY = player.y;
    player.y += player.vy*dt;
    player.onGround = false;
    if (player.y+player.h >= FLOOR_Y) {
      player.y=FLOOR_Y-player.h; player.vy=0; player.onGround=true;
    }
    if (player.vy >= 0) {
      for (const p of platforms) {
        const overlapsX = player.x+player.w > p.x && player.x < p.x+p.w;
        const crossedTop = oldY+player.h <= p.y+5 && player.y+player.h >= p.y;
        if (overlapsX && crossedTop) {
          player.y=p.y-player.h; player.vy=0; player.onGround=true;
        }
      }
    }
    if (player.invulnerable > 0) player.invulnerable -= dt/60;
  }
  function overlap(a,b) {
    return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
  }
  function collectItems() {
    for (const orb of orbs) {
      if (!orb.taken && overlap({x:player.x,y:player.y,w:player.w,h:player.h},{x:orb.x-orb.r,y:orb.y-orb.r,w:orb.r*2,h:orb.r*2})) {
        orb.taken=true; energy++; score+=100; burst(orb.x,orb.y,LEVELS[levelIndex].accent);
        tone(520+energy*22,.08); updateHud();
      }
    }
    for (const crystal of crystals) {
      if (!crystal.taken && overlap(player,{x:crystal.x-crystal.r,y:crystal.y-crystal.r,w:crystal.r*2,h:crystal.r*2})) {
        crystal.taken=true; score+=250; burst(crystal.x,crystal.y,"#ffd36a"); tone(850,.14,"triangle"); updateHud();
        toast("Bonus crystal +250");
      }
    }
  }
  function hitHazard() {
    if (player.invulnerable > 0) return;
    for (const hazard of hazards) {
      if (overlap(player,hazard)) {
        lives--; player.invulnerable=1.35; player.x=player.checkpointX; player.y=FLOOR_Y-player.h; player.vy=0;
        burst(player.x+15,player.y+20,"#ff7b9d"); tone(145,.18,"square",.025); updateHud();
        if (lives<=0) gameOverScreen();
        else toast("Drone contact! One life lost.");
        return;
      }
    }
  }
  function checkExit() {
    if (!overlap(player,exit)) return;
    const config=LEVELS[levelIndex];
    if (energy < config.target) {
      toast("Exit locked — recover " + (config.target-energy) + " more isotope cell(s).");
      player.x=Math.min(player.x,exit.x-player.w-3);
      return;
    }
    score+=500; unlocked=Math.max(unlocked,Math.min(4,levelIndex+2));
    persist("ip-unlocked",unlocked); setBest(); beepSequence();
    if (levelIndex===LEVELS.length-1) completedScreen();
    else completedScreen();
  }
  function updateHazards(dt) {
    for (const h of hazards) {
      h.phase += .035*h.speed*dt;
      h.x = h.min + (h.max-h.min)*(0.5+0.5*Math.sin(h.phase));
      h.y = FLOOR_Y-h.h-Math.abs(Math.sin(h.phase*1.4))*22;
    }
  }
  function burst(x,y,color) {
    for(let i=0;i<13;i++) {
      const a=Math.PI*2*i/13, speed=1+Math.random()*2.2;
      particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:25,color});
    }
  }
  function update(dt) {
    moveAxis(dt); updateHazards(dt); collectItems(); hitHazard();
    if(state!=="playing") return;
    checkExit();
    for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;}
    particles=particles.filter(p=>p.life>0);
    const desired=Math.max(0,Math.min(WORLD_W-VIEW_W,player.x-VIEW_W*.36));
    cameraX += (desired-cameraX)*Math.min(1,.12*dt);
    updateHud();
  }
  function loop(now) {
    if(state!=="playing") return;
    const dt=Math.min(2.2,Math.max(.5,(now-lastTime)/16.667)); lastTime=now;
    update(dt); draw();
    if(state==="playing") animFrame=requestAnimationFrame(loop);
  }

  function rounded(x,y,w,h,r) {
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r);
  }
  function drawBackground() {
    const config=LEVELS[levelIndex], gradient=ctx.createLinearGradient(0,0,0,VIEW_H);
    gradient.addColorStop(0,config.sky[0]); gradient.addColorStop(1,config.sky[1]);
    ctx.fillStyle=gradient; ctx.fillRect(0,0,VIEW_W,VIEW_H);
    ctx.save(); ctx.translate(-cameraX*.22,0);
    ctx.fillStyle="#c2d7ff12";
    for(let i=0;i<16;i++){
      const x=i*150+40, y=75+(i%4)*35;
      ctx.beginPath();ctx.arc(x,y,28+(i%3)*10,0,Math.PI*2);ctx.fill();
    }
    ctx.strokeStyle="#b6d2ff13";ctx.lineWidth=1;
    for(let x=0;x<WORLD_W;x+=54){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,VIEW_H);ctx.stroke();}
    ctx.restore();
    ctx.fillStyle="#ffffff0b";
    for(let i=0;i<50;i++){const x=(i*173+31-cameraX*.4)%VIEW_W;const y=(i*71+23)%410;ctx.fillRect((x+VIEW_W)%VIEW_W,y,2,2);}
  }
  function drawWorld() {
    ctx.save();ctx.translate(-cameraX,0);
    const config=LEVELS[levelIndex];
    ctx.fillStyle="#142743";ctx.fillRect(0,FLOOR_Y,WORLD_W,VIEW_H-FLOOR_Y);
    ctx.fillStyle=config.accent;ctx.fillRect(0,FLOOR_Y,WORLD_W,4);
    ctx.fillStyle="#7892b522";
    for(let x=0;x<WORLD_W;x+=42)ctx.fillRect(x+8,FLOOR_Y+22,20,3);
    for(const p of platforms){
      ctx.shadowColor=config.accent;ctx.shadowBlur=12;ctx.fillStyle="#263b5d";
      rounded(p.x,p.y,p.w,p.h,6);ctx.fill();ctx.shadowBlur=0;
      ctx.fillStyle=config.accent;ctx.fillRect(p.x+5,p.y,p.w-10,3);
      ctx.fillStyle="#ffffff12";ctx.fillRect(p.x+12,p.y+8,p.w-24,2);
    }
    for(const orb of orbs)if(!orb.taken){
      const y=orb.y+Math.sin(performance.now()/260+orb.phase)*5;
      const glow=ctx.createRadialGradient(orb.x,y,1,orb.x,y,25);
      glow.addColorStop(0,config.accent+"99");glow.addColorStop(1,config.accent+"00");
      ctx.fillStyle=glow;ctx.beginPath();ctx.arc(orb.x,y,25,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#eaffff";ctx.beginPath();ctx.arc(orb.x,y,orb.r,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle=config.accent;ctx.lineWidth=2;ctx.beginPath();ctx.arc(orb.x,y,orb.r+4,0,Math.PI*2);ctx.stroke();
    }
    for(const c of crystals)if(!c.taken){
      const y=c.y+Math.sin(performance.now()/230+c.phase)*5;
      ctx.save();ctx.translate(c.x,y);ctx.rotate(performance.now()/700+c.phase);ctx.shadowColor="#ffd36a";ctx.shadowBlur=18;ctx.fillStyle="#ffd36a";
      ctx.beginPath();for(let i=0;i<10;i++){const r=i%2?6:13,a=-Math.PI/2+i*Math.PI/5;const x=Math.cos(a)*r,yy=Math.sin(a)*r;i?ctx.lineTo(x,yy):ctx.moveTo(x,yy);}ctx.closePath();ctx.fill();ctx.restore();
    }
    for(const h of hazards){
      ctx.save();ctx.shadowColor="#ff789c";ctx.shadowBlur=15;ctx.fillStyle="#ff789c";rounded(h.x,h.y,h.w,h.h,7);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle="#5b2548";ctx.fillRect(h.x+8,h.y+8,h.w-16,5);ctx.restore();
    }
    drawExit();
    drawPlayer();
    for(const p of particles){ctx.globalAlpha=Math.max(0,p.life/25);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,4,4);}ctx.globalAlpha=1;
    ctx.restore();
  }
  function drawExit() {
    const ready=energy>=LEVELS[levelIndex].target;
    ctx.save();ctx.shadowColor=ready?LEVELS[levelIndex].accent:"#71809c";ctx.shadowBlur=ready?24:8;
    ctx.strokeStyle=ready?LEVELS[levelIndex].accent:"#71809c";ctx.lineWidth=4;
    ctx.beginPath();ctx.roundRect(exit.x,exit.y,exit.w,exit.h,22);ctx.stroke();
    ctx.fillStyle=ready?LEVELS[levelIndex].accent+"33":"#71809c22";ctx.fill();
    ctx.fillStyle=ready?"#eaffff":"#a8b5cc";ctx.font="10px 'DM Mono'";ctx.textAlign="center";ctx.fillText(ready?"EXIT OPEN":"LOCKED",exit.x+exit.w/2,exit.y-10);ctx.textAlign="left";
    ctx.restore();
  }
  function drawPlayer() {
    if(player.invulnerable>0 && Math.floor(performance.now()/90)%2===0)return;
    const bob=player.onGround&&Math.abs(player.vx)>.1?Math.sin(player.walk)*2:0;
    ctx.save();ctx.shadowColor="#b49cff";ctx.shadowBlur=18;
    const g=ctx.createLinearGradient(player.x,player.y,player.x+player.w,player.y+player.h);
    g.addColorStop(0,"#e0d7ff");g.addColorStop(1,"#8d77f4");ctx.fillStyle=g;
    rounded(player.x,player.y+bob,player.w,player.h,9);ctx.fill();ctx.shadowBlur=0;
    ctx.fillStyle="#172044";ctx.fillRect(player.x+7,player.y+12+bob,5,5);ctx.fillRect(player.x+20,player.y+12+bob,5,5);
    ctx.fillStyle="#66eadb";ctx.fillRect(player.x+10,player.y+27+bob,11,3);
    ctx.fillStyle="#c5b8ff";const leg=player.onGround?Math.sin(player.walk)*3:0;
    ctx.fillRect(player.x+5,player.y+42+bob,7,5+leg);ctx.fillRect(player.x+19,player.y+42+bob,7,5-leg);
    ctx.restore();
  }
  function draw() {
    if(!player)return;
    drawBackground();drawWorld();
    ctx.fillStyle="#e4edff";ctx.font="11px 'DM Mono',monospace";
    ctx.fillText("ZONE 0"+(levelIndex+1)+"  /  "+LEVELS[levelIndex].name,18,24);
    ctx.fillStyle="#b4c3dd";ctx.textAlign="right";
    ctx.fillText("ISOTOPES "+energy+" / "+LEVELS[levelIndex].target,VIEW_W-18,24);ctx.textAlign="left";
  }

  function handleAction(action, target) {
    switch(action) {
      case "start": startMission(); break;
      case "select": levelSelect(); break;
      case "level": beginSelected(Number(target.dataset.level)); break;
      case "instructions": instructions(); break;
      case "settings": settings(); break;
      case "menu": mainMenu(); break;
      case "resume": resume(); break;
      case "restart": case "retry": restartLevel(); break;
      case "next": beginSelected(Math.min(3,levelIndex+1)); break;
      case "sound":
        soundOn=!soundOn;persist("ip-sound",soundOn);settings();ui.sound.textContent=soundOn?"♫":"♪";break;
    }
  }
  ui.card.addEventListener("click",event=>{
    const target=event.target.closest("[data-action]");
    if(target&&!target.disabled)handleAction(target.dataset.action,target);
  });
  ui.pause.addEventListener("click",()=>{if(state==="playing")pauseScreen();else if(state==="paused")resume();});
  ui.restart.addEventListener("click",()=>{if(state==="playing"||state==="paused"||state==="gameover")restartLevel();else startMission();});
  ui.menu.addEventListener("click",mainMenu);
  ui.sound.addEventListener("click",()=>{soundOn=!soundOn;persist("ip-sound",soundOn);ui.sound.textContent=soundOn?"♫":"♪";if(soundOn)tone(650);});
  $("home-link").addEventListener("click",event=>{event.preventDefault();mainMenu();});
  document.querySelectorAll(".touch-button").forEach(button=>{
    const control=button.dataset.control;
    const down=event=>{event.preventDefault();button.classList.add("pressed");if(control==="jump")jump();else touch.add(control);if(button.setPointerCapture&&event.pointerId!==undefined)button.setPointerCapture(event.pointerId);};
    const up=event=>{event.preventDefault();button.classList.remove("pressed");touch.delete(control);};
    button.addEventListener("pointerdown",down);button.addEventListener("pointerup",up);button.addEventListener("pointercancel",up);button.addEventListener("lostpointercapture",up);
  });
  window.addEventListener("keydown",event=>{
    const key=event.key;
    if(["ArrowLeft","ArrowRight","ArrowUp"," ","Spacebar"].includes(key))event.preventDefault();
    if(key==="Escape"){if(state==="playing")pauseScreen();else if(state==="paused")resume();return;}
    if(["ArrowLeft","a","A"].includes(key))input.add("left");
    if(["ArrowRight","d","D"].includes(key))input.add("right");
    if([" ","ArrowUp","w","W"].includes(key)&&!event.repeat)jump();
    if((key==="Enter"||key===" ")&&!ui.layer.classList.contains("hidden")) {
      const primary=ui.card.querySelector(".primary-button");if(primary&&!["settings","instructions"].includes(state))primary.click();
    }
  });
  window.addEventListener("keyup",event=>{
    if(["ArrowLeft","a","A"].includes(event.key))input.delete("left");
    if(["ArrowRight","d","D"].includes(event.key))input.delete("right");
  });
  window.addEventListener("blur",()=>{input.clear();touch.clear();if(state==="playing")pauseScreen();});

  loadLevel(0,true);
  ui.sound.textContent=soundOn?"♫":"♪";
  mainMenu();
  updateHud();
})();