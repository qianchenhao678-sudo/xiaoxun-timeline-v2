/* ============================================================
   小迅的时光信 · 交互
   ============================================================ */

(function () {
  "use strict";

  var DATA = window.TIMELINE_CONTENT || {};
  var NODES = Array.isArray(DATA.nodes) ? DATA.nodes.filter(Boolean) : [];
  var RECIPIENT = String(DATA.recipient || "小迅").trim() || "小迅";
  var LAST_INDEX = NODES.length - 1;
  // 图片缓存版本单独维护：只换音乐/调布局时不用让手机重新下载全部照片。
  var PHOTO_VERSION = "20261230b";
  var LITE_RENDER = window.matchMedia
    ? window.matchMedia("(max-width: 760px), (pointer: coarse)").matches
    : false;
  function versionPhoto(path) {
    var value = String(path || "").trim();
    if (!value || !PHOTO_VERSION || value.indexOf("images/") !== 0) return value;
    return value + (value.indexOf("?") === -1 ? "?v=" : "&v=") + encodeURIComponent(PHOTO_VERSION);
  }
  function variantPhoto(path, folder) {
    var value = String(path || "").trim();
    var query = "";
    var queryIndex = value.indexOf("?");
    if (queryIndex !== -1) {
      query = value.slice(queryIndex);
      value = value.slice(0, queryIndex);
    }
    if (value.indexOf("images/") !== 0) return value + query;
    if (value.indexOf("images/" + folder + "/") === 0) return value + query;
    return "images/" + folder + "/" + value.slice(7) + query;
  }
  var FINALE_PHOTOS = Array.isArray(DATA.finalePhotos)
    ? DATA.finalePhotos.map(function (photo) {
        return versionPhoto(photo);
      }).filter(Boolean)
    : [];
  var MUSIC = DATA.music && typeof DATA.music === "object" ? DATA.music : {};
  var MUSIC_MAIN = MUSIC.main && typeof MUSIC.main === "object" ? MUSIC.main : {};
  var MUSIC_FINALE = MUSIC.finale && typeof MUSIC.finale === "object" ? MUSIC.finale : {};
  var MUSIC_ENABLED = MUSIC.enabled !== false;
  var MUSIC_MAIN_SRC = String(MUSIC_MAIN.src || "audio/scott-buckley-amberlight.mp3").trim();
  var MUSIC_FINALE_SRC = String(MUSIC_FINALE.src || "audio/scott-buckley-inbound.mp3").trim();
  var MUSIC_FADE_MS = clamp(Number(MUSIC.fadeMs) || 1500, 250, 6000);
  var MUSIC_MAIN_VOLUME = clamp(
    Number.isFinite(Number(MUSIC_MAIN.volume)) ? Number(MUSIC_MAIN.volume) : 0.6,
    0,
    1
  );
  var MUSIC_FINALE_VOLUME = clamp(
    Number.isFinite(Number(MUSIC_FINALE.volume)) ? Number(MUSIC_FINALE.volume) : 0.9,
    0,
    1
  );
  var MUSIC_MAIN_LOOP = MUSIC_MAIN.loop !== false;
  var MUSIC_FINALE_LOOP = MUSIC_FINALE.loop === true;
  var MUSIC_FINALE_START_AT = Math.max(0, Number(MUSIC_FINALE.startAt) || 0);
  var MUSIC_FINALE_CUE =
    MUSIC_FINALE.cue === "collapse" || MUSIC_FINALE.cue === "heart"
      ? MUSIC_FINALE.cue
      : "finale";

  var HAPTIC_PATTERNS = {
    selection: 4,
    light: 8,
    medium: 14,
    heavy: 22,
    success: [10, 60, 16],
    heartbeat: [18, 88, 26, 76, 18]
  };

  var HAPTIC_TAP_SELECTOR = [
    "#cover",
    ".node-card",
    ".date-node",
    "#detailBack",
    "#letterSealed",
    "[data-action]",
    "#endingAction",
    "#openBlessing",
    "#finaleBless",
    "#heartCenter",
    "#musicToggle",
    "#blessingConfirm",
    "#blessingClose",
    ".brand",
    ".brandHome",
    ".btn"
  ].join(", ");

  var PRESS_SELECTOR = [
    ".cover-lamp",
    ".node-card",
    ".date-node",
    ".btn",
    ".ending__action",
    ".detail__back",
    ".photo-nav",
    ".music-toggle",
    ".blessing__close",
    ".blessing__confirm",
    ".heart-center",
    "#finaleBless",
    ".brand",
    ".brandHome",
    ".envelope__seal"
  ].join(", ");

  var pressTracker = {
    target: null,
    pointerId: null,
    startX: 0,
    startY: 0,
    timer: 0
  };

  var DEFAULT_TITLE = "未完待续";
  var DEFAULT_SUMMARY = "这一页，先留白。";
  var LETTER_TITLE = "一封写给你的信";
  var LETTER_SUMMARY = "有些话，想在这一天，认认真真说给你听。";

  var REDUCE_QUERY = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };
  var REDUCE = !!REDUCE_QUERY.matches;
  // 时间线固定使用从左往右的横向波浪布局：
  // 竖着拿手机、横着拿手机、电脑浏览器里，都会直接看到波浪线。
  var HORIZONTAL_QUERY = { matches: true };

  var TONES = [
    ["#f0d8c7", "#d9ad9c"],
    ["#f1e0da", "#dfb4ae"],
    ["#f2e4cf", "#ddb98b"],
    ["#e6e6d8", "#bfc7ab"],
    ["#e8e1ec", "#c7b8d2"],
    ["#f1e1c7", "#d6b27a"],
    ["#eed8d8", "#d1a1a8"],
    ["#e3e0d3", "#b8b39c"],
    ["#efdacb", "#d4a58d"],
    ["#ede4d2", "#cdbb97"]
  ];

  var PHOTO_PLACEHOLDER_SVG =
    '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7.5" y="10.5" width="33" height="27" rx="8"/><circle cx="18" cy="21" r="2.6"/><path d="m12 32 8.2-8.2a1.2 1.2 0 0 1 1.7 0l5 5 4.1-4.1a1.2 1.2 0 0 1 1.7 0L43 30.4"/></svg>';

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[character];
    });
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function toChineseNumber(value) {
    var n = Math.floor(Number(value));
    var digits = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
    if (!Number.isFinite(n) || n < 0) return "";
    if (n < 10) return digits[n];
    if (n < 20) return "十" + (n % 10 ? digits[n % 10] : "");
    if (n < 100) {
      return digits[Math.floor(n / 10)] + "十" + (n % 10 ? digits[n % 10] : "");
    }
    return String(n);
  }

  function countWord(value) {
    return Number(value) === 2 ? "两" : toChineseNumber(value);
  }

  function dateParts(date) {
    var numbers = String(date || "").match(/\d+/g) || [];
    var month = NaN;
    var day = NaN;
    if (numbers.length >= 2) {
      month = parseInt(numbers[numbers.length - 2], 10);
      day = parseInt(numbers[numbers.length - 1], 10);
    }
    var valid = month >= 1 && month <= 12 && day >= 1 && day <= 31;
    return {
      month: month,
      day: day,
      valid: valid,
      dayText: Number.isFinite(day) ? pad(day) : String(date || "")
    };
  }

  function chineseDate(date) {
    var parts = dateParts(date);
    if (!parts.valid) return String(date || "");
    return toChineseNumber(parts.month) + "月" + toChineseNumber(parts.day) + "日";
  }

  function nodeTitle(node) {
    var title = String(node.title || "").trim();
    if (title) return title;
    return node.kind === "letter" ? LETTER_TITLE : DEFAULT_TITLE;
  }

  function nodeSummary(node) {
    var summary = String(node.summary || "").trim();
    if (summary) return summary;
    return node.kind === "letter" ? LETTER_SUMMARY : DEFAULT_SUMMARY;
  }

  function nodePhotos(node) {
    return Array.isArray(node.photos)
      ? node.photos.map(function (photo) {
          return versionPhoto(photo);
        }).filter(Boolean)
      : [];
  }

  function sealTextFor(node) {
    var letter = node && node.letter ? node.letter : {};
    var seal = String(letter.sealText || "").trim();
    return (seal || RECIPIENT.slice(0, 1) || "迅").slice(0, 2);
  }

  function toneFor(index) {
    return TONES[Math.abs(index) % TONES.length];
  }

  var els = {
    body: document.body,
    cover: $("#cover"),
    bookIntro: $("#bookIntro"),
    topbar: $("#topbar"),
    brandHome: $("#brandHome"),
    openBlessingBtn: $("#openBlessing"),
    timeline: $("#timeline"),
    stage: $("#timelineStage"),
    threadProgress: $("#threadProgress"),
    waveSvg: $("#waveSvg"),
    waveBase: $("#waveBase"),
    waveProgress: $("#waveProgress"),
    waveFlow: $("#waveFlow"),
    nodesEl: $("#nodes"),
    endingHint: $("#endingHint"),
    endingTitle: $("#endingTitle"),
    endingAction: $("#endingAction"),
    ambient: $("#ambient"),
    ambientMotes: $("#ambientMotes"),
    roomSnow: $("#roomSnow"),
    detail: $("#detail"),
    detailBack: $("#detailBack"),
    detailScroll: $("#detailScroll"),
    detailInner: $("#detailInner"),
    detailCount: $("#detailCount"),
    finale: $("#finale"),
    finaleReel: $("#finaleReel"),
    finaleSlides: $("#finaleSlides"),
    finaleMosaic: $("#finaleMosaic"),
    heartParticles: $("#heartParticles"),
    fireworks: $("#fireworks"),
    heartSvg: $("#heartSvg"),
    heartFill: $("#heartFill"),
    heartAura: $("#heartAura"),
    heartSheen: $("#heartSheen"),
    heartHighlight: $("#heartHighlight"),
    heartRim: $("#heartRim"),
    heartLine: $("#heartLine"),
    morphLine: $("#morphLine"),
    heartCenter: $("#heartCenter"),
    countdownTime: $("#countdownTime"),
    finaleBless: $("#finaleBless"),
    blessingModal: $("#blessingModal"),
    blessingCard: $(".blessing__card"),
    blessingClose: $("#blessingClose"),
    blessingBackdrop: $("#blessingBackdrop"),
    blessingConfirm: $("#blessingConfirm"),
    blessingTitle: $("#blessingTitle"),
    blessingSub: $("#blessingSub"),
    themeColor: $('meta[name="theme-color"]'),
    musicToggle: $("#musicToggle"),
    musicMain: $("#musicMain"),
    musicFinale: $("#musicFinale")
  };

  var state = {
    entered: false,
    entering: false,
    detailOpen: false,
    currentDetail: -1,
    detailReturnFocus: null,
    photoIndex: 0,
    photoCount: 0,
    lastNodeSeen: false,
    openedLetters: new Set(),
    letterClosing: false,
    blessingOpen: false,
    blessingMode: "",
    blessingReturnFocus: null,
    finaleActive: false,
    finaleFormed: false,
    finalePhase: "idle",
    finalePreloadStarted: false,
    morphAnimating: false,
    morphFrame: 0,
    finaleGeometry: null,
    finaleGeometryDirty: false,
    fireworksStarted: false,
    observersReady: false,
    layoutHorizontal: false,
    waveGeometry: null,
    finaleStartHorizontal: false,
    motesBuilt: false,
    snowBuilt: false,
    overallProgress: 0
  };

  var musicState = {
    prepared: false,
    engineReady: false,
    usingWebAudio: false,
    ctx: null,
    master: null,
    mainEl: null,
    finaleEl: null,
    mainGain: null,
    finaleGain: null,
    mainSource: null,
    finaleSource: null,
    started: false,
    muted: false,
    blocked: false,
    finaleStarted: false,
    failedMain: false,
    failedFinale: false
  };

  var timelineTicking = false;
  var pageSwipe = {
    wheel: 0,
    wheelTimer: 0,
    touch: null
  };
  var finaleReelState = {
    scenes: [],
    timers: [],
    sceneDuration: 0,
    mosaicCount: 0,
    mosaicTiles: [],
    phase: "idle"
  };
  var detailSwipe = {
    wheel: 0,
    wheelTimer: 0,
    touch: null
  };

  var fireworks = {
    ctx: null,
    W: 0,
    H: 0,
    dpr: 1,
    stars: [],
    rockets: [],
    sparks: [],
    flashes: [],
    running: false,
    raf: 0,
    lastTs: 0,
    nextAuto: 0,
    started: false
  };

  var heartParticles = {
    canvas: null,
    gl: null,
    program: null,
    buffer: null,
    count: 0,
    W: 0,
    H: 0,
    dpr: 1,
    ready: false,
    failed: false,
    startAt: 0,
    textDuration: 1500,
    morphAt: 0,
    morphDuration: 1800,
    formed: false,
    formedAt: 0,
    userYaw: 0,
    userPitch: 0,
    userYawTarget: 0,
    userPitchTarget: 0,
    uniform: {},
    attribute: {}
  };

  var PATTERNS = [
    [[41, 78, 82], [35, 84, 86], [48, 72, 88], [30, 74, 80]],
    [[350, 68, 78], [6, 78, 82], [336, 62, 82], [356, 84, 86]],
    [[24, 76, 76], [39, 82, 84], [14, 76, 78], [52, 70, 84]],
    [[220, 40, 84], [204, 44, 86], [44, 78, 84], [350, 62, 84]],
    [[278, 40, 84], [316, 42, 84], [44, 78, 84], [350, 62, 82]]
  ];

  var GOLD_PATTERN = [
    [42, 82, 90],
    [40, 70, 96],
    [46, 88, 92],
    [38, 78, 86]
  ];

  var timeState = {
    timer: 0,
    lastText: ""
  };

  /* ============================================================
     工具 · 内容与状态
     ============================================================ */

  function populateStaticCopy() {
    var firstNode = NODES[0] || {};
    var lastNode = NODES[LAST_INDEX] || {};
    var firstDate = String(firstNode.date || "");
    var lastDate = String(lastNode.date || "");
    var firstLetter = firstNode.letter || {};
    var envelopeTo = String(firstLetter.envelopeTo || "致 " + RECIPIENT).trim();

    $$("[data-start-date]").forEach(function (node) {
      node.textContent = firstDate;
    });
    $$("[data-end-date]").forEach(function (node) {
      node.textContent = lastDate;
    });
    $$("[data-recipient]").forEach(function (node) {
      node.textContent = RECIPIENT;
    });
    $$("[data-recipient-envelope]").forEach(function (node) {
      node.textContent = envelopeTo;
    });
    $$("[data-seal-text]").forEach(function (node) {
      node.textContent = sealTextFor(firstNode);
    });

    var countCn = countWord(NODES.length);
    var introCount = $("#introCount");
    var introCountText = $("#introCountText");
    if (introCount) introCount.textContent = countCn;
    if (introCountText) introCountText.textContent = countCn;

    if (els.blessingTitle) {
      els.blessingTitle.textContent = RECIPIENT + "新年快乐！";
    }
    if (els.blessingSub) {
      els.blessingSub.innerHTML = "愿新岁，胜旧年。<br>愿每一页，都有我在。";
    }
    document.title = RECIPIENT + "好不好奇点开是什么惊喜呀！";
  }

  function syncBodyLock() {
    var locked =
      !state.entered ||
      state.entering ||
      state.detailOpen ||
      state.blessingOpen ||
      state.finaleActive;
    els.body.classList.toggle("is-locked", locked);
  }

  function setInert(element, value) {
    if (!element) return;
    try {
      element.inert = !!value;
    } catch (error) {
      if (value) element.setAttribute("inert", "");
      else element.removeAttribute("inert");
    }
  }

  function syncInert() {
    var modalOpen = state.blessingOpen;
    var onCover = !state.entered;

    setInert(els.cover, state.entered || state.entering || modalOpen);
    setInert(
      els.topbar,
      onCover ||
        state.entering ||
        state.detailOpen ||
        modalOpen ||
        state.finaleActive
    );
    setInert(
      els.timeline,
      onCover ||
        state.entering ||
        state.detailOpen ||
        modalOpen ||
        state.finaleActive
    );
    setInert(els.detail, !state.detailOpen || modalOpen || state.finaleActive);
    setInert(els.finale, !state.finaleActive || modalOpen);
    setInert(els.blessingModal, !modalOpen);
  }

  function setThemeColor(color) {
    if (!els.themeColor) return;
    els.themeColor.setAttribute("content", color);
  }

  /* ============================================================
     时间线渲染
     ============================================================ */

  function miniLetterMarkup(seal) {
    return (
      '<span class="mini-letter" aria-hidden="true">' +
      '<span class="mini-letter__body"></span>' +
      '<span class="mini-letter__seal">' +
      escapeHtml(seal) +
      "</span>" +
      "</span>"
    );
  }

  function buildTimelineItem(node, index) {
    var isLetter = node.kind === "letter";
    var isLast = index === LAST_INDEX;
    var side = index % 2 === 0 ? "left" : "right";
    var dateCN = chineseDate(node.date);
    var title = nodeTitle(node);
    var summary = nodeSummary(node);
    var photos = nodePhotos(node);
    var tone = toneFor(index);
    var seal = sealTextFor(node);
    var parts = dateParts(node.date);
    var cardClass = "node-card" + (isLetter ? " node-card--letter" : "");
    var kicker = isLetter ? "LETTER" : "PAGE " + pad(index + 1);

    var art = "";
    if (isLetter) {
      art += miniLetterMarkup(seal);
    } else {
      art +=
        '<span class="node-card__number" aria-hidden="true">' +
        escapeHtml(parts.dayText) +
        "</span>";
      if (photos.length) {
        art +=
          '<img src="' +
          escapeHtml(variantPhoto(photos[0], "thumbs")) +
          '" alt="" loading="lazy" decoding="async" draggable="false">';
      }
    }

    return (
      '<article class="timeline-item timeline-item--' +
      side +
      '" data-index="' +
      index +
      '">' +
      '<button class="date-node" type="button" data-open-index="' +
      index +
      '">' +
      escapeHtml(node.date || "") +
      "</button>" +
      '<button class="' +
      cardClass +
      '" type="button" data-open-index="' +
      index +
      '" style="--card-tone-a:' +
      tone[0] +
      ";--card-tone-b:" +
      tone[1] +
      ';">' +
      '<span class="node-card__art">' +
      art +
      '<span class="node-card__kicker">' +
      kicker +
      "</span>" +
      (isLast ? '<span class="node-card__badge">最后一页</span>' : "") +
      "</span>" +
      '<span class="node-card__body">' +
      '<span class="node-card__title">' +
      escapeHtml(title) +
      "</span>" +
      '<span class="node-card__summary">' +
      escapeHtml(summary) +
      "</span>" +
      "</span>" +
      "</button>" +
      "</article>"
    );
  }

  function renderTimeline() {
    if (!els.nodesEl) return;
    if (!NODES.length) {
      els.nodesEl.innerHTML =
        '<p style="text-align:center;color:var(--ink-soft);padding:40px 0;">还没有节点，去 content.js 里写下第一个日期吧。</p>';
      return;
    }
    els.nodesEl.innerHTML = NODES.map(buildTimelineItem).join("");
    installHapticOverlays(els.nodesEl);
  }

  function updateEnding() {
    if (!els.endingHint) return;

    if (state.lastNodeSeen) {
      els.endingHint.classList.add("is-unlocked");
      els.endingTitle.textContent = "把这条线，收成一颗心。";
      setHostText(els.endingAction, "收拢这条线");
    } else {
      els.endingHint.classList.remove("is-unlocked");
      els.endingTitle.textContent = "线还没走完。";
      setHostText(els.endingAction, "最后一页");
    }

    if (els.endingAction) {
      els.endingAction.setAttribute(
        "aria-label",
        state.lastNodeSeen ? "收拢这条线，进入新年终章" : "最后一页"
      );
    }
  }

  function getOverallScrollProgress() {
    if (state.layoutHorizontal) {
      var maxX = els.timeline.scrollWidth - els.timeline.clientWidth;
      return maxX > 0 ? clamp(els.timeline.scrollLeft / maxX, 0, 1) : 0;
    }
    var maxY = document.documentElement.scrollHeight - window.innerHeight;
    return maxY > 0 ? clamp(window.scrollY / maxY, 0, 1) : 0;
  }

  function updateAmbientTime(progress) {
    if (!els.ambient) return;
    els.ambient.style.setProperty("--time-progress", progress.toFixed(3));
  }

  function updateWaveProgress() {
    if (!els.stage || !els.waveProgress) return;
    var stageRect = els.stage.getBoundingClientRect();
    var timelineRect = els.timeline.getBoundingClientRect();
    if (!stageRect.width) return;
    var reference = timelineRect.left + els.timeline.clientWidth * 0.58;
    var progress = clamp((reference - stageRect.left) / stageRect.width, 0, 1);
    var length = state.waveGeometry ? state.waveGeometry.length : 0;
    if (length) {
      els.waveProgress.style.strokeDashoffset = String(length * (1 - progress));
    }
  }

  function updateTimelineProgress() {
    var overall = getOverallScrollProgress();
    state.overallProgress = overall;
    updateAmbientTime(overall);

    if (state.layoutHorizontal) {
      updateWaveProgress();
      return;
    }

    if (!els.stage || !els.threadProgress) return;
    var rect = els.stage.getBoundingClientRect();
    var reference = window.innerHeight * 0.56;
    if (!rect.height) return;
    var progress = clamp((reference - rect.top) / rect.height, 0, 1);
    els.threadProgress.style.height = (progress * 100).toFixed(2) + "%";
  }

  function requestTimelineUpdate() {
    if (timelineTicking) return;
    timelineTicking = true;
    window.requestAnimationFrame(function () {
      timelineTicking = false;
      updateTimelineProgress();
    });
  }

  function buildAmbientMotes() {
    if (!els.ambientMotes || state.motesBuilt) return;
    state.motesBuilt = true;

    var random = createRandom(20260605 + Math.round(window.innerWidth) + Math.round(window.innerHeight));
    var frag = document.createDocumentFragment();
    var count = REDUCE ? 8 : LITE_RENDER ? 10 : 18;

    for (var i = 0; i < count; i += 1) {
      var large = i % 5 === 4;
      var size = large ? 8 + random() * 8 : 2 + random() * 3.6;
      var blur = large ? 2.4 + random() * 2 : 0.2 + random() * 0.8;
      var opacity = large ? 0.12 + random() * 0.1 : 0.3 + random() * 0.35;
      var mote = document.createElement("span");
      mote.className = "mote";
      mote.style.left = (random() * 100).toFixed(2) + "%";
      mote.style.top = (8 + random() * 88).toFixed(2) + "%";
      mote.style.setProperty("--size", size.toFixed(2) + "px");
      mote.style.setProperty("--blur", blur.toFixed(2) + "px");
      mote.style.setProperty("--opacity", opacity.toFixed(2));
      mote.style.setProperty("--duration", (17 + random() * 18).toFixed(2) + "s");
      mote.style.setProperty("--delay", (-(random() * 16)).toFixed(2) + "s");
      mote.style.setProperty("--drift-x", (random() * 80 - 40).toFixed(1) + "px");
      mote.style.setProperty("--drift-y", (random() * 50 - 25).toFixed(1) + "px");
      frag.appendChild(mote);
    }

    els.ambientMotes.appendChild(frag);
  }

  function buildRoomSnow() {
    if (!els.roomSnow || state.snowBuilt) return;
    state.snowBuilt = true;

    var random = createRandom(20261231 + Math.round(window.innerWidth) + Math.round(window.innerHeight));
    var frag = document.createDocumentFragment();
    var count = REDUCE ? 6 : LITE_RENDER ? 14 : 32;

    for (var i = 0; i < count; i += 1) {
      var flake = document.createElement("span");
      flake.className = "snowflake";
      flake.style.left = (2 + random() * 96).toFixed(2) + "%";
      flake.style.setProperty("--size", (1.4 + random() * 3).toFixed(2) + "px");
      flake.style.setProperty("--duration", (7 + random() * 11).toFixed(2) + "s");
      flake.style.setProperty("--delay", (-(random() * 15)).toFixed(2) + "s");
      flake.style.setProperty("--drift", (random() * 42 - 21).toFixed(1) + "px");
      flake.style.setProperty("--blur", (random() * 0.9).toFixed(2) + "px");
      flake.style.setProperty("--opacity", (0.34 + random() * 0.54).toFixed(2));
      frag.appendChild(flake);
    }

    els.roomSnow.appendChild(frag);
  }

  function setupTimelineObservers() {
    var items = $$(".timeline-item", els.nodesEl);
    if (!items.length) return;

    if (!("IntersectionObserver" in window) || REDUCE) {
      items.forEach(function (item) {
        item.classList.add("is-visible");
      });
      updateTimelineProgress();
      return;
    }

    if (state.observersReady) {
      items.forEach(function (item) {
        item.classList.add("is-visible");
      });
      return;
    }
    state.observersReady = true;

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var index = items.indexOf(entry.target);
          if (index < 0) return;

          // 如果用户快速滑到后面，前面已经越过的节点也一起显现。
          for (var i = 0; i <= index; i += 1) {
            items[i].classList.add("is-visible");
            observer.unobserve(items[i]);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );

    items.forEach(function (item) {
      observer.observe(item);
    });
  }

  function layoutHorizontalWave() {
    if (!state.layoutHorizontal || !state.entered) return;
    if (!els.stage || !els.nodesEl || !els.waveBase) return;

    var items = $$(".timeline-item", els.nodesEl);
    if (!items.length) return;

    var stageRect = els.stage.getBoundingClientRect();
    var stageW = els.stage.offsetWidth;
    var stageH = els.stage.offsetHeight;
    if (!stageW || !stageH) return;

    var nodeSize = 44;
    var maxAbove = 0;
    var maxBelow = 0;
    var centers = [];
    var firstItemWidth = 0;

    items.forEach(function (item) {
      var itemRect = item.getBoundingClientRect();
      if (!firstItemWidth) firstItemWidth = itemRect.width;
      centers.push(itemRect.left - stageRect.left + itemRect.width / 2);

      var dateNode = item.querySelector(".date-node");
      if (dateNode) {
        nodeSize = dateNode.getBoundingClientRect().width || nodeSize;
      }

      var card = item.querySelector(".node-card");
      if (card) {
        var cardHeight = card.offsetHeight;
        if (item.classList.contains("timeline-item--left")) {
          maxAbove = Math.max(maxAbove, cardHeight);
        } else {
          maxBelow = Math.max(maxBelow, cardHeight);
        }
      }
    });

    var gap = clamp(window.innerHeight * 0.024, 8, 14);
    var margin = clamp(stageH * 0.035, 8, 16);
    var nodeRadius = nodeSize / 2;

    var upper = margin + nodeRadius + gap + maxAbove;
    var lower = stageH - margin - nodeRadius - gap - maxBelow;
    var centerY = (upper + lower) / 2;
    var maxAmplitude = Math.max(0, (lower - upper) / 2 - 2);
    var portraitView = window.innerHeight > window.innerWidth;
    var targetAmplitude = portraitView
      ? clamp(stageH * 0.15, 14, 160)
      : clamp(stageH * 0.1, 10, 90);
    var amplitude = Math.min(targetAmplitude, maxAmplitude);

    if (!Number.isFinite(centerY)) centerY = stageH / 2;
    if (!Number.isFinite(amplitude) || amplitude < 0) amplitude = 0;

    var firstCenter = centers[0];
    var spacing = centers.length > 1 ? centers[1] - centers[0] : firstItemWidth;
    if (!spacing || spacing < 20) spacing = firstItemWidth || 260;

    function waveYAt(x) {
      // 第一张卡片在上方，对应波峰；第二张在下方，对应波谷。
      return centerY - amplitude * Math.cos((Math.PI * (x - firstCenter)) / spacing);
    }

    items.forEach(function (item) {
      var itemRect = item.getBoundingClientRect();
      var center = itemRect.left - stageRect.left + itemRect.width / 2;
      item.style.setProperty("--node-y", waveYAt(center).toFixed(2) + "px");
    });

    var step = 6;
    var d = "";
    var x;

    for (x = 0; x < stageW; x += step) {
      d += (x === 0 ? "M" : "L") + x.toFixed(1) + " " + waveYAt(x).toFixed(2) + " ";
    }
    d += "L" + stageW.toFixed(1) + " " + waveYAt(stageW).toFixed(2);

    if (els.waveSvg) {
      els.waveSvg.setAttribute("viewBox", "0 0 " + stageW + " " + stageH);
    }
    if (els.waveBase) els.waveBase.setAttribute("d", d);
    if (els.waveProgress) els.waveProgress.setAttribute("d", d);
    if (els.waveFlow) els.waveFlow.setAttribute("d", d);

    var length = 0;
    try {
      length = els.waveBase.getTotalLength();
    } catch (error) {
      length = 0;
    }

    state.waveGeometry = {
      W: stageW,
      H: stageH,
      centerY: centerY,
      amplitude: amplitude,
      spacing: spacing,
      length: length
    };

    if (els.waveProgress) {
      els.waveProgress.style.strokeDasharray = length + " " + length;
      els.waveProgress.style.strokeDashoffset = String(length);
    }

    updateWaveProgress();
  }

  function setWindowScrollInstant(top) {
    var root = document.documentElement;
    var previous = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, top);
    root.style.scrollBehavior = previous;
  }

  function restoreOverallScrollProgress(progress) {
    var value = clamp(Number(progress) || 0, 0, 1);
    if (state.layoutHorizontal) {
      setWindowScrollInstant(0);
      var maxX = els.timeline.scrollWidth - els.timeline.clientWidth;
      els.timeline.scrollLeft = maxX > 0 ? value * maxX : 0;
    } else {
      els.timeline.scrollLeft = 0;
      var maxY = document.documentElement.scrollHeight - window.innerHeight;
      setWindowScrollInstant(maxY > 0 ? value * maxY : 0);
    }
  }

  function scrollToTimelineEnd() {
    var behavior = REDUCE ? "auto" : "smooth";
    if (state.layoutHorizontal) {
      els.timeline.scrollTo({
        left: els.timeline.scrollWidth,
        behavior: behavior
      });
    } else {
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: behavior
      });
    }
  }

  function scrollToTimelineStart() {
    var behavior = REDUCE ? "auto" : "smooth";
    if (state.layoutHorizontal) {
      els.timeline.scrollTo({ left: 0, behavior: behavior });
    } else {
      window.scrollTo({ top: 0, behavior: behavior });
    }
  }

  function refreshLayoutForViewport(options) {
    options = options || {};
    if (state.finaleActive) return;

    var nextHorizontal = !!HORIZONTAL_QUERY.matches;
    var changed = nextHorizontal !== state.layoutHorizontal;
    var progress = changed && state.entered ? state.overallProgress : 0;

    if (changed) {
      state.layoutHorizontal = nextHorizontal;
      els.body.classList.toggle("layout-horizontal", nextHorizontal);
      document.documentElement.classList.toggle("layout-horizontal", nextHorizontal);
      resetPageSwipeWheel();
      pageSwipe.touch = null;
      resetDetailSwipe();
      updateEnding();
      updateLastCueMode();
    }

    if (!state.entered) return;

    if (changed || options.forceLayout) {
      window.requestAnimationFrame(function () {
        if (state.finaleActive || !state.entered) return;
        if (changed) restoreOverallScrollProgress(progress);
        if (state.layoutHorizontal) layoutHorizontalWave();
        requestTimelineUpdate();
      });
    }
  }

  /* ============================================================
     触感与按压反馈
     ============================================================ */

  function isIosLike() {
    if (typeof navigator === "undefined") return false;
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    );
  }

  function haptic(kind) {
    var pattern = HAPTIC_PATTERNS[kind] || HAPTIC_PATTERNS.light;
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return false;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return false;

    try {
      return navigator.vibrate(pattern);
    } catch (error) {
      return false;
    }
  }

  function hapticKindForClick(target) {
    if (!target || !target.closest) return "";

    if (target.closest("#finaleBless, #heartCenter")) return "heavy";
    if (target.closest("#blessingConfirm")) return "success";
    if (target.closest("#musicToggle, .photo-nav")) return "selection";

    if (
      target.closest(
        "#cover, #letterSealed, #endingAction, [data-action='finish'], [data-action='open-letter']"
      )
    ) {
      return "medium";
    }

    if (
      target.closest(
        "#detailBack, #blessingClose, #blessingBackdrop, [data-action='close-detail']"
      )
    ) {
      return "light";
    }

    if (target.closest("[data-open-index]")) return "light";
    if (target.closest("[data-action]")) return "light";
    if (target.closest("#openBlessing, .brand, .brandHome, .btn")) return "light";
    return "";
  }

  function handleHapticClick(event) {
    if (isIosLike() || !event.isTrusted) return;

    var kind = hapticKindForClick(event.target);
    if (kind) haptic(kind);
  }

  /*
   * iOS Safari 没有 navigator.vibrate。
   * 这里借鉴 tijnjh/ios-haptics 的办法：在按钮上叠一层透明 label，
   * 点击时由真实的 label tap 去切换隐藏的 <input switch>，触发系统触感。
   * 没有 switch 支持的浏览器会安静地退化成普通点击，不影响任何操作。
   */
  function installHapticOverlays(root) {
    if (!isIosLike()) return;

    var scope = root && root.querySelectorAll ? root : document;
    var elements = scope.querySelectorAll(HAPTIC_TAP_SELECTOR);

    elements.forEach
      ? elements.forEach(installOne)
      : Array.prototype.forEach.call(elements, installOne);

    function installOne(element) {
      if (!element || element.disabled) return;
      if (element.hasAttribute("data-haptic-host")) return;
      if (element.closest && element.closest("[data-haptic-host='true']")) return;

      var computedPosition = window.getComputedStyle(element).position;
      if (computedPosition === "static") element.style.position = "relative";

      var label = document.createElement("label");
      label.className = "haptic-tap-label";
      label.setAttribute("aria-hidden", "true");

      var input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("switch", "");
      input.setAttribute("aria-hidden", "true");
      input.tabIndex = -1;
      input.className = "haptic-tap-switch";
      input.addEventListener("click", function (event) {
        event.stopPropagation();
      });

      label.appendChild(input);
      element.appendChild(label);
      element.setAttribute("data-haptic-host", "true");
      element.classList.add("haptic-tap-host");
    }
  }

  function setHostText(button, text) {
    if (!button) return;

    var label = null;
    for (var i = 0; i < button.childNodes.length; i += 1) {
      var child = button.childNodes[i];
      if (child.nodeType === 1 && child.classList.contains("haptic-tap-label")) {
        label = child;
        break;
      }
    }

    if (!label) {
      button.textContent = text;
      return;
    }

    var children = Array.prototype.slice.call(button.childNodes);
    children.forEach(function (child) {
      if (child !== label) button.removeChild(child);
    });
    button.insertBefore(document.createTextNode(text), label);
  }

  function pressTargetForEvent(event) {
    if (!event.target || !event.target.closest) return null;

    var direct = event.target.closest(PRESS_SELECTOR);
    if (direct) return direct;

    var cover = event.target.closest("#cover");
    if (cover) return cover.querySelector(".cover-lamp");

    var sealed = event.target.closest("#letterSealed");
    if (sealed) return sealed.querySelector(".envelope__seal");

    return null;
  }

  function handlePressStart(event) {
    if (event.button !== undefined && event.button !== 0) return;

    var target = pressTargetForEvent(event);
    if (!target) return;

    if (pressTracker.target && pressTracker.target !== target) {
      pressTracker.target.classList.remove("is-tapped");
    }

    window.clearTimeout(pressTracker.timer);
    target.classList.remove("is-tapped");
    if (target.getBoundingClientRect) target.getBoundingClientRect();
    target.classList.add("is-tapped");

    pressTracker.target = target;
    pressTracker.pointerId = event.pointerId;
    pressTracker.startX = event.clientX;
    pressTracker.startY = event.clientY;
    pressTracker.timer = window.setTimeout(function () {
      if (pressTracker.target === target) {
        target.classList.remove("is-tapped");
        pressTracker.target = null;
      }
    }, 560);
  }

  function handlePressMove(event) {
    var target = pressTracker.target;
    if (!target || event.pointerId !== pressTracker.pointerId) return;

    if (
      Math.abs(event.clientX - pressTracker.startX) +
        Math.abs(event.clientY - pressTracker.startY) <
      10
    ) {
      return;
    }

    window.clearTimeout(pressTracker.timer);
    target.classList.remove("is-tapped");
    pressTracker.target = null;
  }

  function handlePressEnd(event) {
    if (pressTracker.target && event.pointerId === pressTracker.pointerId) {
      pressTracker.pointerId = null;
    }
  }

  function bindNodeSpotlight() {
    if (!els.nodesEl) return;

    els.nodesEl.addEventListener(
      "pointermove",
      function (event) {
        if (event.pointerType === "touch") return;
        var card = event.target.closest(".node-card");
        if (!card) return;
        var rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        var x = clamp(((event.clientX - rect.left) / rect.width) * 100, 0, 100);
        var y = clamp(((event.clientY - rect.top) / rect.height) * 100, 0, 100);
        card.style.setProperty("--card-light-x", x.toFixed(1) + "%");
        card.style.setProperty("--card-light-y", y.toFixed(1) + "%");
      },
      { passive: true }
    );

    els.nodesEl.addEventListener(
      "pointerout",
      function (event) {
        var card = event.target.closest(".node-card");
        if (!card) return;
        var to = event.relatedTarget;
        if (to && card.contains(to)) return;
        card.style.removeProperty("--card-light-x");
        card.style.removeProperty("--card-light-y");
      },
      { passive: true }
    );
  }

  function bindTactileFeedback() {
    installHapticOverlays(document);
    document.addEventListener("click", handleHapticClick, true);
    document.addEventListener("pointerdown", handlePressStart, { passive: true, capture: true });
    document.addEventListener("pointermove", handlePressMove, { passive: true, capture: true });
    document.addEventListener("pointerup", handlePressEnd, { passive: true, capture: true });
    document.addEventListener("pointercancel", handlePressEnd, { passive: true, capture: true });
    bindNodeSpotlight();
  }

  /* ============================================================
     背景音乐
     ============================================================ */

  function musicUpdateToggle() {
    var button = els.musicToggle;
    if (!button) return;

    if (!MUSIC_ENABLED || (musicState.failedMain && musicState.failedFinale)) {
      button.hidden = true;
      return;
    }

    button.hidden = false;
    var muted = musicState.muted;
    button.classList.toggle("is-muted", muted);
    button.setAttribute("aria-label", muted ? "开启音乐" : "关闭音乐");
    button.setAttribute("aria-pressed", muted ? "false" : "true");
    button.title = muted ? "开启音乐" : "关闭音乐";
  }

  function musicPrepare() {
    if (musicState.prepared) return;
    musicState.prepared = true;

    if (!MUSIC_ENABLED) {
      musicUpdateToggle();
      return;
    }

    if (els.musicMain) {
      if (MUSIC_MAIN_SRC) {
        musicState.mainEl = els.musicMain;
        // 封面阶段先不要连主曲一起下载，等用户点灯后再加载。
        els.musicMain.preload = "none";
        els.musicMain.loop = MUSIC_MAIN_LOOP;
        els.musicMain.addEventListener("error", function () {
          musicState.failedMain = true;
          musicUpdateToggle();
        });
      } else {
        musicState.failedMain = true;
      }
    }

    if (els.musicFinale) {
      if (MUSIC_FINALE_SRC) {
        musicState.finaleEl = els.musicFinale;
        // 终章曲只在进入终章时加载，避免手机一打开就吃掉十几 MB 流量。
        els.musicFinale.preload = "none";
        els.musicFinale.loop = MUSIC_FINALE_LOOP;
        els.musicFinale.addEventListener("error", function () {
          musicState.failedFinale = true;
          musicUpdateToggle();
        });
      } else {
        musicState.failedFinale = true;
      }
    }

    musicUpdateToggle();
  }

  function musicLoadMain() {
    var el = musicState.mainEl;
    if (!el || !MUSIC_MAIN_SRC || el.getAttribute("src")) return;
    el.preload = "auto";
    el.src = MUSIC_MAIN_SRC;
  }

  function musicLoadFinale() {
    var el = musicState.finaleEl;
    if (!el || !MUSIC_FINALE_SRC || el.getAttribute("src")) return;
    el.preload = "auto";
    el.src = MUSIC_FINALE_SRC;
  }

  function musicEnsureContext() {
    if (musicState.engineReady) return musicState.usingWebAudio;
    musicState.engineReady = true;

    var Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) {
      musicState.usingWebAudio = false;
      return false;
    }

    try {
      var ctx = new Context();
      var master = ctx.createGain();
      master.gain.value = musicState.muted ? 0 : 1;
      master.connect(ctx.destination);

      musicState.ctx = ctx;
      musicState.master = master;

      if (musicState.mainEl) {
        var mainGain = ctx.createGain();
        mainGain.gain.value = 0;
        mainGain.connect(master);
        musicState.mainGain = mainGain;
        musicState.mainSource = ctx.createMediaElementSource(musicState.mainEl);
        musicState.mainSource.connect(mainGain);
      }

      if (musicState.finaleEl) {
        var finaleGain = ctx.createGain();
        finaleGain.gain.value = 0;
        finaleGain.connect(master);
        musicState.finaleGain = finaleGain;
        musicState.finaleSource = ctx.createMediaElementSource(musicState.finaleEl);
        musicState.finaleSource.connect(finaleGain);
      }

      musicState.usingWebAudio = true;
    } catch (error) {
      musicState.usingWebAudio = false;
      musicState.ctx = null;
      musicState.master = null;
      musicState.mainGain = null;
      musicState.finaleGain = null;
      musicState.mainSource = null;
      musicState.finaleSource = null;
    }

    return musicState.usingWebAudio;
  }

  function musicResumeContext() {
    var ctx = musicState.ctx;
    if (!ctx || ctx.state !== "suspended" || typeof ctx.resume !== "function") return;

    var promise = ctx.resume();
    if (promise && typeof promise.catch === "function") {
      promise.catch(function () {});
    }
  }

  function musicFadeGain(node, target, duration) {
    if (!node || !node.gain || !musicState.ctx) return;

    var parameter = node.gain;
    var now = musicState.ctx.currentTime;

    try {
      var current = Math.max(0, Number(parameter.value) || 0);
      parameter.cancelScheduledValues(now);
      parameter.setValueAtTime(current, now);
      parameter.linearRampToValueAtTime(target, now + Math.max(0.05, duration / 1000));
    } catch (error) {
      parameter.value = target;
    }
  }

  function musicStartMain() {
    if (!MUSIC_ENABLED) return;
    musicPrepare();
    musicLoadMain();

    if (musicState.started) {
      musicResumeContext();
      return;
    }

    if (!musicState.mainEl && !musicState.finaleEl) return;
    musicState.started = true;

    var webAudio = musicEnsureContext();
    musicResumeContext();

    if (musicState.mainEl) {
      if (webAudio && musicState.mainGain) {
        musicState.mainGain.gain.value = 0;
        musicFadeGain(musicState.mainGain, MUSIC_MAIN_VOLUME, MUSIC_FADE_MS);
      } else {
        musicState.mainEl.volume = MUSIC_MAIN_VOLUME;
        musicState.mainEl.muted = musicState.muted;
      }

      var promise = musicState.mainEl.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(function () {
          musicState.blocked = true;
          musicState.muted = true;
          if (musicState.master) musicFadeGain(musicState.master, 0, 220);
          musicUpdateToggle();
        });
      }
    }

    musicUpdateToggle();
  }

  function musicStartFinale() {
    if (!MUSIC_ENABLED) return;
    musicPrepare();
    musicLoadFinale();
    if (musicState.finaleStarted || !musicState.finaleEl || musicState.failedFinale) return;

    musicState.finaleStarted = true;
    if (!musicState.started) musicState.started = true;

    var webAudio = musicEnsureContext();
    musicResumeContext();

    if (webAudio) {
      if (musicState.mainGain) musicFadeGain(musicState.mainGain, 0, MUSIC_FADE_MS);
      if (musicState.finaleGain) {
        musicState.finaleGain.gain.value = 0;
        musicFadeGain(musicState.finaleGain, MUSIC_FINALE_VOLUME, MUSIC_FADE_MS);
      }
    } else {
      musicState.finaleEl.volume = MUSIC_FINALE_VOLUME;
      musicState.finaleEl.muted = musicState.muted;
      if (musicState.mainEl) musicState.mainEl.pause();
    }

    if (MUSIC_FINALE_START_AT > 0) {
      var seek = function () {
        try {
          musicState.finaleEl.currentTime = MUSIC_FINALE_START_AT;
        } catch (error) {
          /* 音频元数据还没准备好时，浏览器会忽略 currentTime。 */
        }
      };

      if (musicState.finaleEl.readyState >= 1) {
        seek();
      } else {
        musicState.finaleEl.addEventListener("loadedmetadata", seek, { once: true });
      }
    }

    var promise = musicState.finaleEl.play();
    if (promise && typeof promise.catch === "function") {
      promise.catch(function () {
        musicState.blocked = true;
        musicState.muted = true;
        if (musicState.master) musicFadeGain(musicState.master, 0, 220);
        musicUpdateToggle();
      });
    }

    if (musicState.mainEl) {
      window.setTimeout(function () {
        if (musicState.finaleStarted) musicState.mainEl.pause();
      }, MUSIC_FADE_MS + 120);
    }

    musicUpdateToggle();
  }

  function musicCueFinale(cue) {
    if (!MUSIC_ENABLED || !musicState.started || musicState.finaleStarted) return;

    if (cue === "heart") {
      musicStartFinale();
      return;
    }

    if (cue === MUSIC_FINALE_CUE) {
      musicStartFinale();
    }
  }

  function musicSetMuted(muted) {
    musicState.muted = !!muted;

    if (musicState.master) {
      musicResumeContext();
      musicFadeGain(musicState.master, musicState.muted ? 0 : 1, 240);
    } else {
      if (musicState.mainEl) musicState.mainEl.muted = musicState.muted;
      if (musicState.finaleEl) musicState.finaleEl.muted = musicState.muted;
    }

    musicUpdateToggle();
  }

  function toggleMusic() {
    if (!MUSIC_ENABLED) return;
    musicPrepare();
    musicResumeContext();

    if (!musicState.started) {
      musicStartMain();
      return;
    }

    if (musicState.blocked) {
      var active = musicState.finaleStarted ? musicState.finaleEl : musicState.mainEl;
      if (active) {
        var promise = active.play();
        if (promise && typeof promise.catch === "function") {
          promise.catch(function () {});
        }
      }
      musicState.blocked = false;
      if (musicState.muted) {
        musicSetMuted(false);
        return;
      }
    }

    musicSetMuted(!musicState.muted);
  }

  /* ============================================================
     开场与祝福弹窗
     ============================================================ */

  function startEntering() {
    if (state.entered || state.entering) return;
    musicStartMain();
    state.entering = true;
    if (els.cover) els.cover.classList.add("is-leaving");

    var bookIntro = els.bookIntro;
    var useBookIntro = !REDUCE && !!bookIntro;
    if (useBookIntro) {
      bookIntro.hidden = false;
      bookIntro.classList.remove("is-open", "is-leaving");
      // 让过渡从 opacity: 0 的这一帧开始，而不是直接跳过淡入。
      void bookIntro.offsetWidth;
      bookIntro.classList.add("is-active");
      window.setTimeout(function () {
        if (state.entering) bookIntro.classList.add("is-open");
      }, 480);
      window.setTimeout(function () {
        if (state.entering) bookIntro.classList.add("is-leaving");
      }, 3250);
    }

    els.body.classList.remove("is-cover");
    els.body.classList.add("is-entered");
    syncBodyLock();
    syncInert();

    window.setTimeout(
      function () {
        if (els.cover) els.cover.hidden = true;
        if (bookIntro) {
          bookIntro.hidden = true;
          bookIntro.classList.remove("is-active", "is-open", "is-leaving");
        }
        state.entering = false;
        state.entered = true;
        syncBodyLock();
        syncInert();
        setThemeColor("#130d0b");
        setupTimelineObservers();
        if (state.layoutHorizontal) layoutHorizontalWave();
        requestTimelineUpdate();
        if (document.activeElement === document.body) {
          els.timeline.focus({ preventScroll: true });
        }
      },
      useBookIntro ? 3800 : REDUCE ? 60 : 900
    );
  }

  function configureBlessing(mode) {
    var labels = {
      entry: "收下祝福，翻开时间线",
      timeline: "收下祝福",
      finale: "收下祝福，继续看烟花"
    };
    if (els.blessingTitle) {
      els.blessingTitle.textContent = RECIPIENT + "新年快乐！";
    }
    if (els.blessingConfirm) {
      setHostText(els.blessingConfirm, labels[mode] || labels.timeline);
    }
  }

  function openBlessing(mode, trigger) {
    if (state.blessingOpen || state.entering) return;
    if (mode === "entry" && state.entered) mode = "timeline";

    state.blessingOpen = true;
    state.blessingMode = mode;
    state.blessingReturnFocus = trigger || document.activeElement;

    configureBlessing(mode);
    els.blessingModal.classList.add("is-open");
    els.blessingModal.setAttribute("aria-hidden", "false");
    syncBodyLock();
    syncInert();

    window.setTimeout(function () {
      if (state.blessingOpen && els.blessingConfirm) {
        els.blessingConfirm.focus({ preventScroll: true });
      }
    }, 90);
  }

  function closeBlessing(confirmed) {
    if (!state.blessingOpen) return;

    var mode = state.blessingMode;
    var returnFocus = state.blessingReturnFocus;

    state.blessingOpen = false;
    state.blessingMode = "";
    state.blessingReturnFocus = null;

    els.blessingModal.classList.remove("is-open");
    els.blessingModal.setAttribute("aria-hidden", "true");

    syncBodyLock();
    syncInert();

    if (mode === "entry") {
      if (confirmed) {
        startEntering();
      } else if (returnFocus && typeof returnFocus.focus === "function") {
        returnFocus.focus({ preventScroll: true });
      }
      return;
    }

    window.setTimeout(function () {
      if (returnFocus && typeof returnFocus.focus === "function") {
        returnFocus.focus({ preventScroll: true });
      }
    }, 80);
  }

  function trapFocus(event, container) {
    if (event.key !== "Tab" || !container) return;
    var focusable = $$(
      'button:not([disabled]):not([tabindex="-1"]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      container
    ).filter(function (node) {
      return node.offsetParent !== null || node === document.activeElement;
    });

    if (!focusable.length) {
      event.preventDefault();
      return;
    }

    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    var active = document.activeElement;

    if (!container.contains(active)) {
      event.preventDefault();
      first.focus();
      return;
    }
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ============================================================
     节点详情
     ============================================================ */

  function envelopeMarkup(letter, action) {
    var to = String(letter.envelopeTo || "致 " + RECIPIENT).trim();
    var seal = String(letter.sealText || RECIPIENT.slice(0, 1) || "迅").trim().slice(0, 2);

    return (
      '<div class="envelope" aria-hidden="true">' +
      '<div class="envelope__back"></div>' +
      '<div class="envelope__letter" aria-hidden="true">' +
      '<span class="envelope__letter-mark">' +
      escapeHtml(seal) +
      "</span>" +
      "<i></i><i></i><i></i>" +
      "</div>" +
      '<div class="envelope__body">' +
      '<div class="envelope__flap"></div>' +
      '<div class="envelope__fold envelope__fold--left"></div>' +
      '<div class="envelope__fold envelope__fold--right"></div>' +
      '<div class="envelope__fold envelope__fold--bottom"></div>' +
      "</div>" +
      '<div class="envelope__address"><strong>' +
      escapeHtml(to) +
      "</strong></div>" +
      "</div>" +
      '<button class="envelope__seal" type="button" data-action="' +
      action +
      '" aria-label="展开这封信"><span>' +
      escapeHtml(seal) +
      "</span></button>"
    );
  }

  function letterSheetMarkup(node, index, seal, opened) {
    var letter = node.letter || {};
    var dateCN = chineseDate(node.date);
    var greeting = String(letter.greeting || RECIPIENT + "：").trim();
    var paragraphs = Array.isArray(letter.paragraphs)
      ? letter.paragraphs.map(function (text) {
          return String(text || "").trim();
        }).filter(Boolean)
      : [];
    var closing = String(letter.closing || "").trim();
    var signature = String(letter.signature || "喜欢你的我").trim();

    var body = paragraphs.length
      ? paragraphs
          .map(function (text) {
            return "<p>" + escapeHtml(text) + "</p>";
          })
          .join("")
      : "<p>把想说的话，慢慢写在这里。</p>";

    return (
      '<article class="letter-sheet" id="letterSheet" tabindex="-1"' +
      (opened ? "" : " hidden") +
      ">" +
      '<span class="letter-sheet__seal" aria-hidden="true">' +
      escapeHtml(seal) +
      "</span>" +
      '<header class="letter-sheet__head"><span>' +
      escapeHtml(dateCN) +
      "</span><i></i></header>" +
      '<p class="letter-sheet__greeting">' +
      escapeHtml(greeting) +
      "</p>" +
      '<div class="letter-sheet__body">' +
      body +
      "</div>" +
      (closing
        ? '<p class="letter-sheet__closing">' + escapeHtml(closing) + "</p>"
        : "") +
      '<div class="letter-sheet__sign"><strong>' +
      escapeHtml(signature) +
      "</strong><small>" +
      escapeHtml(dateCN) +
      "</small></div>" +
      '<div class="letter-sheet__actions"><button class="btn btn--ink" type="button" data-action="close-detail">把信收好</button></div>' +
      "</article>"
    );
  }

  function lastCueMarkup() {
    return (
      '<section class="last-cue' +
      (state.layoutHorizontal ? " last-cue--horizontal" : "") +
      '" aria-label="收拢成爱心">' +
      '<h2 class="last-cue__title">把这一页，收进心里。</h2>' +
      '<button class="btn btn--ink" type="button" data-action="finish">收拢这条线</button>' +
      "</section>"
    );
  }

  function chapterNavMarkup(index) {
    function chapterButton(direction, targetIndex) {
      var target = NODES[targetIndex];
      var isNext = direction === "next";
      var label = isNext ? "下一章" : "上一章";
      var svgPath = isNext ? "m9.5 5.5 6.5 6.5-6.5 6.5" : "m14.5 5.5-6.5 6.5 6.5 6.5";
      var arrow =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
        svgPath +
        '"/></svg>';
      return (
        '<button class="chapter-nav__btn chapter-nav__btn--' +
        direction +
        '" type="button" data-action="chapter-' +
        direction +
        '"' +
        (target ? ' data-target-index="' + targetIndex + '"' : " disabled") +
        (target
          ? ' aria-label="' +
            escapeHtml(label + "：" + nodeTitle(target)) +
            '"'
          : ' aria-label="' + label + '"') +
        ">" +
        (isNext ? "<span>" + label + "</span>" + arrow : arrow + "<span>" + label + "</span>") +
        "</button>"
      );
    }

    return (
      '<nav class="chapter-nav" aria-label="章节切换">' +
      chapterButton("prev", index - 1) +
      chapterButton("next", index + 1) +
      "</nav>"
    );
  }

  function updateLastCueMode() {
    var cue = $(".last-cue", els.detailInner);
    if (!cue) return;
    cue.classList.toggle("last-cue--horizontal", state.layoutHorizontal);
  }

  function letterMarkup(node, index) {
    var letter = node.letter || {};
    var opened = state.openedLetters.has(index);
    var seal = sealTextFor(node);
    var title = nodeTitle(node);

    return (
      '<div class="letter-page">' +
      '<div class="letter-stage' +
      (opened ? " is-open" : "") +
      '" id="letterStage">' +
      '<div class="letter-sealed" id="letterSealed"' +
      (opened ? " hidden" : "") +
      ">" +
      '<header class="letter-sealed__head">' +
      '<p class="letter-sealed__meta"><span>' +
      escapeHtml(node.date || "") +
      "</span><span>" +
      escapeHtml(chineseDate(node.date)) +
      "</span></p>" +
      '<h2 class="letter-sealed__title">' +
      escapeHtml(title) +
      "</h2>" +
      "</header>" +
      '<div class="letter-envelope">' +
      envelopeMarkup(letter, "open-letter") +
      "</div>" +
      "</div>" +
      letterSheetMarkup(node, index, seal, opened) +
      "</div>" +
      (index === LAST_INDEX ? lastCueMarkup() : "") +
      chapterNavMarkup(index) +
      "</div>"
    );
  }

  function memoryMarkup(node, index) {
    var photos = nodePhotos(node);
    var tone = toneFor(index);
    var dateCN = chineseDate(node.date);
    var title = nodeTitle(node);
    var hasCustomSummary = !!String(node.summary || "").trim();
    var summary = String(node.summary || "").trim();
    var paragraphs = Array.isArray(node.paragraphs)
      ? node.paragraphs.map(function (text) {
          return String(text || "").trim();
        }).filter(Boolean)
      : [];
    var photoAspect = Number(node.photoAspect);
    var hasCustomAspect = isFinite(photoAspect) && photoAspect > 0;
    photoAspect = hasCustomAspect ? Math.min(3, Math.max(0.55, photoAspect)) : 0;

    var visual = "";
    if (photos.length) {
      var slides = photos
        .map(function (photo, photoIndex) {
          var slidePhoto = LITE_RENDER ? variantPhoto(photo, "reel") : photo;
          return (
            '<div class="photo-slide"><img src="' +
            escapeHtml(slidePhoto) +
            '" alt="' +
            escapeHtml(title) +
            " · 照片 " +
            (photoIndex + 1) +
            '" loading="eager" decoding="async" draggable="false"></div>'
          );
        })
        .join("");

      var controls = "";
      if (photos.length > 1) {
        controls =
          '<button class="photo-nav photo-nav--prev" type="button" data-action="prev-photo" aria-label="上一张照片">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5.5-6.5 6.5 6.5 6.5"/></svg>' +
          "</button>" +
          '<button class="photo-nav photo-nav--next" type="button" data-action="next-photo" aria-label="下一张照片">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5.5 6.5 6.5-6.5 6.5"/></svg>' +
          "</button>";
      }

      visual =
        '<div class="photo-track" id="photoTrack">' +
        slides +
        "</div>" +
        controls +
        (photos.length > 1
          ? '<span class="photo-count" id="photoCount">1 / ' + photos.length + "</span>"
          : "");
    } else {
      visual =
        '<div class="photo-empty">' +
        '<span class="photo-empty__icon" aria-hidden="true">' +
        PHOTO_PLACEHOLDER_SVG +
        "</span>" +
        '<p class="photo-empty__hint">照片，先留一个位置</p>' +
        "</div>";
    }

    var dots =
      photos.length > 1
        ? '<div class="photo-dots" aria-hidden="true">' +
          photos
            .map(function (_, dotIndex) {
              return (
                '<span class="photo-dot' +
                (dotIndex === 0 ? " is-active" : "") +
                '"></span>'
              );
            })
            .join("") +
          "</div>"
        : "";

    var body = paragraphs.length
      ? '<div class="memory__text">' +
        paragraphs
          .map(function (text) {
            return "<p>" + escapeHtml(text) + "</p>";
          })
          .join("") +
        "</div>"
      : '<div class="memory__empty">' +
        '<p class="memory__empty-title">这一页，先留白。</p>' +
        '<p class="memory__empty-text">等我们一起，把这一天写完整。</p>' +
        "</div>";

    return (
      '<article class="memory">' +
      '<div class="memory__visual">' +
      '<figure class="photo-frame' +
      (hasCustomAspect ? " has-custom-aspect" : "") +
      '" style="--card-tone-a:' +
      tone[0] +
      ";--card-tone-b:" +
      tone[1] +
      (hasCustomAspect ? ";--photo-aspect:" + photoAspect : "") +
      ';">' +
      '<div class="photo-viewport">' +
      visual +
      "</div>" +
      "</figure>" +
      dots +
      "</div>" +
      '<div class="memory__copy">' +
      '<p class="memory__meta"><span class="memory__date">' +
      escapeHtml(node.date || "") +
      '</span><span class="memory__date-cn">' +
      escapeHtml(dateCN) +
      "</span></p>" +
      '<h2 class="memory__title">' +
      escapeHtml(title) +
      "</h2>" +
      (hasCustomSummary
        ? '<p class="memory__lead">' + escapeHtml(summary) + "</p>"
        : "") +
      '<div class="memory__rule"></div>' +
      body +
      "</div>" +
      "</article>" +
      (index === LAST_INDEX ? lastCueMarkup() : "") +
      chapterNavMarkup(index)
    );
  }

  function renderDetail(index) {
    var node = NODES[index];
    if (!node) return;
    var title = nodeTitle(node);
    if (els.detailCount) {
      els.detailCount.textContent = pad(index + 1) + " / " + pad(NODES.length);
    }
    els.detail.setAttribute("aria-label", chineseDate(node.date) + " · " + title);
    els.detail.classList.toggle("detail--letter", node.kind === "letter");
    state.photoIndex = 0;
    state.photoCount = nodePhotos(node).length;
    els.detailInner.classList.toggle("detail__inner--letter", node.kind === "letter");
    els.detailInner.innerHTML =
      node.kind === "letter" ? letterMarkup(node, index) : memoryMarkup(node, index);
    installHapticOverlays(els.detailInner);
    bindPhotoSwipe();
  }

  function openDetail(index, trigger) {
    if (!Number.isInteger(index) || !NODES[index]) return;
    if (state.blessingOpen || state.finaleActive || state.entering) return;
    if (state.detailOpen) return;

    $$(".letter-close-layer", els.detail).forEach(function (layer) {
      layer.remove();
    });

    state.currentDetail = index;
    state.detailOpen = true;
    state.detailReturnFocus = trigger || document.activeElement;

    if (index === LAST_INDEX && !state.lastNodeSeen) {
      state.lastNodeSeen = true;
      updateEnding();
      // 不在这里一次性预载 39 张终章照片：打开最后一页时先保证正文顺畅，
      // 终章真正开始时再由 preloadFinalePhotos 分批加载。
    }

    renderDetail(index);
    els.detail.classList.add("is-open");
    els.detail.setAttribute("aria-hidden", "false");
    els.detailScroll.scrollTop = 0;
    syncBodyLock();
    syncInert();
    window.setTimeout(primeDetailPhotos, 80);

    window.setTimeout(function () {
      if (state.detailOpen && !state.blessingOpen) {
        els.detailBack.focus({ preventScroll: true });
      }
    }, 70);
  }

  function primeDetailPhotos() {
    if (!LITE_RENDER || !els.detailInner) return;
    $$(".photo-slide img", els.detailInner).forEach(function (image) {
      if (typeof image.decode === "function") {
        image.decode().catch(function () {
          /* 单张解码失败不影响其余照片。 */
        });
      }
    });
  }

  function switchChapter(index, focusAction) {
    if (!Number.isInteger(index) || !NODES[index]) return;
    if (state.blessingOpen || state.finaleActive || state.entering || state.letterClosing) return;

    if (!state.detailOpen) {
      openDetail(index);
      return;
    }
    if (index === state.currentDetail) return;

    $$(".letter-close-layer", els.detail).forEach(function (layer) {
      layer.remove();
    });

    state.currentDetail = index;

    if (index === LAST_INDEX && !state.lastNodeSeen) {
      state.lastNodeSeen = true;
      updateEnding();
    }

    renderDetail(index);
    els.detailScroll.scrollTop = 0;
    window.setTimeout(primeDetailPhotos, 80);

    window.setTimeout(function () {
      var focusTarget = focusAction
        ? $('#detailInner [data-action="' + focusAction + '"]')
        : null;
      if (focusTarget && !focusTarget.disabled) {
        focusTarget.focus({ preventScroll: true });
      } else if (els.detailBack) {
        els.detailBack.focus({ preventScroll: true });
      }
    }, 70);
  }

  function startLetterCloseAnimation(index) {
    var source = $("#letterSealed .letter-envelope", els.detailInner);
    if (!source) return false;

    var layer = document.createElement("div");
    layer.className = "letter-close-layer";
    layer.setAttribute("aria-hidden", "true");
    layer.setAttribute("inert", "");
    layer.innerHTML = source.outerHTML;

    $$("button", layer).forEach(function (button) {
      button.setAttribute("tabindex", "-1");
    });

    var sheetRect = els.detailScroll.getBoundingClientRect();
    layer.style.top = sheetRect.top + "px";
    layer.style.left = sheetRect.left + "px";
    layer.style.width = sheetRect.width + "px";
    layer.style.height = sheetRect.height + "px";

    els.detail.appendChild(layer);
    state.letterClosing = true;
    state.openedLetters.delete(index);
    resetDetailSwipe();

    window.setTimeout(function () {
      state.letterClosing = false;
      closeDetail({ skipLetterClose: true });
      window.setTimeout(function () {
        if (layer.parentNode) layer.parentNode.removeChild(layer);
      }, 520);
    }, REDUCE ? 0 : 1320);

    return true;
  }

  function closeDetail(options) {
    if (!state.detailOpen) return;
    options = options || {};
    var silent = !!options.silent;
    if (state.letterClosing && !options.skipLetterClose) return;

    if (!silent && !options.skipLetterClose) {
      var detailNode =
        state.currentDetail >= 0 && state.currentDetail < NODES.length
          ? NODES[state.currentDetail]
          : null;
      if (detailNode && detailNode.kind === "letter" && state.openedLetters.has(state.currentDetail)) {
        var letterStage = $("#letterStage", els.detailInner);
        var letterSheet = $("#letterSheet", els.detailInner);
        var letterOpen =
          letterStage &&
          letterStage.classList.contains("is-open") &&
          letterSheet &&
          !letterSheet.hidden;
        if (letterOpen) {
          if (REDUCE) {
            state.openedLetters.delete(state.currentDetail);
          } else if (startLetterCloseAnimation(state.currentDetail)) {
            return;
          }
        }
      }
    }

    var wasLast = state.currentDetail === LAST_INDEX;
    var returnFocus = state.detailReturnFocus;

    state.detailOpen = false;
    state.currentDetail = -1;
    state.photoIndex = 0;
    state.photoCount = 0;
    state.detailReturnFocus = null;

    els.detail.classList.remove("is-open");
    els.detail.setAttribute("aria-hidden", "true");
    syncBodyLock();
    syncInert();

    if (silent) return;

    if (returnFocus && typeof returnFocus.focus === "function") {
      window.setTimeout(function () {
        returnFocus.focus({ preventScroll: true });
      }, 30);
    }

    if (wasLast) {
      window.setTimeout(function () {
        scrollToTimelineEnd();
      }, 190);
    }
  }

  function resetDetailSwipe() {
    detailSwipe.wheel = 0;
    detailSwipe.touch = null;
    window.clearTimeout(detailSwipe.wheelTimer);
  }

  function openLetterInDetail() {
    if (!state.detailOpen || state.letterClosing) return;
    var index = state.currentDetail;
    var stage = $("#letterStage", els.detailInner);
    var sealed = $("#letterSealed", els.detailInner);
    var sheet = $("#letterSheet", els.detailInner);
    if (!stage || !sealed || !sheet) return;
    if (state.openedLetters.has(index)) return;
    if (stage.classList.contains("is-opening") || stage.classList.contains("is-open")) return;

    stage.classList.add("is-opening");

    window.setTimeout(
      function () {
        if (!stage.isConnected) return;
        if (!state.detailOpen || state.currentDetail !== index || state.letterClosing) return;
        sealed.hidden = true;
        sheet.hidden = false;
        stage.classList.remove("is-opening");
        stage.classList.add("is-open");
        state.openedLetters.add(index);
        sheet.classList.add("is-revealing");
        els.detailScroll.scrollTo({ top: 0, behavior: "auto" });
        sheet.focus({ preventScroll: true });
      },
      REDUCE ? 0 : 1120
    );
  }

  /* ---------- 照片轮播 ---------- */

  function setPhotoIndex(next) {
    if (!state.photoCount || next < 0 || next >= state.photoCount) return;

    state.photoIndex = next;

    var track = $("#photoTrack", els.detailInner);
    if (track) {
      track.style.transform = "translate3d(" + -next * 100 + "%, 0, 0)";
    }

    $$(".photo-dot", els.detailInner).forEach(function (dot, dotIndex) {
      dot.classList.toggle("is-active", dotIndex === next);
    });
    var count = $("#photoCount", els.detailInner);
    if (count) count.textContent = next + 1 + " / " + state.photoCount;
  }

  function changePhoto(delta) {
    if (!state.photoCount || state.photoCount < 2) return;
    var next = (state.photoIndex + delta + state.photoCount) % state.photoCount;
    setPhotoIndex(next);
  }

  function bindPhotoSwipe() {
    var viewport = $(".photo-viewport", els.detailInner);
    if (!viewport) return;

    var track = $("#photoTrack", els.detailInner);
    if (!track) return;

    var frame = viewport.closest(".photo-frame");
    var drag = null;

    function setFrameTilt(rx, ry) {
      if (!frame || REDUCE) return;
      frame.style.setProperty("--frame-tilt-x", rx.toFixed(2) + "deg");
      frame.style.setProperty("--frame-tilt-y", ry.toFixed(2) + "deg");
    }

    function resetFrameTilt() {
      if (!frame) return;
      frame.style.removeProperty("--frame-tilt-x");
      frame.style.removeProperty("--frame-tilt-y");
    }

    if (frame) {
      frame.addEventListener(
        "pointermove",
        function (event) {
          if (event.pointerType === "touch" || REDUCE) return;
          if (drag && drag.capturing) return;

          var rect = frame.getBoundingClientRect();
          if (!rect.width || !rect.height) return;

          var rx = clamp(((event.clientY - rect.top) / rect.height - 0.5) * -3.2, -3.2, 3.2);
          var ry = clamp(((event.clientX - rect.left) / rect.width - 0.5) * 4.2, -4.2, 4.2);
          setFrameTilt(rx, ry);
        },
        { passive: true }
      );

      frame.addEventListener(
        "pointerleave",
        function () {
          if (!drag) resetFrameTilt();
        },
        { passive: true }
      );
    }

    viewport.addEventListener(
      "pointerdown",
      function (event) {
        if (drag) return;
        if (event.pointerType === "mouse" && event.button !== 0) return;
        if (event.target && event.target.closest && event.target.closest("button, a")) return;
        if (state.photoCount < 2) return;

        drag = {
          id: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          lastX: event.clientX,
          lastT: performance.now(),
          velocity: 0,
          baseIndex: state.photoIndex,
          capturing: false,
          offset: 0,
          width: Math.max(1, viewport.clientWidth),
          height: Math.max(1, viewport.clientHeight)
        };
      },
      { passive: true }
    );

    viewport.addEventListener(
      "pointermove",
      function (event) {
        if (!drag || event.pointerId !== drag.id) return;
        if (event.pointerType === "mouse" && event.buttons === 0) {
          finishPhotoDrag(event, true);
          return;
        }

        var dx = event.clientX - drag.startX;
        var dy = event.clientY - drag.startY;

        if (!drag.capturing) {
          if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
          if (Math.abs(dy) > Math.abs(dx) * 1.2) {
            drag = null;
            return;
          }

          drag.capturing = true;
          viewport.classList.add("is-dragging");
          if (frame) frame.classList.add("is-dragging");
          if (viewport.setPointerCapture) {
            try {
              viewport.setPointerCapture(event.pointerId);
            } catch (error) {
              /* 指针捕获失败时继续使用普通 pointer 事件。 */
            }
          }
        }

        var now = performance.now();
        var dt = Math.max(1, now - drag.lastT);
        drag.velocity = drag.velocity * 0.65 + ((event.clientX - drag.lastX) / dt) * 0.35;
        drag.lastX = event.clientX;
        drag.lastT = now;

        var offset = dx;
        if (
          (drag.baseIndex <= 0 && dx > 0) ||
          (drag.baseIndex >= state.photoCount - 1 && dx < 0)
        ) {
          offset = dx * 0.26;
        }
        drag.offset = offset;

        var shift = offset >= 0 ? "+ " + offset.toFixed(2) + "px" : "- " + Math.abs(offset).toFixed(2) + "px";
        track.style.transform =
          "translate3d(calc(" + (-drag.baseIndex * 100) + "% " + shift + "), 0, 0)";

        var ry = clamp((offset / drag.width) * 5.2, -4.2, 4.2);
        var rx = clamp((dy / drag.height) * -3.2, -3.2, 3.2);
        setFrameTilt(rx, ry);
      },
      { passive: true }
    );

    function finishPhotoDrag(event, cancelled) {
      if (!drag || event.pointerId !== drag.id) return;

      var current = drag;
      drag = null;

      if (!current.capturing) return;

      viewport.classList.remove("is-dragging");
      if (frame) frame.classList.remove("is-dragging");
      if (viewport.releasePointerCapture) {
        try {
          viewport.releasePointerCapture(current.id);
        } catch (error) {
          /* 指针已经被浏览器释放时不再处理。 */
        }
      }

      var next = current.baseIndex;
      if (!cancelled) {
        var projectedOffset = current.offset + current.velocity * 220;
        if (Math.abs(current.offset) > current.width * 0.28) {
          projectedOffset += (current.offset > 0 ? 1 : -1) * current.width * 0.22;
        }
        var projected = current.baseIndex - projectedOffset / current.width;
        next = clamp(Math.round(projected), 0, state.photoCount - 1);
      }

      resetFrameTilt();
      if (next !== current.baseIndex) haptic("selection");

      window.requestAnimationFrame(function () {
        if (next === current.baseIndex) {
          track.style.transform = "translate3d(" + -current.baseIndex * 100 + "%, 0, 0)";
        } else {
          setPhotoIndex(next);
        }
      });
    }

    viewport.addEventListener(
      "pointerup",
      function (event) {
        finishPhotoDrag(event, false);
      },
      { passive: true }
    );

    viewport.addEventListener(
      "pointercancel",
      function (event) {
        finishPhotoDrag(event, true);
      },
      { passive: true }
    );

    viewport.addEventListener(
      "lostpointercapture",
      function (event) {
        if (event.target === viewport && drag && drag.capturing) {
          finishPhotoDrag(event, true);
        }
      },
      { passive: true }
    );

    viewport.addEventListener(
      "pointerleave",
      function () {
        if (drag && !drag.capturing) drag = null;
      },
      { passive: true }
    );
  }

  /* ============================================================
     终章 · 几何与动画
     ============================================================ */

  function pointsToPath(points) {
    if (!points.length) return "";
    var d = "";
    for (var i = 0; i < points.length; i += 1) {
      d += (i === 0 ? "M" : "L") + points[i].x.toFixed(2) + " " + points[i].y.toFixed(2) + " ";
    }
    return d + "Z";
  }

  function pointsToString(points) {
    var output = "";
    for (var i = 0; i < points.length; i += 1) {
      output += points[i].x.toFixed(2) + "," + points[i].y.toFixed(2) + " ";
    }
    return output;
  }

  /* ============================================================
     终章 · 记忆胶片与爱心坍缩
     ============================================================ */

  function buildFinaleScenes() {
    var scenes = [];

    NODES.forEach(function (node, index) {
      var photos = nodePhotos(node);
      var date = String(node.date || "");
      var title = nodeTitle(node);
      var tone = toneFor(index);
      var parts = dateParts(node.date);
      var isLetter = node.kind === "letter";
      var seal = sealTextFor(node);

      if (photos.length) {
        photos.forEach(function (photo, photoIndex) {
          scenes.push({
            type: "photo",
            // 手机/触屏使用 1000px 的终章专用副本；电脑继续用完整照片。
            photo: LITE_RENDER ? variantPhoto(photo, "reel") : photo,
            // 拼心的小瓦片只需要 480px 缩略图，能显著降低手机解码内存。
            mosaicPhoto: variantPhoto(photo, "thumbs"),
            date: date,
            title: title,
            tone: tone,
            dayText: parts.dayText,
            isLetter: isLetter,
            seal: seal,
            showTitle: photoIndex === 0
          });
        });
      } else {
        scenes.push({
          type: "plate",
          photo: "",
          date: date,
          title: title,
          tone: tone,
          dayText: parts.dayText,
          isLetter: isLetter,
          seal: seal,
          showTitle: true
        });
      }
    });

    FINALE_PHOTOS.forEach(function (photo, extraIndex) {
      scenes.push({
        type: "photo",
        photo: LITE_RENDER ? variantPhoto(photo, "reel") : photo,
        mosaicPhoto: variantPhoto(photo, "thumbs"),
        date: "",
        title: "",
        tone: toneFor(NODES.length + extraIndex),
        dayText: "",
        isLetter: false,
        seal: "",
        showTitle: false
      });
    });

    return scenes;
  }

  function primeFinalePhotos() {
    if (state.finalePreloadStarted || REDUCE) return;
    state.finalePreloadStarted = true;

    buildFinaleScenes().forEach(function (scene) {
      if (!scene.photo) return;
      var image = new Image();
      image.fetchPriority = "low";
      image.src = scene.photo;
    });
  }

  function finaleSceneMarkup(scene) {
    var toneStyle =
      "--scene-tone-a:" +
      scene.tone[0] +
      ";--scene-tone-b:" +
      scene.tone[1] +
      ";";

    var hasCopy =
      !!String(scene.date || "").trim() ||
      !!(scene.showTitle && String(scene.title || "").trim());
    var copy = hasCopy
      ? '<div class="finale-scene__copy">' +
        '<span class="finale-scene__date">' +
        escapeHtml(scene.date) +
        "</span>" +
        (scene.showTitle
          ? '<span class="finale-scene__title">' +
            escapeHtml(scene.title) +
            "</span>"
          : "") +
        "</div>"
      : "";

    if (scene.type === "photo") {
      return (
        '<article class="finale-scene finale-scene--photo' +
        (scene.isLetter ? " finale-scene--letter" : "") +
        '" style="' +
        toneStyle +
        '">' +
        // 不再为每个场景放一张全屏模糊背景图：39 个场景就是 39 份
        // 额外的大图层，手机上最容易闪屏、掉块。这里只保留主照片。
        '<div class="finale-scene__backdrop"></div>' +
        '<img class="finale-scene__img" src="' +
        escapeHtml(scene.photo) +
        '" alt="" loading="eager" decoding="async" draggable="false">' +
        '<span class="finale-scene__missing-day" aria-hidden="true">' +
        escapeHtml(scene.dayText) +
        "</span>" +
        '<div class="finale-scene__shade"></div>' +
        copy +
        "</article>"
      );
    }

    var plate = scene.isLetter
      ? '<div class="finale-scene__plate finale-scene__plate--letter">' +
        '<span class="finale-scene__seal" aria-hidden="true">' +
        escapeHtml(scene.seal) +
        "</span><i></i><i></i><i></i>" +
        "</div>"
      : '<div class="finale-scene__plate">' +
        '<span class="finale-scene__day" aria-hidden="true">' +
        escapeHtml(scene.dayText) +
        "</span>" +
        "</div>";

    return (
      '<article class="finale-scene finale-scene--plate' +
      (scene.isLetter ? " finale-scene--letter" : "") +
      '" style="' +
      toneStyle +
      '">' +
      '<div class="finale-scene__backdrop"></div>' +
      plate +
      '<div class="finale-scene__shade"></div>' +
      copy +
      "</article>"
    );
  }

  function preloadFinalePhotos(scenes, done) {
    // 等照片真正下载完成后再开始胶片，避免手机上“前一张没出来、
    // 后面已经切走”。这里的图片元素就是终章里实际要展示的那一批。
    var images = els.finaleSlides
      ? $$(".finale-scene__img", els.finaleSlides)
      : [];

    if (!images.length) {
      done();
      return;
    }

    var remaining = images.length;
    var finished = false;

    function finish() {
      if (finished) return;
      finished = true;
      done();
    }

    function oneDone() {
      remaining -= 1;
      if (remaining <= 0) finish();
    }

    images.forEach(function (image) {
      var counted = false;
      function settle() {
        if (counted) return;
        counted = true;
        oneDone();
      }

      if (image.complete && image.naturalWidth) {
        settle();
      } else {
        // 等下载完成即可；是否解码交给浏览器按当前可见场景处理，
        // 避免手机一次把 39 张大图全解码进内存。
        image.addEventListener("load", settle, { once: true });
        image.addEventListener("error", settle, { once: true });
      }
    });

    // 网络实在太慢时不要把整段终章永远挂在等待上。
    window.setTimeout(finish, 20000);
  }

  function scheduleFinaleStep(fn, delay) {
    var timer = window.setTimeout(fn, delay);
    finaleReelState.timers.push(timer);
    return timer;
  }

  function finaleShowScene(index) {
    if (!els.finaleSlides) return;
    var slides = els.finaleSlides.children;
    var slide = slides[index];
    if (!slide) return;

    slide.style.setProperty("--scene-duration", finaleReelState.sceneDuration + "ms");
    slide.classList.add("is-active");

    if (index > 0) {
      var previous = slides[index - 1];
      previous.classList.add("is-leaving");
      scheduleFinaleStep(function () {
        if (!previous) return;
        previous.classList.remove("is-active");
        previous.classList.remove("is-leaving");
      }, 500);
    }
  }

  function finaleStartReel() {
    if (!els.finaleReel || !els.finaleSlides || !els.finaleMosaic) {
      finishFinaleReveal();
      return;
    }

    if (REDUCE) {
      finishFinaleReveal();
      return;
    }

    var startedAt = performance.now();
    var scenes = buildFinaleScenes();
    finaleReelState.scenes = scenes;
    finaleReelState.timers = [];
    finaleReelState.phase = "loading";

    els.finaleSlides.innerHTML = scenes.map(finaleSceneMarkup).join("");
    els.finaleMosaic.innerHTML = "";
    els.finaleMosaic.classList.remove("is-assembled", "is-imploding");
    els.finaleMosaic.style.left = "";
    els.finaleMosaic.style.top = "";
    els.finale.classList.add("is-reeling");

    function begin() {
      var wait = Math.max(0, 760 - (performance.now() - startedAt));
      scheduleFinaleStep(finalePlayReel, wait);
    }

    preloadFinalePhotos(scenes, begin);
  }

  function finalePlayReel() {
    var scenes = finaleReelState.scenes;
    if (!state.finaleActive) return;
    if (!scenes.length) {
      finaleStartCollapse();
      return;
    }

    state.finalePhase = "reel";
    finaleReelState.phase = "reel";
    // 照片全部预加载完成后再按约 24 秒总时长播放，比上一版快，但保证不抢加载。
    finaleReelState.sceneDuration = clamp(24000 / scenes.length, 520, 900);

    finaleShowScene(0);
    for (var i = 1; i < scenes.length; i += 1) {
      (function (index) {
        scheduleFinaleStep(function () {
          finaleShowScene(index);
        }, index * finaleReelState.sceneDuration);
      })(i);
    }

    scheduleFinaleStep(function () {
      if (!els.finaleSlides) return;
      $$(".finale-scene", els.finaleSlides).forEach(function (slide) {
        slide.classList.remove("is-active", "is-leaving");
      });
      finaleStartCollapse();
    }, scenes.length * finaleReelState.sceneDuration + 220);
  }

  function pointInPolygon(x, y, points) {
    var inside = false;
    for (var i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
      var xi = points[i].x;
      var yi = points[i].y;
      var xj = points[j].x;
      var yj = points[j].y;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  }

  function finaleMosaicPositions(count, geometry) {
    var points = geometry.points;
    var cx = geometry.cx;
    var cy = geometry.cy;
    var minX = Infinity;
    var maxX = -Infinity;
    var minY = Infinity;
    var maxY = -Infinity;

    points.forEach(function (point) {
      if (point.x < minX) minX = point.x;
      if (point.x > maxX) maxX = point.x;
      if (point.y < minY) minY = point.y;
      if (point.y > maxY) maxY = point.y;
    });

    var width = maxX - minX;
    var height = maxY - minY;
    var inner = points.map(function (point) {
      return {
        x: cx + (point.x - cx) * 0.9,
        y: cy + (point.y - cy) * 0.9
      };
    });

    var step = Math.sqrt((width * height * 0.58) / Math.max(1, count)) * 1.02;
    var candidates = [];

    for (var attempt = 0; attempt < 28; attempt += 1) {
      candidates = [];
      var startX = cx - Math.floor((width * 0.5) / step) * step;
      var startY = cy - Math.floor((height * 0.5) / step) * step;

      for (var y = startY; y <= cy + height * 0.5; y += step) {
        for (var x = startX; x <= cx + width * 0.5; x += step) {
          if (pointInPolygon(x, y, inner)) {
            candidates.push({
              x: x - cx,
              y: y - cy,
              dist: Math.hypot(x - cx, y - cy)
            });
          }
        }
      }

      if (candidates.length >= count) {
        if (candidates.length > count * 1.8) {
          step *= 1.09;
          continue;
        }
        break;
      }
      step *= 0.86;
    }

    if (!candidates.length) {
      candidates.push({ x: 0, y: 0, dist: 0 });
    }

    var selected = [];
    if (candidates.length <= count) {
      selected = candidates.slice();
    } else {
      function addSeed(index) {
        if (index < 0 || index >= candidates.length) return;
        if (selected.indexOf(candidates[index]) === -1) selected.push(candidates[index]);
      }

      function extreme(predicate) {
        var best = -1;
        for (var candidateIndex = 0; candidateIndex < candidates.length; candidateIndex += 1) {
          if (predicate(candidates[candidateIndex], best === -1 ? null : candidates[best])) {
            best = candidateIndex;
          }
        }
        return best;
      }

      function closerThan(candidate, current, key) {
        return current === null || candidate[key] < current[key];
      }

      function fartherThan(candidate, current, key) {
        return current === null || candidate[key] > current[key];
      }

      if (count >= 5) {
        addSeed(extreme(function (candidate, current) {
          return fartherThan(candidate, current, "y");
        }));
        addSeed(extreme(function (candidate, current) {
          return closerThan(candidate, current, "x");
        }));
        addSeed(extreme(function (candidate, current) {
          return fartherThan(candidate, current, "x");
        }));
        addSeed(extreme(function (candidate, current) {
          return candidate.x <= 0 && closerThan(candidate, current, "y");
        }));
        addSeed(extreme(function (candidate, current) {
          return candidate.x >= 0 && closerThan(candidate, current, "y");
        }));
      }

      if (count >= 6) {
        addSeed(extreme(function (candidate, current) {
          return closerThan(candidate, current, "dist");
        }));
      }

      if (!selected.length) {
        addSeed(extreme(function (candidate, current) {
          return closerThan(candidate, current, "dist");
        }));
      }

      while (selected.length < count) {
        var bestIndex = -1;
        var bestDistance = -1;
        for (var ci = 0; ci < candidates.length; ci += 1) {
          if (selected.indexOf(candidates[ci]) !== -1) continue;
          var minimum = Infinity;
          for (var si = 0; si < selected.length; si += 1) {
            var dx = candidates[ci].x - selected[si].x;
            var dy = candidates[ci].y - selected[si].y;
            var distance = dx * dx + dy * dy;
            if (distance < minimum) minimum = distance;
          }
          if (minimum > bestDistance) {
            bestDistance = minimum;
            bestIndex = ci;
          }
        }
        if (bestIndex === -1) break;
        selected.push(candidates[bestIndex]);
      }
    }

    var minimumDistance = Infinity;
    var maximumDistance = 0;
    for (var a = 0; a < selected.length; a += 1) {
      maximumDistance = Math.max(maximumDistance, Math.hypot(selected[a].x, selected[a].y));
      for (var b = a + 1; b < selected.length; b += 1) {
        minimumDistance = Math.min(
          minimumDistance,
          Math.hypot(selected[a].x - selected[b].x, selected[a].y - selected[b].y)
        );
      }
    }

    var tileSize = clamp(
      isFinite(minimumDistance) ? minimumDistance * 0.82 : 90,
      22,
      Math.min(120, Math.max(44, width * 0.32))
    );

    var items = selected.map(function (position, index) {
      var normalized = maximumDistance
        ? Math.min(1, Math.hypot(position.x, position.y) / maximumDistance)
        : 0;
      return {
        x: position.x,
        y: position.y,
        rotation: (((index * 37) % 11) - 5) * 0.85,
        appearDelay: Math.round((1 - normalized) * 220 + ((index * 17) % 6) * 18),
        collapseDelay: Math.round((1 - normalized) * 200 + ((index * 13) % 5) * 16)
      };
    });

    return { size: tileSize, items: items };
  }

  function buildFinaleMosaic() {
    if (!els.finaleMosaic) return;

    var scenes = finaleReelState.scenes;
    finaleReelState.mosaicTiles = [];
    if (!scenes || !scenes.length) return;

    var geometry = state.finaleGeometry;
    if (!geometry) {
      computeFinaleGeometry();
      geometry = state.finaleGeometry;
    }
    if (!geometry) return;

    var chosen = scenes;
    var limit = 60;
    if (scenes.length > limit) {
      chosen = [];
      for (var i = 0; i < limit; i += 1) {
        chosen.push(scenes[Math.floor((i * (scenes.length - 1)) / (limit - 1))]);
      }
    }

    var layout = finaleMosaicPositions(chosen.length, geometry);
    els.finaleMosaic.innerHTML = "";
    els.finaleMosaic.style.left = geometry.cx + "px";
    els.finaleMosaic.style.top = geometry.cy + "px";

    chosen.forEach(function (scene, index) {
      var position = layout.items[index] || { x: 0, y: 0, rotation: 0, appearDelay: 0, collapseDelay: 0 };
      var tile = document.createElement("div");
      tile.className =
        "finale-mosaic-tile" +
        (!scene.photo && scene.isLetter ? " finale-mosaic-tile--letter" : "");
      tile.style.setProperty("--x", position.x.toFixed(2) + "px");
      tile.style.setProperty("--y", position.y.toFixed(2) + "px");
      tile.style.setProperty("--r", position.rotation.toFixed(2) + "deg");
      tile.style.setProperty("--size", layout.size.toFixed(2) + "px");
      tile.style.setProperty("--appear-delay", position.appearDelay + "ms");
      tile.style.setProperty("--collapse-delay", position.collapseDelay + "ms");
      tile.style.setProperty("--tile-a", scene.tone[0]);
      tile.style.setProperty("--tile-b", scene.tone[1]);
      finaleReelState.mosaicTiles.push({
        x: position.x,
        y: position.y,
        size: layout.size
      });

      if (scene.photo) {
        if (scene.dayText) {
          var tileDay = document.createElement("span");
          tileDay.className = "finale-mosaic-tile__day";
          tileDay.textContent = scene.dayText;
          tile.appendChild(tileDay);
        }

        var image = document.createElement("img");
        image.src = scene.mosaicPhoto || scene.photo;
        image.alt = "";
        image.loading = "eager";
        image.decoding = "async";
        image.draggable = false;
        tile.appendChild(image);
      } else if (scene.isLetter) {
        var seal = document.createElement("span");
        seal.className = "finale-mosaic-tile__seal";
        seal.textContent = scene.seal || "";
        tile.appendChild(seal);
      } else {
        var day = document.createElement("span");
        day.className = "finale-mosaic-tile__day";
        day.textContent = scene.dayText || "";
        tile.appendChild(day);
      }

      els.finaleMosaic.appendChild(tile);
    });

    finaleReelState.mosaicCount = chosen.length;
  }

  function finaleStartCollapse() {
    if (!state.finaleActive || state.finaleFormed) return;

    musicCueFinale("collapse");
    state.finalePhase = "collapse";
    finaleReelState.phase = "collapse";
    els.finale.classList.remove("is-reeling", "is-2027", "is-heart-morphing");
    els.finale.classList.add("is-collapsing");

    if (els.finaleSlides) {
      $$(".finale-scene", els.finaleSlides).forEach(function (slide) {
        slide.classList.remove("is-active", "is-leaving");
      });
    }

    buildFinaleMosaic();
    setupHeartParticles();

    var particleReady = heartParticles.ready;
    var particleDelay = 350;
    var textFormDuration = 1500;
    var textHoldDuration = 3000;
    var heartMorphDuration = 1800;
    var textAt = particleDelay + textFormDuration;
    var morphAt = textAt + textHoldDuration;
    var finishAt = morphAt + heartMorphDuration;
    var startNow = performance.now();

    scheduleFinaleStep(function () {
      if (els.finaleMosaic) els.finaleMosaic.classList.add("is-assembled");
    }, 180);

    scheduleFinaleStep(function () {
      if (els.finaleMosaic) els.finaleMosaic.classList.add("is-imploding");
    }, 2300);

    if (!particleReady) {
      heartParticles.startAt = 0;
      heartParticles.morphAt = 0;
      heartParticles.formed = false;
      heartParticles.formedAt = 0;
      scheduleFinaleStep(finishFinaleReveal, 2850);
      return;
    }

    els.finale.classList.add("is-2027");
    heartParticles.startAt = startNow + particleDelay;
    heartParticles.textDuration = textFormDuration;
    heartParticles.morphAt = heartParticles.startAt + textFormDuration + textHoldDuration;
    heartParticles.morphDuration = heartMorphDuration;
    heartParticles.formed = false;
    heartParticles.formedAt = 0;

    scheduleFinaleStep(function () {
      state.finalePhase = "2027";
      launch2027GoldWave(0);
      haptic("success");
    }, textAt);

    scheduleFinaleStep(launch2027Beams, textAt - 780);

    scheduleFinaleStep(function () {
      launch2027GoldWave(1);
    }, textAt + 650);

    scheduleFinaleStep(function () {
      launch2027GoldWave(2);
    }, textAt + 1350);

    scheduleFinaleStep(function () {
      launch2027GoldWave(3);
    }, textAt + 2100);

    scheduleFinaleStep(function () {
      state.finalePhase = "morph";
      els.finale.classList.remove("is-2027");
      els.finale.classList.add("is-heart-morphing");
    }, morphAt);

    scheduleFinaleStep(finishFinaleReveal, finishAt);
  }

  function finishFinaleReveal() {
    if (!state.finaleActive || state.finaleFormed) return;

    musicCueFinale("heart");
    haptic("heartbeat");
    state.finalePhase = "formed";
    state.finaleFormed = true;
    heartParticles.formed = true;
    heartParticles.formedAt = performance.now();
    finaleReelState.phase = "formed";
    els.finale.classList.remove(
      "is-reeling",
      "is-collapsing",
      "is-2027",
      "is-heart-morphing"
    );
    els.finale.classList.add("is-formed");
    setThemeColor("#07060d");
    startFireworksShow();
  }

  function computeFinaleGeometry() {
    var W = window.innerWidth;
    var H = window.innerHeight;
    if (els.finale && els.finale.clientWidth) W = els.finale.clientWidth;
    if (els.finale && els.finale.clientHeight) H = els.finale.clientHeight;
    if (!W || !H) return;

    var compact = H <= 560 || (H <= 630 && W > H);
    var heartWidth;
    var centerY;

    if (compact) {
      heartWidth = Math.min(W * 0.7, H * 0.66, 600);
      centerY = H * 0.42;
    } else {
      heartWidth = Math.min(W * 0.84, H * 0.56, 600);
      centerY = H * 0.44;
    }

    var centerX = W / 2;
    var scale = heartWidth / 32;
    var total = 222;
    var raw = [];
    var minY = Infinity;
    var maxY = -Infinity;

    for (var i = 0; i < total; i += 1) {
      var t = (i / (total - 1)) * Math.PI * 2;
      var sinT = Math.sin(t);
      var x = 16 * Math.pow(sinT, 3);
      var s =
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t);
      var y = -s;
      raw.push({ x: x * scale, y: y * scale });
      if (y * scale < minY) minY = y * scale;
      if (y * scale > maxY) maxY = y * scale;
    }

    var offsetY = centerY - (minY + maxY) / 2;
    var points = raw.map(function (point) {
      return {
        x: centerX + point.x,
        y: offsetY + point.y
      };
    });

    var height = maxY - minY;
    var timeSize = clamp(heartWidth * 0.118, 20, 58);
    var centerWidth = clamp(heartWidth * 0.7, 126, 310);

    state.finaleGeometry = {
      W: W,
      H: H,
      cx: centerX,
      cy: centerY,
      width: heartWidth,
      height: height,
      points: points,
      total: total
    };

    if (els.finale) {
      els.finale.style.setProperty("--heart-cx", centerX + "px");
      els.finale.style.setProperty("--heart-cy", centerY + "px");
      els.finale.style.setProperty("--heart-time-size", timeSize.toFixed(2) + "px");
      els.finale.style.setProperty("--heart-center-width", centerWidth.toFixed(2) + "px");
    }

    if (els.heartSvg) {
      els.heartSvg.setAttribute("viewBox", "0 0 " + W + " " + H);
    }

    var d = pointsToPath(points);
    var rimPoints = points.map(function (point) {
      return {
        x: centerX + (point.x - centerX) * 0.945,
        y: centerY + (point.y - centerY) * 0.945
      };
    });
    var rimD = pointsToPath(rimPoints);
    var highlightPoints = [];
    for (var highlightIndex = 166; highlightIndex <= 214; highlightIndex += 2) {
      var highlightPoint = points[highlightIndex];
      if (!highlightPoint) continue;
      highlightPoints.push({
        x: centerX + (highlightPoint.x - centerX) * 0.956,
        y: centerY + (highlightPoint.y - centerY) * 0.956
      });
    }
    var highlightD = "";
    for (var highlightStep = 0; highlightStep < highlightPoints.length; highlightStep += 1) {
      highlightD +=
        (highlightStep === 0 ? "M" : "L") +
        highlightPoints[highlightStep].x.toFixed(2) +
        " " +
        highlightPoints[highlightStep].y.toFixed(2) +
        " ";
    }

    if (els.heartFill) els.heartFill.setAttribute("d", d);
    if (els.heartAura) els.heartAura.setAttribute("d", d);
    if (els.heartSheen) els.heartSheen.setAttribute("d", d);
    if (els.heartHighlight) els.heartHighlight.setAttribute("d", highlightD);
    if (els.heartRim) els.heartRim.setAttribute("d", rimD);
    if (els.heartLine) els.heartLine.setAttribute("d", d);
  }

  function buildInitialLinePoints(geometry) {
    var points = [];

    if (state.finaleStartHorizontal) {
      var amplitude = clamp(geometry.H * 0.055, 12, 34);
      var cycles = 2.15;
      var phase = Math.PI * 0.72;

      for (var h = 0; h < geometry.total; h += 1) {
        var hp = h / (geometry.total - 1);
        points.push({
          x: lerp(-geometry.W * 0.04, geometry.W * 1.04, hp),
          y:
            geometry.cy +
            Math.sin(phase + hp * Math.PI * 2 * cycles) * amplitude
        });
      }
      return points;
    }

    var startY = -geometry.H * 0.06;
    var endY = geometry.H * 1.06;
    for (var i = 0; i < geometry.total; i += 1) {
      var t = i / (geometry.total - 1);
      points.push({
        x: geometry.cx,
        y: lerp(startY, endY, t)
      });
    }
    return points;
  }

  function setInitialMorphLine() {
    var geometry = state.finaleGeometry;
    if (!geometry || !els.morphLine) return;
    els.morphLine.setAttribute("points", pointsToString(buildInitialLinePoints(geometry)));
  }

  function runMorph() {
    var geometry = state.finaleGeometry;
    if (!geometry || state.morphAnimating) return;

    var linePoints = buildInitialLinePoints(geometry);
    var heartPoints = geometry.points;
    var total = geometry.total;
    var duration = REDUCE ? 650 : 1600;
    var startTime = performance.now();

    state.morphAnimating = true;
    els.finale.classList.add("is-morphing");

    function frame(now) {
      if (!state.finaleActive) {
        state.morphAnimating = false;
        return;
      }
      var progress = clamp((now - startTime) / duration, 0, 1);
      var eased = easeInOutCubic(progress);
      var points = new Array(total);

      for (var i = 0; i < total; i += 1) {
        points[i] = {
          x: lerp(linePoints[i].x, heartPoints[i].x, eased),
          y: lerp(linePoints[i].y, heartPoints[i].y, eased)
        };
      }

      els.morphLine.setAttribute("points", pointsToString(points));

      if (progress < 1) {
        state.morphFrame = window.requestAnimationFrame(frame);
      } else {
        finishMorph();
      }
    }

    state.morphFrame = window.requestAnimationFrame(frame);
  }

  function finishMorph() {
    state.morphAnimating = false;
    els.finale.classList.add("is-formed");
    els.finale.classList.remove("is-morphing");
    state.finaleFormed = true;

    if (state.finaleGeometryDirty) {
      state.finaleGeometryDirty = false;
      computeFinaleGeometry();
    }

    setThemeColor("#07060d");
    startFireworksShow();
  }

  function enterFinaleFromGesture() {
    haptic("medium");
    enterFinale();
  }

  function enterFinale() {
    if (state.finaleActive) return;
    if (!state.lastNodeSeen) return;
    if (state.blessingOpen || state.entering) return;

    pageSwipe.wheel = 0;
    pageSwipe.touch = null;
    resetDetailSwipe();

    if (state.detailOpen) {
      closeDetail({ silent: true });
    }

    state.finaleActive = true;
    state.finaleFormed = false;
    state.finalePhase = "loading";
    musicCueFinale("finale");
    state.morphAnimating = false;
    state.finaleGeometryDirty = false;
    state.fireworksStarted = false;
    heartParticles.startAt = 0;
    heartParticles.morphAt = 0;
    heartParticles.formed = false;
    heartParticles.formedAt = 0;
    heartParticles.userYaw = 0;
    heartParticles.userPitch = 0;
    heartParticles.userYawTarget = 0;
    heartParticles.userPitchTarget = 0;
    state.finaleStartHorizontal = state.layoutHorizontal;

    els.body.classList.add("is-finalizing");
    document.documentElement.classList.add("is-night");
    els.finale.setAttribute("aria-hidden", "false");
    els.finale.classList.add("is-active");
    els.finale.classList.remove(
      "is-formed",
      "is-morphing",
      "is-reeling",
      "is-collapsing",
      "is-2027",
      "is-heart-morphing"
    );

    syncBodyLock();
    syncInert();
    setThemeColor("#5a233f");

    setupFireworksCanvas();
    computeFinaleGeometry();
    startFireworksLoop();
    finaleStartReel();

    window.setTimeout(function () {
      if (!state.finaleActive) return;
      els.finale.focus({ preventScroll: true });
    }, 50);
  }

  /* ============================================================
     烟花与星空
     ============================================================ */

  function createRandom(seed) {
    var value = seed >>> 0;
    return function () {
      value += 0x6d2b79f5;
      var t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildStars() {
    var count = clamp(
      Math.round((fireworks.W * fireworks.H) / (LITE_RENDER ? 16000 : 11500)),
      62,
      LITE_RENDER ? 110 : 160
    );
    var random = createRandom(20270101 + Math.round(fireworks.W) + Math.round(fireworks.H));
    var stars = [];

    for (var i = 0; i < count; i += 1) {
      var bright = random() > 0.9;
      stars.push({
        x: random() * fireworks.W,
        y: random() * fireworks.H * 0.86,
        r: bright ? 1.25 + random() * 0.9 : 0.35 + random() * 0.95,
        alpha: bright ? 0.65 + random() * 0.3 : 0.18 + random() * 0.5,
        phase: random() * Math.PI * 2,
        speed: 0.45 + random() * 1.25
      });
    }
    fireworks.stars = stars;
  }

  function setupFireworksCanvas() {
    var canvas = els.fireworks;
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var W = window.innerWidth;
    var H = window.innerHeight;
    if (els.finale && els.finale.clientWidth) W = els.finale.clientWidth;
    if (els.finale && els.finale.clientHeight) H = els.finale.clientHeight;

    var dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth <= 760 ? 1.5 : 2);
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fireworks.ctx = ctx;
    fireworks.W = W;
    fireworks.H = H;
    fireworks.dpr = dpr;
    buildStars();
  }

  function drawStars(timestamp) {
    if (!fireworks.ctx) return;
    var ctx = fireworks.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "source-over";

    for (var i = 0; i < fireworks.stars.length; i += 1) {
      var star = fireworks.stars[i];
      var alpha =
        star.alpha * (0.58 + 0.42 * Math.sin(timestamp * 0.001 * star.speed + star.phase));
      if (alpha <= 0.02) continue;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = i % 7 === 0 ? "#ffe0b2" : "#fff3df";
      if (star.r < 0.85) {
        var size = Math.max(1, star.r * 2);
        ctx.fillRect(star.x, star.y, size, size);
      } else {
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function pickPattern() {
    var random = Math.random();
    if (random < 0.38) return PATTERNS[0];
    if (random < 0.68) return PATTERNS[1];
    if (random < 0.86) return PATTERNS[2];
    if (random < 0.94) return PATTERNS[3];
    return PATTERNS[4];
  }

  function launchFirework(targetX, targetY, options) {
    if (!state.finaleActive || !fireworks.W) return;
    options = options || {};

    var W = fireworks.W;
    var H = fireworks.H;
    var pattern =
      options.pattern || (state.finalePhase === "2027" ? GOLD_PATTERN : pickPattern());
    var fromX;
    var toX;
    var toY;
    var duration;

    if (typeof targetX === "number" && typeof targetY === "number") {
      fromX = targetX + (Math.random() - 0.5) * Math.min(28, W * 0.04);
      toX = targetX;
      toY = targetY;
      duration = options.duration || 0.48 + Math.random() * 0.12;
    } else {
      // 尽量让烟花落在爱心上方和两侧的空处，而不是全被爱心挡住。
      if (Math.random() < 0.4) {
        var side = Math.random() < 0.5 ? -1 : 1;
        toX = W * 0.5 + side * W * (0.37 + Math.random() * 0.09);
        toY = H * (0.2 + Math.random() * 0.24);
      } else {
        toX = W * (0.18 + Math.random() * 0.64);
        toY = H * (0.09 + Math.random() * 0.17);
      }
      fromX = toX + (Math.random() - 0.5) * W * 0.12;
      duration = 0.62 + Math.random() * 0.22;
    }

    fireworks.rockets.push({
      startX: clamp(fromX, W * 0.04, W * 0.96),
      startY: H + 11,
      targetX: toX,
      targetY: toY,
      x: clamp(fromX, W * 0.04, W * 0.96),
      y: H + 11,
      drift: (Math.random() - 0.5) * W * 0.08,
      elapsed: 0,
      duration: duration,
      pattern: pattern,
      color: pattern[(Math.random() * pattern.length) | 0],
      radius: options.radius || Math.min(W, H) * (0.2 + Math.random() * 0.06),
      beam: !!options.beam,
      burstCount: options.count || 0,
      burstTtl: options.ttl || 0,
      burstGravity: options.gravity || 0,
      sizeScale: options.sizeScale || 1
    });
  }

  function burst(x, y, pattern, radius, options) {
    options = options || {};
    var random = Math.random;
    var density = LITE_RENDER ? 0.62 : fireworks.W < 420 ? 0.95 : 1;
    var count = options.count
      ? Math.round(options.count * density)
      : Math.round((REDUCE ? 38 : 78) * (0.84 + random() * 0.34) * density);
    var ttlBase = options.ttl || (REDUCE ? 0.82 : 1.05);
    var ttlSpread = options.ttl ? 0.5 : 0.8;
    var sizeScale = options.sizeScale || 1;

    for (var i = 0; i < count; i += 1) {
      var angle = (i / count) * Math.PI * 2 + (random() - 0.5) * 0.18;
      var shell = i % 5 !== 0;
      var speed = radius * (shell ? 1.25 + random() * 1.05 : 0.36 + random() * 0.52);
      var color = pattern[(random() * pattern.length) | 0];
      var flame = Math.pow(random(), 1.2);

      fireworks.sparks.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        h: color[0] + (random() * 10 - 5),
        s: color[1],
        l: color[2] + (random() * 11 - 5),
        age: 0,
        ttl: ttlBase + random() * ttlSpread,
        size: (0.8 + random() * 1.3) * sizeScale,
        glitter: random() < 0.3,
        phase: random() * Math.PI * 2,
        flame: flame,
        gravity: options.gravity || 0
      });
    }

    fireworks.flashes.push({
      x: x,
      y: y,
      age: 0,
      ttl: 0.4,
      radius: radius * 0.8,
      color: pattern[0]
    });
  }

  function spawnGoldRain(count, options) {
    if (!fireworks.W || !fireworks.H) return;
    options = options || {};
    var random = Math.random;
    var W = fireworks.W;
    var H = fireworks.H;
    var top = options.top || 0.02;
    var bottom = options.bottom || 0.4;
    var speedMin = options.speedMin || 26;
    var speedMax = options.speedMax || 112;

    for (var i = 0; i < count; i += 1) {
      fireworks.sparks.push({
        x: W * (0.01 + random() * 0.98),
        y: H * (top + random() * (bottom - top)),
        vx: (random() - 0.5) * 46,
        vy: speedMin + random() * (speedMax - speedMin),
        h: 38 + random() * 10,
        s: 84 + random() * 13,
        l: 78 + random() * 18,
        age: 0,
        ttl: 1.75 + random() * 2.5,
        size: 0.6 + random() * 1.3,
        glitter: random() < 0.62,
        phase: random() * Math.PI * 2,
        flame: Math.pow(random(), 0.9),
        gravity: 18 + random() * 24
      });
    }
  }

  function drawFireworkFrame(timestamp, delta) {
    var ctx = fireworks.ctx;
    if (!ctx) return;

    var W = fireworks.W;
    var H = fireworks.H;
    var gravity = 46;
    var drag = 1.28;

    ctx.clearRect(0, 0, W, H);
    drawStars(timestamp);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    for (var i = fireworks.flashes.length - 1; i >= 0; i -= 1) {
      var flash = fireworks.flashes[i];
      flash.age += delta;
      if (flash.age >= flash.ttl) {
        fireworks.flashes.splice(i, 1);
        continue;
      }
      var ft = flash.age / flash.ttl;
      var fr = flash.radius * (0.5 + ft * 0.92);
      var fade = Math.pow(1 - ft, 2.2);
      var glow = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, fr);
      glow.addColorStop(
        0,
        "hsla(" + flash.color[0] + ", " + flash.color[1] + "%, " + flash.color[2] + "%, " + (fade * 0.5).toFixed(3) + ")"
      );
      glow.addColorStop(
        0.45,
        "hsla(" + flash.color[0] + ", " + flash.color[1] + "%, " + flash.color[2] + "%, " + (fade * 0.16).toFixed(3) + ")"
      );
      glow.addColorStop(1, "hsla(0, 0%, 0%, 0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(flash.x, flash.y, fr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;

    for (var r = fireworks.rockets.length - 1; r >= 0; r -= 1) {
      var rocket = fireworks.rockets[r];
      var previousX = rocket.x;
      var previousY = rocket.y;
      rocket.elapsed += delta;
      var rt = clamp(rocket.elapsed / rocket.duration, 0, 1);
      var re = 1 - Math.pow(1 - rt, 2.2);
      rocket.x =
        lerp(rocket.startX, rocket.targetX, re) +
        Math.sin(Math.PI * rt) * rocket.drift;
      rocket.y = lerp(rocket.startY, rocket.targetY, re);

      var hue = rocket.color[0];
      var sat = rocket.color[1];
      var light = rocket.color[2];

      if (rocket.beam) {
        var beamGrad = ctx.createLinearGradient(
          rocket.startX,
          rocket.startY,
          rocket.x,
          rocket.y
        );
        beamGrad.addColorStop(0, "hsla(42, 86%, 78%, 0)");
        beamGrad.addColorStop(0.42, "hsla(42, 86%, 78%, 0.16)");
        beamGrad.addColorStop(0.84, "hsla(46, 92%, 88%, 0.62)");
        beamGrad.addColorStop(1, "hsla(48, 100%, 94%, 1)");
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(rocket.startX, rocket.startY);
        ctx.lineTo(rocket.x, rocket.y);
        ctx.stroke();

        ctx.globalAlpha = 0.96;
        ctx.strokeStyle = "rgba(255, 247, 220, 0.96)";
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(rocket.startX, rocket.startY);
        ctx.lineTo(rocket.x, rocket.y);
        ctx.stroke();

        var head = ctx.createRadialGradient(rocket.x, rocket.y, 0, rocket.x, rocket.y, 18);
        head.addColorStop(0, "rgba(255, 251, 232, 0.95)");
        head.addColorStop(0.22, "rgba(255, 219, 142, 0.6)");
        head.addColorStop(1, "rgba(255, 178, 72, 0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = head;
        ctx.beginPath();
        ctx.arc(rocket.x, rocket.y, 18, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = "hsl(" + hue + ", " + sat + "%, " + light + "%)";
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(previousX, previousY);
        ctx.lineTo(rocket.x, rocket.y);
        ctx.stroke();

        ctx.globalAlpha = 0.95;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(previousX, previousY);
        ctx.lineTo(rocket.x, rocket.y);
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff6df";
      ctx.beginPath();
      ctx.arc(rocket.x, rocket.y, rocket.beam ? 2.1 : 1.5, 0, Math.PI * 2);
      ctx.fill();

      if (rt >= 1) {
        fireworks.rockets.splice(r, 1);
        burst(rocket.targetX, rocket.targetY, rocket.pattern, rocket.radius, {
          count: rocket.burstCount,
          ttl: rocket.burstTtl,
          gravity: rocket.burstGravity,
          sizeScale: rocket.sizeScale
        });
      }
    }

    for (var s = fireworks.sparks.length - 1; s >= 0; s -= 1) {
      var spark = fireworks.sparks[s];
      spark.age += delta;
      if (spark.age >= spark.ttl) {
        fireworks.sparks.splice(s, 1);
        continue;
      }

      var damping = Math.exp(-drag * delta);
      spark.vx *= damping;
      spark.vy = spark.vy * damping + (spark.gravity || gravity) * delta;
      spark.x += spark.vx * delta;
      spark.y += spark.vy * delta;

      var life = 1 - spark.age / spark.ttl;
      var alpha = Math.pow(life, 1.05) * (0.86 + spark.flame * 0.14);
      if (spark.glitter) {
        alpha *= 0.62 + 0.38 * Math.sin(timestamp * 0.022 + spark.phase);
      }
      alpha = clamp(alpha, 0, 1);
      if (alpha <= 0.015) continue;

      var tail = 0.032 + spark.flame * 0.015;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle =
        "hsl(" +
        spark.h.toFixed(1) +
        ", " +
        spark.s +
        "%, " +
        spark.l.toFixed(1) +
        "%)";
      ctx.lineWidth = spark.size;
      ctx.beginPath();
      ctx.moveTo(spark.x - spark.vx * tail, spark.y - spark.vy * tail);
      ctx.lineTo(spark.x, spark.y);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function fireworksTick(timestamp) {
    if (!state.finaleActive) {
      fireworks.running = false;
      return;
    }

    if (!fireworks.lastTs) fireworks.lastTs = timestamp;
    var delta = Math.min(0.05, Math.max(0.001, (timestamp - fireworks.lastTs) / 1000));
    fireworks.lastTs = timestamp;

    if (
      fireworks.started &&
      timestamp >= fireworks.nextAuto &&
      fireworks.rockets.length < 4
    ) {
      launchFirework();
      fireworks.nextAuto =
        timestamp + (REDUCE ? 1700 + Math.random() * 700 : 470 + Math.random() * 500);
      if (!REDUCE && Math.random() < 0.32 && fireworks.rockets.length < 4) {
        window.setTimeout(function () {
          if (state.finaleActive && fireworks.started && fireworks.rockets.length < 5) {
            launchFirework();
          }
        }, 150);
      }
    }

    drawFireworkFrame(timestamp, delta);
    drawHeartParticles(timestamp);
    fireworks.raf = window.requestAnimationFrame(fireworksTick);
  }

  function startFireworksLoop() {
    if (fireworks.running) return;
    fireworks.running = true;
    fireworks.lastTs = 0;
    fireworks.raf = window.requestAnimationFrame(fireworksTick);
  }

  function launch2027Beams() {
    if (!state.finaleActive || !fireworks.W) return;
    var W = fireworks.W;
    var H = fireworks.H;
    var scale = Math.min(W, H);
    [
      [0.22, 0.26],
      [0.4, 0.19],
      [0.6, 0.19],
      [0.78, 0.26]
    ].forEach(function (point) {
      launchFirework(W * point[0], H * point[1], {
        duration: 0.78,
        pattern: GOLD_PATTERN,
        radius: scale * 0.22,
        count: 90,
        ttl: 1.8,
        sizeScale: 1.1,
        beam: true
      });
    });
  }

  function launch2027GoldWave(index) {
    if (!state.finaleActive || !fireworks.W) return;
    var W = fireworks.W;
    var H = fireworks.H;
    var scale = Math.min(W, H);

    if (index === 0) {
      launchFirework(W * 0.12, H * 0.18, {
        duration: 0.52,
        pattern: GOLD_PATTERN,
        radius: scale * 0.3,
        count: 105,
        ttl: 1.9,
        sizeScale: 1.08
      });
      launchFirework(W * 0.88, H * 0.18, {
        duration: 0.56,
        pattern: GOLD_PATTERN,
        radius: scale * 0.31,
        count: 110,
        ttl: 1.9,
        sizeScale: 1.08
      });
      launchFirework(W * 0.5, H * 0.07, {
        duration: 0.45,
        pattern: GOLD_PATTERN,
        radius: scale * 0.27,
        count: 95,
        ttl: 1.8,
        sizeScale: 1.05
      });
      spawnGoldRain(70, { top: 0.02, bottom: 0.26 });
    } else if (index === 1) {
      launchFirework(W * 0.28, H * 0.28, {
        duration: 0.56,
        pattern: GOLD_PATTERN,
        radius: scale * 0.32,
        count: 115,
        ttl: 2.0,
        sizeScale: 1.08
      });
      launchFirework(W * 0.72, H * 0.28, {
        duration: 0.52,
        pattern: GOLD_PATTERN,
        radius: scale * 0.33,
        count: 120,
        ttl: 2.0,
        sizeScale: 1.08
      });
      spawnGoldRain(120, { top: 0, bottom: 0.34 });
    } else if (index === 2) {
      launchFirework(W * 0.08, H * 0.34, {
        duration: 0.6,
        pattern: GOLD_PATTERN,
        radius: scale * 0.35,
        count: 125,
        ttl: 2.1,
        sizeScale: 1.1
      });
      launchFirework(W * 0.92, H * 0.34, {
        duration: 0.62,
        pattern: GOLD_PATTERN,
        radius: scale * 0.36,
        count: 130,
        ttl: 2.1,
        sizeScale: 1.1
      });
      launchFirework(W * 0.5, H * 0.16, {
        duration: 0.46,
        pattern: GOLD_PATTERN,
        radius: scale * 0.3,
        count: 100,
        ttl: 1.9,
        sizeScale: 1.06
      });
      spawnGoldRain(150, { top: 0, bottom: 0.38 });
      spawnGoldRain(80, { top: 0.35, bottom: 0.72, speedMin: 8, speedMax: 52 });
    } else {
      launchFirework(W * 0.3, H * 0.18, {
        duration: 0.48,
        pattern: GOLD_PATTERN,
        radius: scale * 0.4,
        count: 140,
        ttl: 2.2,
        sizeScale: 1.12
      });
      launchFirework(W * 0.7, H * 0.18, {
        duration: 0.5,
        pattern: GOLD_PATTERN,
        radius: scale * 0.4,
        count: 140,
        ttl: 2.2,
        sizeScale: 1.12
      });
      spawnGoldRain(80, { top: 0, bottom: 0.3 });
      spawnGoldRain(110, { top: 0.24, bottom: 0.7, speedMin: 8, speedMax: 58 });
    }
  }

  function startFireworksShow() {
    if (fireworks.started) return;
    fireworks.started = true;
    state.fireworksStarted = true;
    var now = performance.now();
    fireworks.nextAuto = now + 360;

    launchFirework(fireworks.W * 0.25, fireworks.H * 0.16, { duration: 0.5 });
    launchFirework(fireworks.W * 0.76, fireworks.H * 0.21, { duration: 0.66 });
  }

  /* ============================================================
     3D 粒子爱心
     ============================================================ */

  function compileHeartParticleShader(gl, type, source) {
    var shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function build2027Targets(count, geometry, random) {
    var canvas = document.createElement("canvas");
    var W = 1024;
    var H = 400;
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font =
      '900 330px "Arial Black", "Microsoft YaHei", "PingFang SC", "Helvetica Neue", Arial, sans-serif';
    ctx.fillText("2027", W / 2, H / 2 + 4);

    var image = ctx.getImageData(0, 0, W, H).data;
    var pixels = [];
    var minX = Infinity;
    var maxX = -Infinity;
    var minY = Infinity;
    var maxY = -Infinity;
    for (var y = 0; y < H; y += 3) {
      for (var x = 0; x < W; x += 3) {
        if (image[(y * W + x) * 4 + 3] > 140) {
          pixels.push(x, y);
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (!pixels.length) return null;

    var targetWidth = Math.min(geometry.W * 0.82, geometry.width * 1.25);
    var normPerPixel = targetWidth / Math.max(1, maxX - minX) / Math.max(1, geometry.width);
    var centerX = (minX + maxX) / 2;
    var centerY = (minY + maxY) / 2;
    var positions = new Float32Array(count * 3);
    var colors = new Float32Array(count * 3);
    var pixelCount = pixels.length / 2;

    for (var i = 0; i < count; i += 1) {
      var offset = i * 3;
      var pixelIndex = Math.floor(random() * pixelCount) * 2;
      var px = pixels[pixelIndex] + (random() * 2 - 1) * 0.95;
      var py = pixels[pixelIndex + 1] + (random() * 2 - 1) * 0.95;

      positions[offset] = (px - centerX) * normPerPixel;
      positions[offset + 1] = (py - centerY) * normPerPixel;
      positions[offset + 2] = (random() - 0.5) * 0.06;

      var pick = random();
      var color;
      if (pick < 0.44) color = [0.9, 0.95, 1.0];
      else if (pick < 0.72) color = [1.0, 1.0, 1.0];
      else if (pick < 0.91) color = [0.73, 0.85, 1.0];
      else color = [1.0, 0.96, 0.82];
      var shade = 0.86 + random() * 0.2;
      colors[offset] = Math.min(1, color[0] * shade);
      colors[offset + 1] = Math.min(1, color[1] * shade);
      colors[offset + 2] = Math.min(1, color[2] * shade);
    }

    return { positions: positions, colors: colors };
  }

  function buildHeartParticleData(geometry, count) {
    var random = createRandom(20270101 + Math.round(geometry.width));
    var targets = new Float32Array(count * 3);
    var scatter = new Float32Array(count * 3);
    var colors = new Float32Array(count * 3);
    var sizes = new Float32Array(count);
    var phases = new Float32Array(count);
    var tiles = finaleReelState.mosaicTiles || [];

    var minRawY = Infinity;
    var maxRawY = -Infinity;
    for (var sample = 0; sample < 360; sample += 1) {
      var sampleT = (sample / 360) * Math.PI * 2;
      var sampleY = -(
        13 * Math.cos(sampleT) -
        5 * Math.cos(2 * sampleT) -
        2 * Math.cos(3 * sampleT) -
        Math.cos(4 * sampleT)
      );
      if (sampleY < minRawY) minRawY = sampleY;
      if (sampleY > maxRawY) maxRawY = sampleY;
    }
    var rawCenterY = (minRawY + maxRawY) / 2;
    var width = Math.max(1, geometry.width);

    for (var i = 0; i < count; i += 1) {
      var offset = i * 3;
      var rim = random() < 0.26;
      var t = random() * Math.PI * 2;
      var s = rim ? 0.9 + random() * 0.1 : Math.sqrt(random()) * 0.96;
      var x = 16 * Math.pow(Math.sin(t), 3);
      var y = -(
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t)
      );
      var heartX = (x / 32) * s;
      var heartY = ((y - rawCenterY) / 32) * s;
      var front = random() < 0.62;
      var thickness = rim ? 0.055 : 0.2;
      var depth = thickness * Math.sqrt(Math.max(0, 1 - s * s));
      if (rim) depth *= 0.6;
      var heartZ = (front ? 1 : -1) * depth;

      targets[offset] = heartX;
      targets[offset + 1] = heartY;
      targets[offset + 2] = heartZ;

      var pick = random();
      var color;
      if (rim) {
        if (pick < 0.44) color = [1.0, 0.86, 0.62];
        else if (pick < 0.73) color = [1.0, 0.95, 0.84];
        else color = [1.0, 0.64, 0.58];
      } else if (pick < 0.3) {
        color = [1.0, 0.78, 0.48];
      } else if (pick < 0.56) {
        color = [1.0, 0.56, 0.6];
      } else if (pick < 0.77) {
        color = [1.0, 0.82, 0.66];
      } else {
        color = [0.9, 0.3, 0.42];
      }

      var shade =
        (front ? 1 : 0.76) *
        (0.88 + random() * 0.16) *
        (rim ? 1.06 : 0.92);
      colors[offset] = Math.min(1, color[0] * shade);
      colors[offset + 1] = Math.min(1, color[1] * shade);
      colors[offset + 2] = Math.min(1, color[2] * shade);

      var size = rim ? 2.0 + random() * 2.5 : 1.35 + random() * 2.4;
      if (random() < 0.045) size *= 1.6;
      sizes[i] = size;
      phases[i] = random();

      if (tiles.length) {
        var tile = tiles[i % tiles.length];
        var spread = tile.size * 0.47;
        scatter[offset] = (tile.x + (random() * 2 - 1) * spread) / width;
        scatter[offset + 1] = (tile.y + (random() * 2 - 1) * spread) / width;
        scatter[offset + 2] = (random() - 0.5) * 0.06;
      } else {
        var angle = random() * Math.PI * 2;
        var radius = 0.35 + random() * 0.6;
        scatter[offset] = Math.cos(angle) * radius;
        scatter[offset + 1] = Math.sin(angle) * radius * 0.8;
        scatter[offset + 2] = (random() - 0.5) * 0.5;
      }
    }

    var text = build2027Targets(count, geometry, random);
    if (!text) {
      text = {
        positions: targets.slice ? targets.slice() : targets,
        colors: colors.slice ? colors.slice() : colors
      };
    }

    return {
      targets: targets,
      textTargets: text.positions,
      scatter: scatter,
      colors: colors,
      textColors: text.colors,
      sizes: sizes,
      phases: phases
    };
  }

  function setupHeartParticles() {
    var canvas = els.heartParticles;
    if (!canvas) return;
    if (REDUCE) {
      canvas.classList.add("is-unavailable");
      if (els.finale) els.finale.classList.remove("has-heart-particles");
      return;
    }
    if (heartParticles.ready) {
      if (els.finale) els.finale.classList.add("has-heart-particles");
      resizeHeartParticles();
      return;
    }
    if (heartParticles.failed) return;

    var geometry = state.finaleGeometry;
    if (!geometry) return;

    var gl = null;
    try {
      gl =
        canvas.getContext("webgl", {
          alpha: true,
          antialias: true,
          premultipliedAlpha: false,
          powerPreference: "high-performance"
        }) || canvas.getContext("experimental-webgl");
    } catch (error) {
      gl = null;
    }
    if (!gl) {
      heartParticles.failed = true;
      canvas.classList.add("is-unavailable");
      if (els.finale) els.finale.classList.remove("has-heart-particles");
      return;
    }

    var vertexSource = [
      "precision highp float;",
      "attribute vec3 aTarget;",
      "attribute vec3 aText;",
      "attribute vec3 aScatter;",
      "attribute vec3 aColor;",
      "attribute vec3 aTextColor;",
      "attribute float aSize;",
      "attribute float aPhase;",
      "uniform vec2 uResolution;",
      "uniform vec2 uCenter;",
      "uniform float uHeartSize;",
      "uniform float uTime;",
      "uniform float uAssemble;",
      "uniform float uMorph;",
      "uniform float uUserYaw;",
      "uniform float uUserPitch;",
      "uniform float uPixelRatio;",
      "uniform float uOpacity;",
      "uniform float uPulse;",
      "varying vec3 vColor;",
      "varying float vAlpha;",
      "mat3 rotateY(float a) { float c = cos(a); float s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }",
      "mat3 rotateX(float a) { float c = cos(a); float s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }",
      "void main() {",
      "  float t = clamp(uAssemble, 0.0, 1.0);",
      "  float m = clamp(uMorph, 0.0, 1.0);",
      "  float formSpin = (1.0 - t) * 1.8;",
      "  float textYaw = sin(uTime * 0.24) * 0.12 + uUserYaw;",
      "  float heartYaw = sin(uTime * 0.32) * 0.38 + uUserYaw;",
      "  float yaw = mix(textYaw, heartYaw, m) + sin(m * 3.14159265) * 0.85 + formSpin;",
      "  float pitch = mix(sin(uTime * 0.2 + 0.4) * 0.05, sin(uTime * 0.24 + 0.4) * 0.14, m) + uUserPitch;",
      "  vec3 textTarget = rotateY(yaw) * rotateX(pitch) * aText;",
      "  vec3 heartTarget = rotateY(yaw) * rotateX(pitch) * (aTarget * (1.0 + uPulse));",
      "  vec3 target = mix(textTarget, heartTarget, m);",
      "  vec3 position = mix(aScatter, target, t);",
      "  float arc = sin(t * 3.14159265);",
      "  vec3 outward = normalize(vec3(aScatter.x, aScatter.y, 0.18 + aScatter.z * 0.5));",
      "  position.xy += outward.xy * arc * (0.1 + aPhase * 0.14);",
      "  float swirl = arc * 1.65 * (0.62 + aPhase * 0.5);",
      "  float cs = cos(swirl);",
      "  float sn = sin(swirl);",
      "  position.xz = mat2(cs, -sn, sn, cs) * position.xz;",
      "  float perspective = 1.0 / (1.0 - position.z * 0.45);",
      "  vec2 pixel = uCenter + vec2(position.x, position.y) * uHeartSize * perspective;",
      "  vec2 clip = pixel / uResolution * 2.0 - 1.0;",
      "  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);",
      "  float twinkle = 0.7 + 0.3 * sin(uTime * 1.7 + aPhase * 6.2831853);",
      "  gl_PointSize = clamp(aSize * uPixelRatio * perspective * (0.76 + 0.24 * t) * mix(1.12, 1.0, m) * (0.86 + 0.24 * twinkle), 1.0, 64.0);",
      "  vColor = mix(aTextColor, aColor, m);",
      "  vAlpha = uOpacity * mix(0.3, 1.0, t) * twinkle * mix(0.82, 1.08, perspective);",
      "}"
    ].join("\n");

    var fragmentSource = [
      "precision mediump float;",
      "varying vec3 vColor;",
      "varying float vAlpha;",
      "void main() {",
      "  vec2 point = gl_PointCoord - 0.5;",
      "  float r = length(point) * 2.0;",
      "  if (r > 1.0) discard;",
      "  float core = pow(1.0 - r, 3.2);",
      "  float halo = pow(1.0 - r, 1.25);",
      "  float alpha = (core * 0.95 + halo * 0.28) * vAlpha;",
      "  vec3 color = vColor * (0.78 + core * 0.9);",
      "  gl_FragColor = vec4(color, alpha);",
      "}"
    ].join("\n");

    var vertexShader = compileHeartParticleShader(gl, gl.VERTEX_SHADER, vertexSource);
    var fragmentShader = compileHeartParticleShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    if (!vertexShader || !fragmentShader) {
      heartParticles.failed = true;
      canvas.classList.add("is-unavailable");
      if (els.finale) els.finale.classList.remove("has-heart-particles");
      return;
    }

    var program = gl.createProgram();
    if (!program) {
      heartParticles.failed = true;
      canvas.classList.add("is-unavailable");
      if (els.finale) els.finale.classList.remove("has-heart-particles");
      return;
    }
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      heartParticles.failed = true;
      canvas.classList.add("is-unavailable");
      if (els.finale) els.finale.classList.remove("has-heart-particles");
      return;
    }

    var count = LITE_RENDER
      ? clamp(Math.round(geometry.width * 16), 4000, 6500)
      : clamp(Math.round(geometry.width * 24), 6000, 10000);
    var data = buildHeartParticleData(geometry, count);
    var attributes = [
      { name: "aTarget", values: data.targets, size: 3 },
      { name: "aText", values: data.textTargets, size: 3 },
      { name: "aScatter", values: data.scatter, size: 3 },
      { name: "aColor", values: data.colors, size: 3 },
      { name: "aTextColor", values: data.textColors, size: 3 },
      { name: "aSize", values: data.sizes, size: 1 },
      { name: "aPhase", values: data.phases, size: 1 }
    ];

    gl.useProgram(program);
    attributes.forEach(function (attribute) {
      var buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, attribute.values, gl.STATIC_DRAW);
      var location = gl.getAttribLocation(program, attribute.name);
      if (location === -1) return;
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, attribute.size, gl.FLOAT, false, 0, 0);
    });

    var uniform = {};
    ["uResolution", "uCenter", "uHeartSize", "uTime", "uAssemble", "uMorph", "uUserYaw", "uUserPitch", "uPixelRatio", "uOpacity", "uPulse"].forEach(
      function (name) {
        uniform[name] = gl.getUniformLocation(program, name);
      }
    );

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.clearColor(0, 0, 0, 0);

    canvas.addEventListener("webglcontextlost", function (event) {
      event.preventDefault();
      heartParticles.ready = false;
      canvas.classList.add("is-unavailable");
      if (els.finale) els.finale.classList.remove("has-heart-particles");
    });

    heartParticles.canvas = canvas;
    heartParticles.gl = gl;
    heartParticles.program = program;
    heartParticles.count = count;
    heartParticles.uniform = uniform;
    heartParticles.ready = true;
    canvas.classList.remove("is-unavailable");
    if (els.finale) els.finale.classList.add("has-heart-particles");
    resizeHeartParticles();
  }

  function resizeHeartParticles() {
    var particle = heartParticles;
    if (!particle.ready || !particle.gl || !particle.canvas) return;

    var W = window.innerWidth;
    var H = window.innerHeight;
    if (els.finale && els.finale.clientWidth) W = els.finale.clientWidth;
    if (els.finale && els.finale.clientHeight) H = els.finale.clientHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    particle.W = W;
    particle.H = H;
    particle.dpr = dpr;
    particle.canvas.width = Math.max(1, Math.round(W * dpr));
    particle.canvas.height = Math.max(1, Math.round(H * dpr));
    particle.gl.viewport(0, 0, particle.canvas.width, particle.canvas.height);
  }

  function drawHeartParticles(timestamp) {
    var particle = heartParticles;
    if (!particle.ready || !particle.gl || !particle.program) return;

    var gl = particle.gl;
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!state.finaleActive || !particle.startAt || !state.finaleGeometry) return;

    var raw = clamp((timestamp - particle.startAt) / particle.textDuration, 0, 1);
    if (raw <= 0 && !particle.formed) return;

    var assemble = raw * raw * (3 - 2 * raw);
    var morphRaw = particle.morphAt
      ? clamp((timestamp - particle.morphAt) / particle.morphDuration, 0, 1)
      : 0;
    var morph = morphRaw * morphRaw * (3 - 2 * morphRaw);
    if (particle.formed) {
      assemble = 1;
      morph = 1;
    }

    // 松手后缓慢回到正面，拖动时保持手指角度。
    particle.userYaw += (particle.userYawTarget - particle.userYaw) * 0.085;
    particle.userPitch += (particle.userPitchTarget - particle.userPitch) * 0.085;

    var pulse = 0;
    if (particle.formed && particle.formedAt) {
      var age = Math.max(0, (timestamp - particle.formedAt) / 1000);
      pulse = Math.exp(-age * 2.6) * 0.075;
    }

    var uniform = particle.uniform;
    gl.useProgram(particle.program);
    gl.uniform2f(uniform.uResolution, particle.W, particle.H);
    gl.uniform2f(uniform.uCenter, state.finaleGeometry.cx, state.finaleGeometry.cy);
    gl.uniform1f(uniform.uHeartSize, state.finaleGeometry.width);
    gl.uniform1f(uniform.uTime, timestamp / 1000);
    gl.uniform1f(uniform.uAssemble, assemble);
    gl.uniform1f(uniform.uMorph, morph);
    gl.uniform1f(uniform.uUserYaw, particle.userYaw);
    gl.uniform1f(uniform.uUserPitch, particle.userPitch);
    gl.uniform1f(uniform.uPixelRatio, particle.dpr);
    gl.uniform1f(uniform.uOpacity, 1);
    gl.uniform1f(uniform.uPulse, pulse);
    gl.drawArrays(gl.POINTS, 0, particle.count);
  }

  /* ============================================================
     2027 新年倒计时（北京时间）
     ============================================================ */

  // 2027-01-01 00:00:00 北京时间 = 2026-12-31 16:00:00 UTC
  var NEW_YEAR_TARGET_MS = Date.UTC(2027, 0, 1, 0, 0, 0) - 8 * 60 * 60 * 1000;

  function getNewYearCountdown(fromTimestamp) {
    var now = typeof fromTimestamp === "number" ? fromTimestamp : Date.now();
    var remaining = Math.max(0, NEW_YEAR_TARGET_MS - now);
    var totalSeconds = Math.ceil(remaining / 1000);
    var days = Math.floor(totalSeconds / 86400);
    var hours = Math.floor((totalSeconds % 86400) / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;
    return pad(days) + " 天 " + pad(hours) + ":" + pad(minutes) + ":" + pad(seconds);
  }

  function updateNewYearCountdown() {
    if (!els.countdownTime) return;
    var text = getNewYearCountdown();
    if (text !== timeState.lastText) {
      timeState.lastText = text;
      els.countdownTime.textContent = text;
    }
  }

  function startNewYearCountdown() {
    updateNewYearCountdown();
    if (timeState.timer) window.clearInterval(timeState.timer);
    timeState.timer = window.setInterval(updateNewYearCountdown, 200);
  }

  /* ============================================================
     滑动手势
     ============================================================ */

  function atTimelineEnd() {
    if (state.layoutHorizontal) {
      return (
        els.timeline.scrollLeft >=
        els.timeline.scrollWidth - els.timeline.clientWidth - 4
      );
    }
    return (
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 4
    );
  }

  function atDetailBottom() {
    return (
      els.detailScroll.scrollHeight - els.detailScroll.scrollTop - els.detailScroll.clientHeight <=
      8
    );
  }

  function canPageSwipe() {
    return (
      state.entered &&
      state.lastNodeSeen &&
      !state.detailOpen &&
      !state.blessingOpen &&
      !state.finaleActive &&
      !state.entering
    );
  }

  function canDetailSwipe() {
    return (
      state.detailOpen &&
      state.currentDetail === LAST_INDEX &&
      !state.blessingOpen &&
      !state.finaleActive
    );
  }

  function resetPageSwipeWheel() {
    pageSwipe.wheel = 0;
    window.clearTimeout(pageSwipe.wheelTimer);
  }

  function normalizeWheelAmount(value, deltaMode) {
    var delta = value || 0;
    if (deltaMode === 1) delta *= 16;
    else if (deltaMode === 2) delta *= window.innerHeight;
    return delta;
  }

  function bindGestures() {
    window.addEventListener(
      "wheel",
      function (event) {
        if (event.ctrlKey) {
          resetPageSwipeWheel();
          return;
        }

        if (!state.layoutHorizontal) {
          if (!canPageSwipe()) {
            resetPageSwipeWheel();
            return;
          }
          var deltaY = normalizeWheelAmount(event.deltaY, event.deltaMode);
          if (deltaY <= 0 || !atTimelineEnd()) {
            resetPageSwipeWheel();
            return;
          }
          pageSwipe.wheel += deltaY;
          window.clearTimeout(pageSwipe.wheelTimer);
          pageSwipe.wheelTimer = window.setTimeout(resetPageSwipeWheel, 320);
          if (pageSwipe.wheel >= 82) {
            resetPageSwipeWheel();
            enterFinaleFromGesture();
          }
          return;
        }

        var canScrollTimeline =
          state.entered &&
          !state.detailOpen &&
          !state.blessingOpen &&
          !state.finaleActive &&
          !state.entering;
        if (!canScrollTimeline) {
          resetPageSwipeWheel();
          return;
        }

        var deltaX = normalizeWheelAmount(event.deltaX, event.deltaMode);
        var scrollDelta = normalizeWheelAmount(event.deltaY, event.deltaMode);
        var amount = Math.abs(deltaX) > Math.abs(scrollDelta) ? deltaX : scrollDelta;
        if (!amount) return;

        event.preventDefault();

        if (amount > 0) {
          if (atTimelineEnd()) {
            if (canPageSwipe()) {
              pageSwipe.wheel += amount;
              window.clearTimeout(pageSwipe.wheelTimer);
              pageSwipe.wheelTimer = window.setTimeout(resetPageSwipeWheel, 320);
              if (pageSwipe.wheel >= 82) {
                resetPageSwipeWheel();
                enterFinaleFromGesture();
              }
            } else {
              resetPageSwipeWheel();
            }
          } else {
            resetPageSwipeWheel();
            els.timeline.scrollLeft += amount;
          }
        } else {
          resetPageSwipeWheel();
          els.timeline.scrollLeft += amount;
        }
      },
      { passive: false }
    );

    window.addEventListener(
      "touchstart",
      function (event) {
        if (!canPageSwipe() || !atTimelineEnd() || !event.touches || event.touches.length !== 1) {
          pageSwipe.touch = null;
          return;
        }
        pageSwipe.touch = {
          x: event.touches[0].clientX,
          y: event.touches[0].clientY
        };
      },
      { passive: true }
    );

    window.addEventListener(
      "touchmove",
      function (event) {
        if (!pageSwipe.touch || !canPageSwipe()) return;
        if (!event.touches || event.touches.length !== 1) {
          pageSwipe.touch = null;
          return;
        }

        var leftward = pageSwipe.touch.x - event.touches[0].clientX;
        var upward = pageSwipe.touch.y - event.touches[0].clientY;

        if (state.layoutHorizontal) {
          if (
            leftward > 0 &&
            leftward > Math.abs(upward) * 1.15 &&
            atTimelineEnd() &&
            leftward >= 64
          ) {
            pageSwipe.touch = null;
            enterFinaleFromGesture();
          }
          return;
        }

        var horizontalAbs = Math.abs(leftward);
        if (
          upward > 0 &&
          upward > horizontalAbs * 1.15 &&
          atTimelineEnd() &&
          upward >= 72
        ) {
          pageSwipe.touch = null;
          enterFinaleFromGesture();
        }
      },
      { passive: true }
    );

    window.addEventListener(
      "touchend",
      function () {
        pageSwipe.touch = null;
      },
      { passive: true }
    );

    window.addEventListener(
      "touchcancel",
      function () {
        pageSwipe.touch = null;
      },
      { passive: true }
    );

    els.detailScroll.addEventListener(
      "wheel",
      function (event) {
        if (event.ctrlKey || !canDetailSwipe()) {
          resetDetailSwipe();
          return;
        }
        var wheelY = normalizeWheelAmount(event.deltaY, event.deltaMode);
        var wheelX = normalizeWheelAmount(event.deltaX, event.deltaMode);
        var delta =
          state.layoutHorizontal && Math.abs(wheelX) > Math.abs(wheelY)
            ? wheelX
            : wheelY;
        if (delta <= 0 || !atDetailBottom()) {
          resetDetailSwipe();
          return;
        }
        detailSwipe.wheel += delta;
        window.clearTimeout(detailSwipe.wheelTimer);
        detailSwipe.wheelTimer = window.setTimeout(function () {
          detailSwipe.wheel = 0;
        }, 320);
        if (detailSwipe.wheel >= 78) {
          resetDetailSwipe();
          enterFinaleFromGesture();
        }
      },
      { passive: true }
    );

    els.detailScroll.addEventListener(
      "touchstart",
      function (event) {
        if (!canDetailSwipe() || !atDetailBottom() || !event.touches || event.touches.length !== 1) {
          detailSwipe.touch = null;
          return;
        }
        detailSwipe.touch = {
          x: event.touches[0].clientX,
          y: event.touches[0].clientY,
          target: event.target
        };
      },
      { passive: true }
    );

    els.detailScroll.addEventListener(
      "touchmove",
      function (event) {
        if (!detailSwipe.touch || !canDetailSwipe()) return;
        if (!event.touches || event.touches.length !== 1) {
          detailSwipe.touch = null;
          return;
        }

        var leftward = detailSwipe.touch.x - event.touches[0].clientX;
        var upward = detailSwipe.touch.y - event.touches[0].clientY;
        var horizontalAbs = Math.abs(leftward);

        if (state.layoutHorizontal) {
          var target = detailSwipe.touch.target;
          var inCarousel =
            state.photoCount > 1 &&
            target &&
            target.closest &&
            target.closest(".photo-viewport");

          var leftTrigger =
            !inCarousel &&
            leftward > 0 &&
            leftward > Math.abs(upward) * 1.15 &&
            leftward >= 58;
          var upTrigger =
            upward > 0 && upward > horizontalAbs * 1.15 && upward >= 68;

          if ((leftTrigger || upTrigger) && atDetailBottom()) {
            detailSwipe.touch = null;
            enterFinaleFromGesture();
          }
          return;
        }

        if (upward > 0 && upward > horizontalAbs * 1.15 && atDetailBottom() && upward >= 68) {
          detailSwipe.touch = null;
          enterFinaleFromGesture();
        }
      },
      { passive: true }
    );

    els.detailScroll.addEventListener(
      "touchend",
      function () {
        detailSwipe.touch = null;
      },
      { passive: true }
    );
  }

  /* ============================================================
     事件绑定
     ============================================================ */

  function bindStaticEvents() {
    if (els.cover) {
      els.cover.addEventListener("click", function () {
        if (!state.entered && !state.entering) {
          startEntering();
        }
      });
    }

    if (els.musicToggle) {
      els.musicToggle.addEventListener("click", toggleMusic);
    }

    document.addEventListener(
      "pointerdown",
      function () {
        if (musicState.started) musicResumeContext();
      },
      { passive: true }
    );

    if (els.openBlessingBtn) {
      els.openBlessingBtn.addEventListener("click", function () {
        openBlessing("timeline", els.openBlessingBtn);
      });
    }

    if (els.finaleBless) {
      els.finaleBless.addEventListener("click", function () {
        openBlessing("finale", els.finaleBless);
      });
    }

    if (els.heartCenter) {
      els.heartCenter.addEventListener("click", function () {
        openBlessing("finale", els.heartCenter);
      });
    }

    if (els.blessingConfirm) {
      els.blessingConfirm.addEventListener("click", function () {
        closeBlessing(true);
      });
    }
    if (els.blessingClose) {
      els.blessingClose.addEventListener("click", function () {
        closeBlessing(false);
      });
    }
    if (els.blessingBackdrop) {
      els.blessingBackdrop.addEventListener("click", function () {
        closeBlessing(false);
      });
    }

    if (els.nodesEl) {
      els.nodesEl.addEventListener("click", function (event) {
        var trigger = event.target.closest("[data-open-index]");
        if (!trigger) return;
        var index = parseInt(trigger.getAttribute("data-open-index"), 10);
        openDetail(index, trigger);
      });

      els.nodesEl.addEventListener(
        "error",
        function (event) {
          var target = event.target;
          if (target && target.tagName === "IMG") {
            target.remove();
          }
        },
        true
      );
    }

    if (els.brandHome) {
      els.brandHome.addEventListener("click", function () {
        scrollToTimelineStart();
      });
    }

    if (els.endingAction) {
      els.endingAction.addEventListener("click", function () {
        if (state.lastNodeSeen) {
          enterFinale();
        } else {
          openDetail(LAST_INDEX, els.endingAction);
        }
      });
    }

    if (els.detailBack) {
      els.detailBack.addEventListener("click", function () {
        closeDetail();
      });
    }

    if (els.detailInner) {
      els.detailInner.addEventListener("click", function (event) {
        var actionEl = event.target.closest("[data-action]");
        if (actionEl) {
          var action = actionEl.getAttribute("data-action");
          if (action === "chapter-prev" || action === "chapter-next") {
            switchChapter(
              parseInt(actionEl.getAttribute("data-target-index"), 10),
              action
            );
          } else if (action === "open-letter") {
            openLetterInDetail();
          } else if (action === "close-detail") {
            closeDetail();
          } else if (action === "prev-photo") {
            changePhoto(-1);
          } else if (action === "next-photo") {
            changePhoto(1);
          } else if (action === "finish") {
            enterFinale();
          }
          return;
        }

        if (event.target.closest("#letterSealed")) {
          openLetterInDetail();
        }
      });

      els.detailInner.addEventListener(
        "error",
        function (event) {
          var target = event.target;
          if (target && target.tagName === "IMG") {
            var slide = target.closest(".photo-slide");
            if (slide) slide.classList.add("is-error");
          }
        },
        true
      );
    }

    if (els.finaleSlides) {
      els.finaleSlides.addEventListener(
        "error",
        function (event) {
          var target = event.target;
          if (!target || target.tagName !== "IMG") return;
          var slide = target.closest(".finale-scene");
          if (!slide) return;
          slide.classList.add("is-error");
          var backdrop = slide.querySelector(".finale-scene__backdrop");
          if (backdrop) backdrop.style.backgroundImage = "none";
        },
        true
      );
    }

    if (els.finaleMosaic) {
      els.finaleMosaic.addEventListener(
        "error",
        function (event) {
          var target = event.target;
          if (!target || target.tagName !== "IMG") return;
          var tile = target.closest(".finale-mosaic-tile");
          if (tile) tile.classList.add("is-error");
        },
        true
      );
    }

    if (els.fireworks) {
      var finaleDrag = {
        pointerId: null,
        startX: 0,
        startY: 0,
        startYaw: 0,
        startPitch: 0,
        moved: false
      };

      els.fireworks.addEventListener("pointerdown", function (event) {
        if (!state.finaleActive || !heartParticles.startAt) return;
        if (event.button !== undefined && event.button !== 0) return;

        if (
          state.finaleFormed ||
          state.finalePhase === "2027" ||
          state.finalePhase === "morph"
        ) {
          launchFirework(event.clientX, event.clientY, { duration: 0.44 });
        }

        finaleDrag.pointerId = event.pointerId || 0;
        finaleDrag.startX = event.clientX;
        finaleDrag.startY = event.clientY;
        finaleDrag.startYaw = heartParticles.userYaw;
        finaleDrag.startPitch = heartParticles.userPitch;
        finaleDrag.moved = false;
        try {
          els.fireworks.setPointerCapture(event.pointerId);
        } catch (error) {
          // pointer capture 不可用时仍可依赖普通 pointermove。
        }
      });

      els.fireworks.addEventListener("pointermove", function (event) {
        if (finaleDrag.pointerId === null || event.pointerId !== finaleDrag.pointerId) {
          return;
        }
        var dx = event.clientX - finaleDrag.startX;
        var dy = event.clientY - finaleDrag.startY;
        if (Math.abs(dx) + Math.abs(dy) > 8) finaleDrag.moved = true;
        if (!finaleDrag.moved) return;

        heartParticles.userYawTarget = clamp(finaleDrag.startYaw + dx * 0.0055, -0.8, 0.8);
        heartParticles.userPitchTarget = clamp(
          finaleDrag.startPitch + dy * 0.003,
          -0.28,
          0.28
        );
        heartParticles.userYaw = heartParticles.userYawTarget;
        heartParticles.userPitch = heartParticles.userPitchTarget;
      });

      var finishFinaleDrag = function (event) {
        if (finaleDrag.pointerId === null || event.pointerId !== finaleDrag.pointerId) {
          return;
        }
        var dx = event.clientX - finaleDrag.startX;
        var dy = event.clientY - finaleDrag.startY;
        if (finaleDrag.moved) {
          heartParticles.userYawTarget = 0;
          heartParticles.userPitchTarget = 0;
          if (
            (state.finaleFormed ||
              state.finalePhase === "2027" ||
              state.finalePhase === "morph") &&
            Math.abs(dy) > 64 &&
            Math.abs(dy) > Math.abs(dx) * 1.15
          ) {
            launchFirework(event.clientX, event.clientY, {
              duration: 0.5,
              pattern: GOLD_PATTERN
            });
          }
          haptic("selection");
        }
        finaleDrag.pointerId = null;
      };

      els.fireworks.addEventListener("pointerup", finishFinaleDrag);
      els.fireworks.addEventListener("pointercancel", finishFinaleDrag);
    }

    document.addEventListener("keydown", function (event) {
      if (state.blessingOpen) {
        if (event.key === "Escape") {
          event.preventDefault();
          closeBlessing(false);
          return;
        }
        if (event.key === "Tab") {
          trapFocus(event, els.blessingCard);
        }
        return;
      }

      if (state.detailOpen) {
        if (event.key === "Escape") {
          event.preventDefault();
          closeDetail();
        }
      }
    });

    window.addEventListener(
      "scroll",
      function () {
        if (state.entered) requestTimelineUpdate();
      },
      { passive: true }
    );

    if (els.timeline) {
      els.timeline.addEventListener(
        "scroll",
        function () {
          if (state.entered) requestTimelineUpdate();
        },
        { passive: true }
      );
    }

    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("orientationchange", function () {
      window.setTimeout(handleResize, 200);
    });

    if (REDUCE_QUERY.addEventListener) {
      REDUCE_QUERY.addEventListener("change", function (event) {
        REDUCE = !!event.matches;
      });
    } else if (REDUCE_QUERY.addListener) {
      REDUCE_QUERY.addListener(function (event) {
        REDUCE = !!event.matches;
      });
    }
  }

  var resizeTimer = 0;

  function handleResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      if (state.finaleActive) {
        setupFireworksCanvas();
        computeFinaleGeometry();
        resizeHeartParticles();
        return;
      }

      refreshLayoutForViewport({ forceLayout: true });
      if (state.entered) requestTimelineUpdate();
    }, 100);
  }

  /* ============================================================
     启动
     ============================================================ */

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (!/^https?:$/.test(window.location.protocol)) return;
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js?v=20261230g").catch(function () {
        /* 离线缓存不是必需功能，失败也不影响页面。 */
      });
    });
  }

  function init() {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    window.scrollTo(0, 0);

    // 有一封示例信时，用第一封信的火漆字作为封面印章。
    var firstNode = NODES[0] || {};
    if (firstNode.letter) {
      var coverSeal = sealTextFor(firstNode);
      $$("[data-seal-text]").forEach(function (node) {
        node.textContent = coverSeal;
      });
    }

    state.layoutHorizontal = !!HORIZONTAL_QUERY.matches;
    els.body.classList.toggle("layout-horizontal", state.layoutHorizontal);
    document.documentElement.classList.toggle("layout-horizontal", state.layoutHorizontal);

    populateStaticCopy();
    renderTimeline();
    updateEnding();
    buildAmbientMotes();
    buildRoomSnow();
    musicPrepare();
    bindStaticEvents();
    bindGestures();
    bindTactileFeedback();
    startNewYearCountdown();
    syncBodyLock();
    syncInert();
    registerServiceWorker();

    if (els.cover) els.cover.hidden = false;
    if (els.timeline) {
      els.timeline.setAttribute("tabindex", "-1");
    }
    if (els.finale) {
      els.finale.setAttribute("tabindex", "-1");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
