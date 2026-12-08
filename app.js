/**
 * 2026 · 四季风语 — 莫奈/约瑟夫·鲍勒油画底图 × 极简自然飘落引擎（纯静态 GitHub Pages 版）
 * - 自动加载 bg/ 目录下的 spring / summer / autumn / winter 油画风景图（支持 jpg/png/webp）
 * - 极简自然融入：无生硬白圈、绝不躲避鼠标，藏着回忆的飘落物只带温柔暖金柔光
 * - 点击屏幕任意飘落物即可翻开回忆录，按住划动轻柔起风
 */
(function () {
  "use strict";

  const SITE = window.SITE_CONFIG || {};
  const RAW_MEMORIES = Array.isArray(window.MEMORIES) ? window.MEMORIES : [];

  const SEASONS = {
    spring: {
      label: "🌸 春 · 花海",
      shortLabel: "🌸 春",
      hint: "花瓣正慢慢飘落 · 点击飘落的花瓣即可打开春天回忆",
      // 未放底图时的莫奈睡莲柔美色块过渡（绝无丑陋代码树）
      fallbackGrad: ["#9bb7e8", "#d7c4e6", "#f2d6e0", "#8fb88c"],
      particleCount: 38
    },
    summer: {
      label: "🌊 夏 · 海边",
      shortLabel: "🌊 夏",
      hint: "海风吹来微光与泡泡 · 点击飘浮的光点即可打开夏天回忆",
      fallbackGrad: ["#4d96d6", "#8ac7e8", "#c8e6f2", "#5fa8c4"],
      particleCount: 36
    },
    autumn: {
      label: "🍁 秋 · 红枫",
      shortLabel: "🍁 秋",
      hint: "红枫叶正慢慢落下 · 点击任意枫叶即可打开秋天回忆",
      fallbackGrad: ["#3e7fc9", "#84b6e3", "#e8c8a8", "#9cb268"],
      particleCount: 38
    },
    winter: {
      label: "❄️ 冬 · 圣诞初雪",
      shortLabel: "❄️ 冬",
      hint: "初雪在冬日暖阳里慢慢飘落 · 点击雪花打开回忆（右上角可放烟花）",
      fallbackGrad: ["#d9e2ec", "#f5e3ba", "#e2cfd9", "#c8d0e2"],
      particleCount: 52
    }
  };

  // 自动探测并加载 bg/<season>.jpg / .png / .webp 油画底图
  const bgImages = {};
  const bgNames = ["spring", "summer", "autumn", "winter"];
  const bgExts = ["jpg", "png", "webp", "jpeg"];

  function tryLoadSeasonBg(season, extIdx = 0) {
    if (extIdx >= bgExts.length) return;
    const img = new Image();
    img.onload = () => {
      bgImages[season] = img;
      if (season === "gallery" && galleryWall) {
        galleryWall.style.setProperty("--gallery-bg-img", `url("${img.src}")`);
        galleryWall.classList.add("has-painting-bg");
      }
    };
    img.onerror = () => {
      tryLoadSeasonBg(season, extIdx + 1);
    };
    img.src = `./bg/${season}.${bgExts[extIdx]}`;
  }
  bgNames.forEach((s) => tryLoadSeasonBg(s, 0));

  // 为未填写自定义照片的回忆生成柔美油画色块占位图
  function makeScenicDataUri(season, dateText) {
    const map = {
      spring: ["#a3bce8", "#e2c8e4", "#f4d8e2", "SPRING"],
      summer: ["#3e88cc", "#7ec4e8", "#d6eef6", "SUMMER"],
      autumn: ["#3c7ec8", "#8ebae6", "#e08452", "AUTUMN"],
      winter: ["#dce4ee", "#f8e2b2", "#d0c8dc", "WINTER"]
    };
    const [c1, c2, c3, word] = map[season] || map.autumn;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${c1}"/>
          <stop offset="55%" stop-color="${c2}"/>
          <stop offset="100%" stop-color="${c3}"/>
        </linearGradient>
      </defs>
      <rect width="800" height="520" fill="url(#g)"/>
      <text x="44" y="472" fill="rgba(255,255,255,0.92)" font-family="Georgia,serif" font-size="22" letter-spacing="4">${word} · ${dateText || "2026"}</text>
    </svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  const memories = RAW_MEMORIES.map((m, idx) => ({
    id: m.id || `mem-${idx + 1}`,
    season: SEASONS[m.season] ? m.season : "autumn",
    date: m.date || "2026",
    title: m.title || "",
    story: m.story || "",
    photo: m.photo || makeScenicDataUri(m.season || "autumn", m.date),
    author: m.author || "2026 的我",
    whisper: m.whisper || ""
  }));

  let currentSeason = document.body.getAttribute("data-season") || "autumn";
  let prevSeason = currentSeason;
  let seasonFade = 1; // 0 -> 1 丝滑淡入切换四季油画
  let activeStoryMemory = null;
  let cycleCatchIndex = 0;

  // DOM 引用
  const canvas = document.getElementById("sky-canvas");
  const ctx = canvas.getContext("2d");

  const elSiteTitle = document.getElementById("site-title");
  const elSiteSubtitle = document.getElementById("site-subtitle");
  const elMemoryCount = document.getElementById("memory-count");
  const elGestureHint = document.getElementById("gesture-hint");
  const elPoeticHint = document.getElementById("season-poetic-hint");
  const elToast = document.getElementById("toast");

  const btnMusic = document.getElementById("btn-music");
  const btnFireworks = document.getElementById("btn-fireworks");
  const btnCount = document.getElementById("btn-count");
  const btnCatch = document.getElementById("btn-catch");
  const btnOpenDrawer = document.getElementById("btn-open-drawer");

  const storyModal = document.getElementById("story-modal");
  const btnCloseStory = document.getElementById("btn-close-story");
  const whisperLockView = document.getElementById("whisper-lock-view");
  const whisperFromHint = document.getElementById("whisper-from-hint");
  const whisperUnlockInput = document.getElementById("whisper-unlock-input");
  const btnUnlockWhisper = document.getElementById("btn-unlock-whisper");
  const whisperError = document.getElementById("whisper-error");
  const storyUnlockedView = document.getElementById("story-unlocked-view");
  const storyPhotoWrap = document.getElementById("story-photo-wrap");
  const storyPhoto = document.getElementById("story-photo");
  const storySeasonTag = document.getElementById("story-season-tag");
  const storyDate = document.getElementById("story-date");
  const storyWhisperBadge = document.getElementById("story-whisper-badge");
  const storyTitle = document.getElementById("story-title");
  const storyText = document.getElementById("story-text");
  const storyAuthor = document.getElementById("story-author");
  const btnPrevMemory = document.getElementById("btn-prev-memory");
  const btnNextMemory = document.getElementById("btn-next-memory");

  const drawerModal = document.getElementById("drawer-modal");
  const btnCloseDrawer = document.getElementById("btn-close-drawer");
  const drawerList = document.getElementById("drawer-list");

  const galleryWall = document.getElementById("gallery-wall");
  const studioDust = document.getElementById("studio-dust");
  const photoWallGrid = document.getElementById("photo-wall-grid");
  const galleryFilters = document.getElementById("gallery-filters");
  let activeGalleryFilter = "all";
  let dustInitialized = false;

  function initStudioDust() {
    if (!studioDust || dustInitialized) return;
    dustInitialized = true;
    for (let i = 0; i < 28; i++) {
      const m = document.createElement("span");
      m.className = "dust-mote";
      const size = 3 + Math.random() * 6;
      m.style.width = `${size}px`;
      m.style.height = `${size}px`;
      m.style.left = `${Math.random() * 100}%`;
      m.style.top = `${Math.random() * 100}%`;
      m.style.setProperty("--dur", `${9 + Math.random() * 10}s`);
      m.style.setProperty("--dx", `${(Math.random() - 0.5) * 46}px`);
      m.style.setProperty("--dy", `${-16 - Math.random() * 34}px`);
      m.style.setProperty("--op", `${0.28 + Math.random() * 0.45}`);
      studioDust.appendChild(m);
    }
  }

  if (SITE.siteTitle) elSiteTitle.textContent = SITE.siteTitle;
  if (SITE.siteSubtitle) elSiteSubtitle.textContent = SITE.siteSubtitle;

  let toastTimer = null;
  function showToast(msg) {
    elToast.textContent = msg;
    elToast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.add("hidden"), 2400);
  }

  // 内置八音盒轻音乐
  const musicBox = {
    ctx: null,
    playing: false,
    timer: null,
    step: 0,
    notes: [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25],
    toggle() {
      if (this.playing) this.stop();
      else this.start();
      btnMusic.classList.toggle("active", this.playing);
      showToast(this.playing ? "已开启轻音乐 · 四季八音盒" : "已关闭背景轻音乐");
    },
    start() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      this.playing = true;
      this.playNext();
      this.timer = setInterval(() => this.playNext(), 950);
    },
    stop() {
      this.playing = false;
      clearInterval(this.timer);
      this.timer = null;
    },
    playNext() {
      if (!this.playing || !this.ctx) return;
      const now = this.ctx.currentTime;
      const freq = this.notes[this.step % this.notes.length];
      this.step++;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 2.0);
    }
  };

  // =========================================================
  // 画布尺寸、油画底图渲染 & 柔和飘落粒子
  // =========================================================
  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let ambientParticles = [];
  let memoryNodes = [];
  let windTrail = [];
  let tapRipples = [];
  let fireworksEnabled = false;
  let fireworkRockets = [];
  let fireworkSparks = [];
  let lastAutoFirework = 0;

  function drawCoverImage(img, now, alpha, season) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (season === "autumn") {
      ctx.filter = "url(#autumn-sharpen) contrast(1.06) saturate(1.05)";
    }
    // 适度放大（1.065）自然藏掉右下角极小水印 + 温柔电影缓慢摇移呼吸
    const breath = 1.065 + Math.sin(now * 0.00032) * 0.012;
    const panX = Math.sin(now * 0.00022) * 12 + pointer.parX;
    const panY = Math.cos(now * 0.00018) * 6 + pointer.parY;
    const imgRatio = img.width / img.height;
    const winRatio = W / H;
    let drawW, drawH;
    if (winRatio > imgRatio) {
      drawW = W * breath;
      drawH = drawW / imgRatio;
    } else {
      drawH = H * breath;
      drawW = drawH * imgRatio;
    }
    const offsetX = (W - drawW) / 2 + panX;
    const offsetY = (H - drawH) / 2 + panY;
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    ctx.filter = "none";
    ctx.restore();
  }

  const ALL_SEASON_ORDER = ["spring", "summer", "autumn", "winter"];
  let allCycleStartTime = 0;

  function drawSeasonBackdrop(season, now, alpha) {
    if (season === "all") {
      // 全年模式：春 → 夏 → 秋 → 冬 极慢丝滑淡入淡出循环
      const holdMs = 5500; // 每季柔和停留 5.5 秒
      const fadeMs = 3500; // 3.5 秒超慢透明渐变过渡
      const slotMs = holdMs + fadeMs;
      const totalMs = slotMs * ALL_SEASON_ORDER.length;
      const elapsed = ((now - allCycleStartTime) % totalMs + totalMs) % totalMs;
      const idx = Math.floor(elapsed / slotMs);
      const nextIdx = (idx + 1) % ALL_SEASON_ORDER.length;
      const inSlot = elapsed - idx * slotMs;

      const curS = ALL_SEASON_ORDER[idx];
      const nextS = ALL_SEASON_ORDER[nextIdx];

      drawSingleSeasonBg(curS, now, alpha);
      if (inSlot > holdMs) {
        const rawT = (inSlot - holdMs) / fadeMs;
        // 平滑 S 曲线缓动，让透明度渐变如水彩化开般轻柔
        const smoothT = rawT * rawT * (3 - 2 * rawT);
        drawSingleSeasonBg(nextS, now, alpha * smoothT);
      }
      return;
    }
    drawSingleSeasonBg(season, now, alpha);
  }

  function drawSingleSeasonBg(season, now, alpha) {
    const img = bgImages[season];
    if (img) {
      drawCoverImage(img, now, alpha, season);
      return;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    const colors = (SEASONS[season] || SEASONS.autumn).fallbackGrad;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, colors[0]);
    grad.addColorStop(0.42, colors[1]);
    grad.addColorStop(0.76, colors[2]);
    grad.addColorStop(1, colors[3]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // ==================== 精致自然飘落物绘制（无生硬白圈） ====================

  // 🍁 红枫叶
  function drawMapleLeaf(x, y, r, rot, wobble, alpha, isMemory, isHovered) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, 0.82 + Math.cos(wobble) * 0.16);

    if (isMemory || isHovered) {
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.1);
      glow.addColorStop(0, isHovered ? "rgba(255, 245, 200, 0.9)" : "rgba(255, 232, 168, 0.65)");
      glow.addColorStop(0.55, "rgba(255, 196, 118, 0.22)");
      glow.addColorStop(1, "rgba(255, 196, 118, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = alpha;
    ctx.shadowColor = "rgba(65, 22, 12, 0.26)";
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 3;

    ctx.fillStyle = isMemory ? "#d93b22" : "#cc4426";
    ctx.beginPath();
    ctx.moveTo(0, r * 0.55);
    ctx.lineTo(-r * 0.35, r * 0.58);
    ctx.lineTo(-r * 0.25, r * 0.25);
    ctx.lineTo(-r * 0.96, r * 0.18);
    ctx.lineTo(-r * 0.66, -r * 0.12);
    ctx.lineTo(-r * 0.84, -r * 0.55);
    ctx.lineTo(-r * 0.32, -r * 0.38);
    ctx.lineTo(0, -r * 1.0);
    ctx.lineTo(r * 0.32, -r * 0.38);
    ctx.lineTo(r * 0.84, -r * 0.55);
    ctx.lineTo(r * 0.66, -r * 0.12);
    ctx.lineTo(r * 0.96, r * 0.18);
    ctx.lineTo(r * 0.25, r * 0.25);
    ctx.lineTo(r * 0.35, r * 0.58);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#7c2414";
    ctx.lineWidth = Math.max(1.1, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.48);
    ctx.lineTo(0, r * 0.94);
    ctx.stroke();
    ctx.restore();
  }

  // 🌸 春天柔美花瓣（淡粉樱花瓣 / 浅紫鸢尾瓣 / 奶白花瓣，自然弯曲带渐变质感）
  function drawFlowerPetal(x, y, r, rot, wobble, alpha, isMemory, isHovered, tintIdx = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    // 随风翻卷的自然 3D 透视感
    ctx.scale(1, 0.62 + Math.sin(wobble) * 0.32);

    if (isMemory || isHovered) {
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.1);
      glow.addColorStop(0, isHovered ? "rgba(255, 250, 232, 0.92)" : "rgba(255, 240, 214, 0.7)");
      glow.addColorStop(0.55, "rgba(255, 196, 220, 0.24)");
      glow.addColorStop(1, "rgba(255, 196, 220, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = alpha;
    ctx.shadowColor = "rgba(110, 56, 86, 0.16)";
    ctx.shadowBlur = 5;

    // 呼应春天花海油画的三色柔美花瓣渐变
    const palettes = [
      ["#fff6f9", "#ffb8d0"], // 柔粉樱花瓣
      ["#fffafc", "#e2c4f4"], // 浅紫鸢尾花瓣
      ["#ffffff", "#ffe2ec"]  // 奶白花瓣
    ];
    const [cTop, cBot] = isMemory ? ["#fffdf5", "#ff9ec0"] : palettes[tintIdx % palettes.length];
    const pGrad = ctx.createLinearGradient(0, -r, 0, r);
    pGrad.addColorStop(0, cTop);
    pGrad.addColorStop(1, cBot);
    ctx.fillStyle = pGrad;

    // 柔和舒展的单枚花瓣弧线（微微带花瓣尖缺口，绝不生硬）
    ctx.beginPath();
    ctx.moveTo(0, r * 0.95);
    ctx.bezierCurveTo(-r * 0.72, r * 0.55, -r * 0.85, -r * 0.45, -r * 0.18, -r * 0.88);
    ctx.quadraticCurveTo(0, -r * 0.62, r * 0.18, -r * 0.88);
    ctx.bezierCurveTo(r * 0.85, -r * 0.45, r * 0.72, r * 0.55, 0, r * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 🌊 夏日微光与海风气泡
  function drawSummerBubble(x, y, r, pulse, alpha, isMemory, isHovered) {
    ctx.save();
    ctx.translate(x, y);

    if (isMemory || isHovered) {
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.0);
      glow.addColorStop(0, "rgba(255, 248, 204, 0.8)");
      glow.addColorStop(1, "rgba(255, 248, 204, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = alpha;
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
    grad.addColorStop(0.55, isMemory ? "rgba(255, 242, 186, 0.45)" : "rgba(218, 246, 255, 0.32)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0.65)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
    ctx.lineWidth = isMemory ? 1.5 : 1.0;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ❄️ 冬日雪花（藏回忆的雪花带温柔暖金微光，呼应冬日落日与圣诞灯）
  function drawSnowflake(x, y, r, rot, alpha, isMemory, isHovered) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    if (isMemory || isHovered) {
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.2);
      glow.addColorStop(0, isHovered ? "rgba(255, 240, 180, 0.92)" : "rgba(255, 224, 152, 0.72)");
      glow.addColorStop(0.55, "rgba(255, 206, 128, 0.22)");
      glow.addColorStop(1, "rgba(255, 206, 128, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = alpha;
    ctx.shadowColor = "rgba(74, 86, 118, 0.28)";
    ctx.shadowBlur = 5;
    ctx.strokeStyle = isMemory ? "#fffdf4" : "rgba(255, 255, 255, 0.94)";
    ctx.lineWidth = isMemory ? 2.1 : Math.max(1.2, r * 0.14);
    ctx.lineCap = "round";

    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(r * 0.3, -r * 0.8);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(-r * 0.3, -r * 0.8);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ==================== 粒子初始化（安安静静慢慢落） ====================
  function createAmbientParticle(season, randomY = false) {
    const eff = season === "all"
      ? ["spring", "summer", "autumn", "winter"][Math.floor(Math.random() * 4)]
      : season;

    let size = 14;
    if (eff === "autumn") size = Math.random() * 9 + 14;
    else if (eff === "spring") size = Math.random() * 8 + 11;
    else if (eff === "winter") size = Math.random() * 7 + 9;
    else size = Math.random() * 8 + 9;

    return {
      season: eff,
      x: Math.random() * W,
      y: randomY ? Math.random() * H : -28 - Math.random() * 60,
      vx: eff === "autumn" ? -(Math.random() * 0.3 + 0.08) : (Math.random() - 0.5) * 0.25,
      vy: eff === "summer" ? -(Math.random() * 0.3 + 0.16) : Math.random() * 0.48 + 0.28,
      size,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.014,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleSpeed: Math.random() * 0.018 + 0.01,
      alpha: Math.random() * 0.28 + 0.68
    };
  }

  function rebuildAmbientParticles() {
    const count = SEASONS[currentSeason].particleCount;
    ambientParticles = [];
    for (let i = 0; i < count; i++) {
      ambientParticles.push(createAmbientParticle(currentSeason, true));
    }
  }

  function getVisibleMemories() {
    if (currentSeason === "gallery") {
      return activeGalleryFilter === "all"
        ? memories
        : memories.filter((m) => m.season === activeGalleryFilter);
    }
    return memories.filter((m) => m.season === currentSeason);
  }

  // 渲染 2026 午后阳光画室 · 麻绳吊挂照片墙（带暖黄小串灯与随风摇摆）
  function renderPhotoWall() {
    if (!photoWallGrid) return;
    initStudioDust();

    const list = activeGalleryFilter === "all"
      ? memories
      : memories.filter((m) => m.season === activeGalleryFilter);

    photoWallGrid.innerHTML = "";
    const perRow = window.innerWidth <= 760 ? 2 : 4;

    for (let start = 0; start < list.length; start += perRow) {
      const chunk = list.slice(start, start + perRow);
      const row = document.createElement("div");
      row.className = "twine-row";

      // 1. 绘制自然下垂的暖棕麻绳 + 缠绕的暖黄小串灯 SVG
      const bulbs = [0.08, 0.23, 0.38, 0.52, 0.68, 0.82, 0.94].map((t, bi) => {
        const bx = t * 1000;
        const by = (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * 44 + t * t * 6;
        const dur = (2.4 + (bi % 3) * 0.9).toFixed(1);
        return `
          <g class="fairy-bulb" style="--twinkle-dur:${dur}s">
            <circle cx="${bx}" cy="${by + 4}" r="9" fill="rgba(255, 224, 140, 0.35)" />
            <circle cx="${bx}" cy="${by + 4}" r="3.2" fill="#fff7d6" />
          </g>
        `;
      }).join("");

      const svgHtml = `
        <svg class="twine-svg" viewBox="0 0 1000 54" preserveAspectRatio="none" aria-hidden="true">
          <path d="M 0 6 Q 500 44 1000 6" fill="none" stroke="rgba(116, 84, 52, 0.56)" stroke-width="1.8" stroke-linecap="round" />
          ${bulbs}
        </svg>
      `;

      const photosWrap = document.createElement("div");
      photosWrap.className = "twine-photos";

      chunk.forEach((mem, colIdx) => {
        const globalIdx = start + colIdx;
        // 计算在当前行麻绳上的自然下垂位置，让吊绳刚好贴合麻绳弧线
        const normT = (colIdx + 0.5) / perRow;
        const curveDrop = Math.round(4 * normT * (1 - normT) * 20);
        const stringH = 14 + (globalIdx % 3) * 9; // 错落有致的吊绳长度
        const swayA = (-2.6 + (globalIdx % 3) * 0.5).toFixed(1);
        const swayB = (2.2 + ((globalIdx + 1) % 3) * 0.5).toFixed(1);
        const swayDur = (5.2 + (globalIdx % 4) * 1.1).toFixed(1);
        const swayDelay = (-(globalIdx * 1.3)).toFixed(1);

        const slot = document.createElement("div");
        slot.className = "hanging-slot";
        slot.style.setProperty("--drop-y", `${curveDrop}px`);
        slot.style.setProperty("--string-h", `${stringH}px`);
        slot.style.setProperty("--sway-a", `${swayA}deg`);
        slot.style.setProperty("--sway-b", `${swayB}deg`);
        slot.style.setProperty("--sway-dur", `${swayDur}s`);
        slot.style.setProperty("--sway-delay", `${swayDelay}s`);

        const sIcon = (SEASONS[mem.season]?.shortLabel || "✦").split(" ")[0];
        const safeTitle = (mem.title || "2026 回忆").replace(/</g, "&lt;");
        const safeDate = (mem.date || "2026").replace(/</g, "&lt;");

        const mediaHtml = mem.whisper
          ? `<div class="polaroid-sealed"><span class="polaroid-sealed-icon">✦</span><span>悄悄话</span></div>`
          : `<img src="${mem.photo}" alt="${safeTitle}" loading="lazy" />`;

        slot.innerHTML = `
          <span class="hang-string" aria-hidden="true"></span>
          <span class="wood-clip" aria-hidden="true"></span>
          <article class="polaroid-frame" title="${safeTitle}">
            <div class="polaroid-img-box">
              ${mediaHtml}
            </div>
            <div class="polaroid-caption">
              <span class="polaroid-date">${safeDate}</span>
              <span class="polaroid-season-dot">${sIcon}</span>
            </div>
          </article>
        `;

        // 鼠标轻轻拂过触发钟摆微风摇摆
        slot.addEventListener("pointerenter", () => {
          slot.classList.remove("breeze-kick");
          void slot.offsetWidth;
          slot.classList.add("breeze-kick");
        });

        slot.querySelector(".polaroid-frame").addEventListener("click", () => openStoryModal(mem));
        photosWrap.appendChild(slot);
      });

      row.innerHTML = svgHtml;
      row.appendChild(photosWrap);
      photoWallGrid.appendChild(row);
    }
  }

  if (galleryFilters) {
    galleryFilters.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        activeGalleryFilter = chip.dataset.filter || "all";
        galleryFilters.querySelectorAll(".filter-chip").forEach((c) => {
          c.classList.toggle("active", c === chip);
        });
        renderPhotoWall();
        elMemoryCount.textContent = String(getVisibleMemories().length);
      });
    });
  }

  function syncMemoryNodes() {
    const visible = getVisibleMemories();
    memoryNodes = visible.map((mem, idx) => {
      const cols = Math.max(2, Math.min(4, visible.length));
      const col = idx % cols;
      const spreadX = W * 0.16 + ((W * 0.68) / Math.max(1, cols - 1 || 1)) * col + (Math.random() - 0.5) * 70;
      return {
        memory: mem,
        x: Math.max(64, Math.min(W - 64, spreadX)),
        y: H * (0.2 + Math.random() * 0.44),
        vx: (Math.random() - 0.5) * 0.22,
        vy: mem.season === "summer" ? -0.18 : 0.24 + Math.random() * 0.14,
        size: mem.season === "summer" ? 22 : 26 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.009,
        pulsePhase: Math.random() * Math.PI * 2,
        hoverScale: 1
      };
    });
  }

  // 跨年烟花
  function launchFirework(targetX, targetY) {
    const startX = targetX !== undefined ? targetX : W * (0.2 + Math.random() * 0.6);
    const destY = targetY !== undefined ? targetY : H * (0.16 + Math.random() * 0.3);
    const palettes = [
      ["#ff7b54", "#ffd56b", "#ffffff"],
      ["#ff85a2", "#ffd6e0", "#ffffff"],
      ["#ffcf48", "#ff6b6b", "#ffffff"]
    ];
    fireworkRockets.push({
      x: startX, y: H + 10, ty: destY,
      vy: -9.5 - Math.random() * 3.5,
      colors: palettes[Math.floor(Math.random() * palettes.length)]
    });
  }

  function explodeFirework(x, y, colors) {
    for (let i = 0; i < 46; i++) {
      const angle = (Math.PI * 2 * i) / 46 + (Math.random() - 0.5) * 0.15;
      const speed = 1.6 + Math.random() * 3.6;
      fireworkSparks.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.013 + Math.random() * 0.012,
        color: colors[i % colors.length],
        size: 1.8 + Math.random() * 1.8
      });
    }
  }

  // 指针交互（零排斥、绝不躲鼠标）+ 柔和镜头视差
  const pointer = {
    x: -999, y: -999, px: -999, py: -999,
    vx: 0, vy: 0, active: false, downTime: 0, movedDist: 0,
    parX: 0, parY: 0, targetParX: 0, targetParY: 0
  };

  // 四季实景氛围动态光点（夏日海面碎金波光、冬日圣诞树闪烁暖灯、春秋阳光浮尘）
  const summerGlints = Array.from({ length: 34 }, (_, i) => ({
    rx: 0.42 + ((i * 37) % 44) / 100,
    ry: 0.59 + ((i * 19) % 24) / 100,
    phase: i * 1.1,
    speed: 0.0025 + (i % 5) * 0.0007,
    size: 2.2 + (i % 4) * 1.2
  }));

  const winterTreeLights = [
    // 中央圣诞树轮廓上的暖金闪烁灯珠
    [0.50, 0.38], [0.485, 0.44], [0.515, 0.46], [0.47, 0.51], [0.50, 0.53], [0.53, 0.52],
    [0.455, 0.58], [0.49, 0.60], [0.525, 0.59], [0.55, 0.62],
    [0.44, 0.66], [0.48, 0.68], [0.52, 0.67], [0.56, 0.69],
    [0.45, 0.73], [0.50, 0.74], [0.55, 0.73],
    // 两侧白桦树枝上的星星点点暖灯
    [0.19, 0.29], [0.23, 0.34], [0.76, 0.31], [0.80, 0.37], [0.84, 0.42]
  ].map(([rx, ry], i) => ({
    rx, ry, phase: i * 0.9, speed: 0.0024 + (i % 4) * 0.0006, r: 2.2 + (i % 3) * 0.9
  }));

  const sunlitMotes = Array.from({ length: 26 }, (_, i) => ({
    rx: ((i * 41) % 92 + 4) / 100,
    ry: ((i * 29) % 78 + 8) / 100,
    phase: i * 0.85,
    r: 1.8 + (i % 4) * 1.1
  }));

  function drawSeasonLivingLights(season, now, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;

    if (season === "summer") {
      // 夏日海面实时闪烁的金色波光
      for (const g of summerGlints) {
        const twinkle = Math.pow(Math.sin(now * g.speed + g.phase) * 0.5 + 0.5, 2.2);
        if (twinkle < 0.15) continue;
        const x = g.rx * W + pointer.parX * 0.5 + Math.sin(now * 0.001 + g.phase) * 6;
        const y = g.ry * H + pointer.parY * 0.5;
        const grad = ctx.createRadialGradient(x, y, 0.5, x, y, g.size * 4.5);
        grad.addColorStop(0, `rgba(255, 253, 232, ${twinkle * 0.92})`);
        grad.addColorStop(0.45, `rgba(255, 236, 168, ${twinkle * 0.35})`);
        grad.addColorStop(1, "rgba(255, 236, 168, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, g.size * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (season === "winter") {
      // 冬日圣诞树柔和暖光呼吸晕 + 闪烁小灯珠
      const treeCx = W * 0.5 + pointer.parX * 0.6;
      const treeCy = H * 0.60 + pointer.parY * 0.6;
      const haloR = Math.min(W, H) * 0.32;
      const breathe = 0.16 + Math.sin(now * 0.0016) * 0.06;
      const halo = ctx.createRadialGradient(treeCx, treeCy, 10, treeCx, treeCy, haloR);
      halo.addColorStop(0, `rgba(255, 218, 138, ${breathe})`);
      halo.addColorStop(1, "rgba(255, 218, 138, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(treeCx, treeCy, haloR, 0, Math.PI * 2);
      ctx.fill();

      for (const l of winterTreeLights) {
        const tw = 0.38 + (Math.sin(now * l.speed + l.phase) * 0.5 + 0.5) * 0.62;
        const x = l.rx * W + pointer.parX * 0.6;
        const y = l.ry * H + pointer.parY * 0.6;
        const lg = ctx.createRadialGradient(x, y, 0.5, x, y, l.r * 5.2);
        lg.addColorStop(0, `rgba(255, 250, 224, ${tw})`);
        lg.addColorStop(0.4, `rgba(255, 212, 120, ${tw * 0.45})`);
        lg.addColorStop(1, "rgba(255, 212, 120, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(x, y, l.r * 5.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // 春天花海 & 秋天红枫：空气里缓缓浮动的温暖阳光微尘
      for (const m of sunlitMotes) {
        const driftX = Math.sin(now * 0.0005 + m.phase) * 22;
        const driftY = Math.cos(now * 0.00045 + m.phase) * 16;
        const glow = 0.2 + (Math.sin(now * 0.0018 + m.phase) * 0.5 + 0.5) * 0.5;
        const x = m.rx * W + driftX;
        const y = m.ry * H + driftY;
        const mg = ctx.createRadialGradient(x, y, 0.5, x, y, m.r * 4);
        mg.addColorStop(0, `rgba(255, 250, 224, ${glow})`);
        mg.addColorStop(1, "rgba(255, 236, 178, 0)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(x, y, m.r * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function animate(now) {
    if (currentSeason === "gallery") {
      requestAnimationFrame(animate);
      return;
    }
    // 平滑更新镜头视差位置
    pointer.parX += (pointer.targetParX - pointer.parX) * 0.05;
    pointer.parY += (pointer.targetParY - pointer.parY) * 0.05;

    // 1. 丝滑淡入切换四季油画背景
    if (seasonFade < 1) {
      seasonFade = Math.min(1, seasonFade + 0.045);
      drawSeasonBackdrop(prevSeason, now, 1);
      drawSeasonBackdrop(currentSeason, now, seasonFade);
      drawSeasonLivingLights(currentSeason, now, seasonFade);
    } else {
      drawSeasonBackdrop(currentSeason, now, 1);
      drawSeasonLivingLights(currentSeason, now, 1);
    }

    // 2. 按住划动时的微风丝带
    if (windTrail.length > 1) {
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 1; i < windTrail.length; i++) {
        const p0 = windTrail[i - 1];
        const p1 = windTrail[i];
        p1.life -= 0.045;
        if (p1.life <= 0) continue;
        ctx.strokeStyle = `rgba(255, 255, 255, ${p1.life * 0.35})`;
        ctx.lineWidth = p1.life * 3.2;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
      windTrail = windTrail.filter((p) => p.life > 0);
    }

    // 点击轻柔涟漪
    for (let i = tapRipples.length - 1; i >= 0; i--) {
      const rp = tapRipples[i];
      rp.r += 3.0;
      rp.alpha -= 0.036;
      if (rp.alpha <= 0) { tapRipples.splice(i, 1); continue; }
      ctx.save();
      ctx.strokeStyle = `rgba(255, 250, 232, ${rp.alpha})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. 烟花
    if (fireworksEnabled && now - lastAutoFirework > 1800) {
      launchFirework();
      lastAutoFirework = now;
    }
    for (let i = fireworkRockets.length - 1; i >= 0; i--) {
      const r = fireworkRockets[i];
      r.y += r.vy;
      r.vy *= 0.985;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (r.y <= r.ty || r.vy > -1.5) {
        explodeFirework(r.x, r.y, r.colors);
        fireworkRockets.splice(i, 1);
      }
    }
    for (let i = fireworkSparks.length - 1; i >= 0; i--) {
      const sp = fireworkSparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vx *= 0.975;
      sp.vy = sp.vy * 0.975 + 0.035;
      sp.life -= sp.decay;
      if (sp.life <= 0) { fireworkSparks.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = sp.life;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * sp.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. 慢慢飘落的自然花瓣/枫叶/雪花/泡泡（零躲避）
    const activeSwipeSpeed = pointer.active ? Math.hypot(pointer.vx, pointer.vy) : 0;
    for (let i = 0; i < ambientParticles.length; i++) {
      const p = ambientParticles[i];
      p.wobblePhase += p.wobbleSpeed;

      if (activeSwipeSpeed > 3.5) {
        const dist = Math.hypot(p.x - pointer.x, p.y - pointer.y);
        if (dist < 160) {
          const f = (1 - dist / 160) * 0.13;
          p.vx += pointer.vx * f;
          p.vy += pointer.vy * f;
        }
      }

      const naturalVy = p.season === "summer" ? -0.32 : (0.34 + p.size * 0.022);
      const naturalVx = p.season === "autumn"
        ? -0.28 + Math.sin(p.wobblePhase) * 0.3
        : Math.sin(p.wobblePhase) * 0.28;

      p.vx += (naturalVx - p.vx) * 0.035;
      p.vy += (naturalVy - p.vy) * 0.035;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vRot;

      if (p.season === "summer") {
        if (p.y < -30) { p.y = H + 20; p.x = Math.random() * W; }
      } else if (p.y > H + 36) {
        p.y = -28;
        p.x = Math.random() * W;
      }
      if (p.x > W + 40) p.x = -25;
      if (p.x < -40) p.x = W + 25;

      const isHover = Math.hypot(p.x - pointer.x, p.y - pointer.y) < 38;
      if (p.season === "autumn") drawMapleLeaf(p.x, p.y, p.size, p.rot, p.wobblePhase, p.alpha, false, isHover);
      else if (p.season === "spring") drawFlowerPetal(p.x, p.y, p.size, p.rot, p.wobblePhase, p.alpha, false, isHover, i);
      else if (p.season === "summer") drawSummerBubble(p.x, p.y, p.size, p.wobblePhase, p.alpha, false, isHover);
      else drawSnowflake(p.x, p.y, p.size, p.rot, p.alpha, false, isHover);
    }

    // 5. 藏着回忆的飘落物（无生硬白圈，只带一层温柔暖金柔光，悬停时温柔减速）
    for (let i = 0; i < memoryNodes.length; i++) {
      const node = memoryNodes[i];
      node.pulsePhase += 0.028;

      const hDist = Math.hypot(node.x - pointer.x, node.y - pointer.y);
      const isHover = hDist < 58;
      node.hoverScale += ((isHover ? 1.24 : 1.0) - node.hoverScale) * 0.14;

      if (activeSwipeSpeed > 4.0 && hDist < 170) {
        const f = (1 - hDist / 170) * 0.09;
        node.vx += pointer.vx * f;
        node.vy += pointer.vy * f;
      }

      const slowFactor = isHover ? 0.15 : 1.0;
      const targetVy = node.memory.season === "summer" ? -0.18 : 0.24;
      const targetVx = Math.cos(node.pulsePhase * 0.45) * 0.22;

      node.vx += (targetVx - node.vx) * 0.04;
      node.vy += (targetVy - node.vy) * 0.04;
      node.x += node.vx * slowFactor;
      node.y += node.vy * slowFactor;
      node.rot += node.vRot * slowFactor;

      if (node.memory.season === "summer") {
        if (node.y < 82) { node.y = H - 105; node.x = W * (0.16 + Math.random() * 0.68); }
      } else if (node.y > H - 95) {
        node.y = 92;
        node.x = W * (0.16 + Math.random() * 0.68);
      }
      if (node.x < 52) node.x = 52;
      else if (node.x > W - 52) node.x = W - 52;

      const ms = node.memory.season;
      const drawR = node.size * node.hoverScale * (0.96 + Math.sin(node.pulsePhase) * 0.05);

      if (ms === "autumn") drawMapleLeaf(node.x, node.y, drawR, node.rot, node.pulsePhase, 0.98, true, isHover);
      else if (ms === "spring") drawFlowerPetal(node.x, node.y, drawR, node.rot, node.pulsePhase, 0.98, true, isHover);
      else if (ms === "summer") drawSummerBubble(node.x, node.y, drawR * 0.92, node.pulsePhase, 0.96, true, isHover);
      else drawSnowflake(node.x, node.y, drawR, node.rot, 0.98, true, isHover);
    }

    canvas.style.cursor = "pointer";
    pointer.vx *= 0.82;
    pointer.vy *= 0.82;

    requestAnimationFrame(animate);
  }

  // 点击 & 划动手势
  function openNextSeasonalMemory() {
    const visible = getVisibleMemories();
    if (visible.length === 0) {
      showToast("这个季节还没有写进回忆哦～");
      return;
    }
    const mem = visible[cycleCatchIndex % visible.length];
    cycleCatchIndex++;
    openStoryModal(mem);
  }

  function handleCanvasTap(x, y) {
    tapRipples.push({ x, y, r: 10, alpha: 0.85 });

    let closestMem = null;
    let minDist = 72;
    for (const node of memoryNodes) {
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < minDist) {
        minDist = d;
        closestMem = node;
      }
    }
    if (closestMem) {
      openStoryModal(closestMem.memory);
      return;
    }
    if (fireworksEnabled) {
      launchFirework(x, y);
      return;
    }
    openNextSeasonalMemory();
  }

  canvas.addEventListener("pointerdown", (e) => {
    pointer.active = true;
    pointer.downTime = Date.now();
    pointer.movedDist = 0;
    pointer.px = e.clientX;
    pointer.py = e.clientY;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  });

  canvas.addEventListener("pointermove", (e) => {
    if (pointer.px < 0) { pointer.px = e.clientX; pointer.py = e.clientY; }
    const dx = e.clientX - pointer.px;
    const dy = e.clientY - pointer.py;
    pointer.vx = Math.max(-24, Math.min(24, dx));
    pointer.vy = Math.max(-24, Math.min(24, dy));
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.px = e.clientX;
    pointer.py = e.clientY;
    pointer.targetParX = ((e.clientX / Math.max(1, W)) - 0.5) * -18;
    pointer.targetParY = ((e.clientY / Math.max(1, H)) - 0.5) * -10;

    if (pointer.active) {
      pointer.movedDist += Math.hypot(dx, dy);
      if (Math.hypot(dx, dy) > 2.5) {
        windTrail.push({ x: e.clientX, y: e.clientY, life: 1 });
        if (windTrail.length > 24) windTrail.shift();
        elGestureHint.classList.add("faded");
      }
    }
  });

  canvas.addEventListener("pointerup", (e) => {
    pointer.active = false;
    if (pointer.movedDist < 16 && Date.now() - pointer.downTime < 380) {
      handleCanvasTap(e.clientX, e.clientY);
    }
  });

  canvas.addEventListener("pointerleave", () => {
    pointer.active = false;
    pointer.x = -999;
    pointer.y = -999;
    pointer.px = -999;
    pointer.py = -999;
  });

  // 季节切换与弹窗
  function switchSeason(season) {
    if (!SEASONS[season]) return;
    const isGallery = season === "gallery";
    if (!isGallery && season !== currentSeason) {
      prevSeason = currentSeason === "gallery" ? prevSeason : currentSeason;
      seasonFade = 0;
    }
    currentSeason = season;
    cycleCatchIndex = 0;
    document.body.setAttribute("data-season", season);
    elPoeticHint.textContent = SEASONS[season].hint;

    document.querySelectorAll(".season-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.season === season);
    });

    if (galleryWall) {
      galleryWall.classList.toggle("hidden", !isGallery);
    }

    if (isGallery) {
      renderPhotoWall();
    } else {
      rebuildAmbientParticles();
      syncMemoryNodes();
    }
    elMemoryCount.textContent = String(getVisibleMemories().length);
  }

  document.querySelectorAll(".season-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchSeason(btn.dataset.season));
  });

  btnMusic.addEventListener("click", () => musicBox.toggle());

  btnFireworks.addEventListener("click", () => {
    fireworksEnabled = !fireworksEnabled;
    btnFireworks.classList.toggle("active", fireworksEnabled);
    if (fireworksEnabled) {
      launchFirework(W * 0.3, H * 0.25);
      setTimeout(() => launchFirework(W * 0.68, H * 0.22), 280);
      showToast("已开启烟花彩蛋 · 点击天空可放烟花");
    } else {
      showToast("已关闭烟花模式");
    }
  });

  btnCatch.addEventListener("click", openNextSeasonalMemory);

  function openStoryModal(mem) {
    activeStoryMemory = mem;
    whisperError.classList.add("hidden");
    whisperUnlockInput.value = "";
    if (mem.whisper) {
      whisperFromHint.textContent = `来自「${mem.author}」的专属悄悄话`;
      whisperLockView.classList.remove("hidden");
      storyUnlockedView.classList.add("hidden");
    } else {
      renderUnlockedStory(mem);
    }
    storyModal.classList.remove("hidden");
  }

  function renderUnlockedStory(mem) {
    whisperLockView.classList.add("hidden");
    storyUnlockedView.classList.remove("hidden");
    const sInfo = SEASONS[mem.season] || SEASONS.autumn;
    storySeasonTag.textContent = sInfo.label;
    storyDate.textContent = mem.date;
    storyText.textContent = mem.story;
    storyAuthor.textContent = `from ${mem.author}`;
    storyPhoto.src = mem.photo;
    storyPhotoWrap.classList.toggle("hidden", !mem.photo);
    if (mem.title) {
      storyTitle.textContent = mem.title;
      storyTitle.classList.remove("hidden");
    } else {
      storyTitle.classList.add("hidden");
    }
    storyWhisperBadge.classList.toggle("hidden", !mem.whisper);
  }

  function stepStory(delta) {
    const visible = getVisibleMemories();
    if (visible.length <= 1 || !activeStoryMemory) return;
    const idx = visible.findIndex((m) => m.id === activeStoryMemory.id);
    openStoryModal(visible[(idx + delta + visible.length) % visible.length]);
  }

  btnPrevMemory.addEventListener("click", () => stepStory(-1));
  btnNextMemory.addEventListener("click", () => stepStory(1));

  btnUnlockWhisper.addEventListener("click", () => {
    if (!activeStoryMemory) return;
    if (whisperUnlockInput.value.trim() === activeStoryMemory.whisper) {
      renderUnlockedStory(activeStoryMemory);
    } else {
      whisperError.classList.remove("hidden");
    }
  });

  whisperUnlockInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") btnUnlockWhisper.click();
  });

  function closeStoryModal() {
    storyModal.classList.add("hidden");
    activeStoryMemory = null;
  }

  btnCloseStory.addEventListener("click", closeStoryModal);
  storyModal.addEventListener("click", (e) => {
    if (e.target === storyModal) closeStoryModal();
  });

  function openDrawer(showAll = false) {
    const visible = showAll ? memories : getVisibleMemories();
    drawerList.innerHTML = "";
    visible.forEach((mem) => {
      const item = document.createElement("div");
      item.className = "drawer-item";
      const thumbHtml = !mem.whisper
        ? `<img class="drawer-thumb" src="${mem.photo}" alt="" />`
        : `<div class="drawer-thumb">🔒</div>`;
      const excerpt = mem.whisper ? "这是一片设置了暗号的悄悄话回忆..." : (mem.title ? `${mem.title} · ${mem.story}` : mem.story);
      item.innerHTML = `
        ${thumbHtml}
        <div class="drawer-info">
          <div class="drawer-top-line">
            <span>${SEASONS[mem.season]?.shortLabel || "✦"} · ${mem.date}</span>
            <span>from ${mem.author.replace(/</g, "&lt;")}</span>
          </div>
          <div class="drawer-excerpt">${excerpt.replace(/</g, "&lt;")}</div>
        </div>
      `;
      item.addEventListener("click", () => {
        drawerModal.classList.add("hidden");
        openStoryModal(mem);
      });
      drawerList.appendChild(item);
    });
    drawerModal.classList.remove("hidden");
  }

  btnCount.addEventListener("click", () => openDrawer(false));
  btnOpenDrawer.addEventListener("click", () => openDrawer(true));
  btnCloseDrawer.addEventListener("click", () => drawerModal.classList.add("hidden"));
  drawerModal.addEventListener("click", (e) => {
    if (e.target === drawerModal) drawerModal.classList.add("hidden");
  });

  function resizeCanvas() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  switchSeason(currentSeason);
  requestAnimationFrame(animate);
})();
