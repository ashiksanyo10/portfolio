// =============================================================================
// STAMP ENGINE — procedural SVG stamp generator.
// Deterministic: same businessId always produces the same stamp.
// Public API on window.StampEngine.
// =============================================================================
(function () {

  // ---------------------------------------------------------------------------
  // Color palette — real ink, not neon.
  // ---------------------------------------------------------------------------
  const INKS = {
    burgundy:      "#6a1b1e",
    forest:        "#234a2a",
    navy:          "#172a54",
    oxblood:       "#4b1516",
    teal:          "#124a52",
    ochre:         "#7f5a13",
    "deep-violet": "#3a1a4a",
    brick:         "#7c3524",
    indigo:        "#1c2a5e",
    black:         "#1a1614",
  };
  const INK_KEYS = Object.keys(INKS);

  // ---------------------------------------------------------------------------
  // Shape registry
  // ---------------------------------------------------------------------------
  const SHAPES = [
    "circle", "oval", "rounded-rect", "shield",
    "hexagon", "octagon", "ticket", "emblem",
  ];

  // ---------------------------------------------------------------------------
  // Icon library — every icon draws centred at (0,0), with a bounding radius
  // of ~18. Colours use currentColor so the ink filter can transform them.
  // ---------------------------------------------------------------------------
  const ICONS = {
    // BAR / NIGHTLIFE
    moon:      `<path d="M-6 -14 A 14 14 0 1 0 6 14 A 10 10 0 1 1 -6 -14 Z" fill="currentColor"/><circle cx="8" cy="-8" r="2" fill="currentColor"/><circle cx="12" cy="0" r="1.4" fill="currentColor"/>`,
    star:      `<path d="M0 -16 L4.2 -4.9 L15.6 -4.9 L6.5 2 L10 13 L0 6.2 L-10 13 L-6.5 2 L-15.6 -4.9 L-4.2 -4.9 Z" fill="currentColor"/>`,
    glass:     `<path d="M-10 -12 L10 -12 L6 4 A6 6 0 0 1 -6 4 Z" fill="currentColor"/><line x1="0" y1="4" x2="0" y2="14" stroke="currentColor" stroke-width="2"/><line x1="-6" y1="14" x2="6" y2="14" stroke="currentColor" stroke-width="2"/>`,

    // CAFE
    cup:       `<path d="M-14 -10 h20 v14 a6 6 0 0 1 -6 6 h-8 a6 6 0 0 1 -6 -6 z" fill="currentColor"/><path d="M6 -6 h6 a5 5 0 0 1 0 10 h-4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M-8 -18 v4 M-2 -18 v4 M4 -18 v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
    bean:      `<path d="M-10 -10 C -6 -18, 12 -12, 14 -2 C 16 8, 6 16, -4 12 C -14 8, -14 -2, -10 -10 Z" fill="currentColor"/><path d="M-4 -6 C 2 -2, 6 4, 4 10" fill="none" stroke="#efe6cd" stroke-width="1.6"/>`,
    steam:     `<path d="M-8 8 h16 v6 a4 4 0 0 1 -4 4 h-8 a4 4 0 0 1 -4 -4 z" fill="currentColor"/><path d="M-4 -10 c 0 4, 4 4, 4 8 M4 -14 c 0 4, -4 4, -4 8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,

    // RESTAURANT
    fork:      `<path d="M-2 -14 v10 M-6 -14 v10 M2 -14 v10 M6 -14 v10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M-8 -4 h16 v4 a2 2 0 0 1 -2 2 h-4 v10 a2 2 0 0 1 -4 0 v-10 h-4 a2 2 0 0 1 -2 -2 z" fill="currentColor"/>`,
    plate:     `<circle cx="0" cy="0" r="14" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="0" cy="0" r="7" fill="currentColor"/>`,
    flame:     `<path d="M0 -16 c 4 6 8 8 8 14 a 8 8 0 0 1 -16 0 c 0 -4 4 -6 4 -10 c 2 4 4 4 4 -4 Z" fill="currentColor"/>`,

    // HOTEL
    bed:       `<path d="M-14 -2 h28 v10 h-4 v4 h-2 v-4 h-16 v4 h-2 v-4 h-4 z" fill="currentColor"/><rect x="-10" y="-8" width="8" height="6" rx="1" fill="currentColor"/>`,
    key:       `<circle cx="-8" cy="0" r="6" fill="none" stroke="currentColor" stroke-width="2"/><line x1="-2" y1="0" x2="14" y2="0" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><line x1="8" y1="0" x2="8" y2="6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><line x1="12" y1="0" x2="12" y2="4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
    building:  `<path d="M-10 12 h20 v-24 h-20 z M -6 -8 h4 v4 h-4 z M 2 -8 h4 v4 h-4 z M -6 -0 h4 v4 h-4 z M 2 0 h4 v4 h-4 z" fill="currentColor"/>`,

    // MUSIC
    note:      `<path d="M-4 -14 L14 -18 L14 4 A5 5 0 1 1 8 -1 L8 -12 L-4 -8 L-4 8 A5 5 0 1 1 -10 3 Z" fill="currentColor"/>`,
    waveform:  `<path d="M-14 0 v-6 M-10 0 v-10 M-6 0 v-4 M-2 0 v-14 M2 0 v-8 M6 0 v-12 M10 0 v-4 M14 0 v-10 M-14 0 v6 M-10 0 v10 M-6 0 v4 M-2 0 v14 M2 0 v8 M6 0 v12 M10 0 v4 M14 0 v10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
    speaker:   `<path d="M-4 -8 L 4 -14 v28 L -4 8 h-6 a2 2 0 0 1 -2 -2 v-12 a2 2 0 0 1 2 -2 z" fill="currentColor"/><path d="M8 -6 c 4 4 4 8 0 12" fill="none" stroke="currentColor" stroke-width="1.6"/>`,

    // EXPERIENCE
    spark:     `<path d="M0 -16 L2 -4 L14 -2 L2 0 L4 12 L-2 2 L-14 6 L-2 -2 L-4 -12 Z" fill="currentColor"/>`,
    eye:       `<path d="M-16 0 c 6 -10 26 -10 32 0 c -6 10 -26 10 -32 0 Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="0" cy="0" r="4" fill="currentColor"/>`,
    "ticket-icon":`<rect x="-14" y="-8" width="28" height="16" rx="3" fill="currentColor"/><circle cx="-14" cy="0" r="2" fill="#efe6cd"/><circle cx="14" cy="0" r="2" fill="#efe6cd"/>`,

    // SHOPPING
    bag:       `<path d="M-10 -6 h20 v18 a2 2 0 0 1 -2 2 h-16 a2 2 0 0 1 -2 -2 z" fill="currentColor"/><path d="M-6 -6 v-4 a6 6 0 0 1 12 0 v4" fill="none" stroke="currentColor" stroke-width="2"/>`,
    tag:       `<path d="M-14 -8 h12 l16 16 -12 12 -16 -16 z" fill="currentColor"/><circle cx="-8" cy="-2" r="2" fill="#efe6cd"/>`,

    // TRAVEL
    compass:   `<circle cx="0" cy="0" r="14" fill="none" stroke="currentColor" stroke-width="2"/><path d="M0 -12 L4 0 L0 12 L-4 0 Z" fill="currentColor"/><circle cx="0" cy="0" r="1.4" fill="currentColor"/>`,
    mountain:  `<path d="M-14 10 L -4 -8 L 2 0 L 8 -12 L 16 10 Z" fill="currentColor"/><path d="M-8 4 L -4 0 L 0 4" fill="none" stroke="#efe6cd" stroke-width="1.4"/>`,
    plane:     `<path d="M-14 2 L 12 -8 L 14 -6 L 6 4 L 12 12 L 8 12 L 0 8 L -4 12 L -8 10 L -6 4 L -12 4 Z" fill="currentColor"/>`,

    // FALLBACK
    "geo-mark":`<path d="M0 -14 c -6 0 -10 4 -10 10 c 0 8 10 18 10 18 s 10 -10 10 -18 c 0 -6 -4 -10 -10 -10 z" fill="currentColor"/><circle cx="0" cy="-4" r="3" fill="#efe6cd"/>`,
  };

  const CATEGORY_DEFAULTS = {
    bar:        { shapes: ["circle","oval","emblem"],           inks: ["burgundy","oxblood","deep-violet","indigo"], icons: ["moon","star","glass"] },
    cafe:       { shapes: ["circle","ticket","rounded-rect"],   inks: ["brick","ochre","forest","burgundy"],         icons: ["cup","bean","steam"] },
    hotel:      { shapes: ["shield","emblem","octagon"],        inks: ["navy","forest","oxblood","indigo"],          icons: ["bed","key","building"] },
    restaurant: { shapes: ["circle","shield","hexagon"],        inks: ["forest","brick","burgundy","ochre"],         icons: ["fork","plate","flame"] },
    music:      { shapes: ["ticket","rounded-rect","hexagon"],  inks: ["deep-violet","indigo","black","navy"],       icons: ["note","waveform","speaker"] },
    experience: { shapes: ["emblem","hexagon","octagon"],       inks: ["ochre","teal","forest","burgundy"],          icons: ["spark","eye","ticket-icon"] },
    shopping:   { shapes: ["rounded-rect","ticket","hexagon"],  inks: ["teal","ochre","brick","indigo"],             icons: ["bag","tag"] },
    travel:     { shapes: ["oval","emblem","hexagon"],          inks: ["indigo","navy","teal","forest"],             icons: ["compass","mountain","plane"] },
  };

  // ---------------------------------------------------------------------------
  // City abstractions (short code + optional coordinate string)
  // ---------------------------------------------------------------------------
  const CITY_MOTIFS = {
    BENGALURU:  { code: "BLR", coord: "12.97°N · 77.59°E" },
    MUMBAI:     { code: "BOM", coord: "19.07°N · 72.87°E" },
    DELHI:      { code: "DEL", coord: "28.61°N · 77.20°E" },
    CHENNAI:    { code: "MAA", coord: "13.08°N · 80.27°E" },
    KOLKATA:    { code: "CCU", coord: "22.57°N · 88.36°E" },
    HYDERABAD:  { code: "HYD", coord: "17.38°N · 78.48°E" },
    PUNE:       { code: "PNQ", coord: "18.51°N · 73.85°E" },
    GOA:        { code: "GOI", coord: "15.29°N · 74.12°E" },
    KODAGU:     { code: "MDK", coord: "12.42°N · 75.74°E" },
    TOKYO:      { code: "TYO", coord: "35.68°N · 139.69°E" },
    PARIS:      { code: "PAR", coord: "48.85°N · 2.35°E" },
    LONDON:     { code: "LON", coord: "51.50°N · 0.12°W" },
    NEWYORK:    { code: "NYC", coord: "40.71°N · 74.00°W" },
  };
  function motifFor(cityName) {
    if (!cityName) return { code: "—", coord: "" };
    const key = cityName.toUpperCase().replace(/[^A-Z]/g, "");
    return CITY_MOTIFS[key] || { code: (cityName || "").slice(0, 3).toUpperCase(), coord: "" };
  }

  // ---------------------------------------------------------------------------
  // Deterministic RNG (mulberry32 with FNV-1a seed)
  // ---------------------------------------------------------------------------
  function fnv(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function mulberry(seed) {
    let s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

  // ---------------------------------------------------------------------------
  // Config resolution — fills in defaults deterministically from id.
  // ---------------------------------------------------------------------------
  function resolveConfig(input) {
    const cfg = Object.assign({
      id: "anon",
      name: "UNTITLED",
      category: "bar",
      city: "BENGALURU",
      year: 2026,
      shape: "auto",
      ink: "auto",
      icon: "auto",
      border: "double",     // single | double | dashed | distressed
      style: "postal",      // postal | official | vintage | modern | industrial
      texture: 0.6,         // 0..1
      distress: 0.35,       // 0..1
      rotation: "auto",     // auto | number in degrees
      showCoords: true,
    }, input || {});

    const seed = fnv(cfg.id + "|" + cfg.name);
    const rng = mulberry(seed);
    const cat = CATEGORY_DEFAULTS[cfg.category] || CATEGORY_DEFAULTS.bar;

    if (cfg.shape === "auto") cfg.shape = pick(rng, cat.shapes);
    if (cfg.ink   === "auto") cfg.ink   = pick(rng, cat.inks);
    if (cfg.icon  === "auto") cfg.icon  = pick(rng, cat.icons);

    cfg._rng = rng;
    cfg._seed = seed;
    cfg._motif = motifFor(cfg.city);
    cfg._color = INKS[cfg.ink] || INKS.burgundy;
    if (cfg.rotation === "auto") {
      cfg._rotation = ((seed % 700) / 100) - 3.5; // -3.5° … +3.5°
    } else {
      cfg._rotation = Number(cfg.rotation) || 0;
    }
    return cfg;
  }

  // ---------------------------------------------------------------------------
  // SHARED SVG BUILDERS
  // ---------------------------------------------------------------------------
  function iconSVG(key, size = 22) {
    const p = ICONS[key] || ICONS["geo-mark"];
    // g centred at (0,0), scaled if size differs from base ~22
    const scale = size / 22;
    return `<g transform="scale(${scale})">${p}</g>`;
  }

  function borderAttrsFor(border) {
    switch (border) {
      case "dashed":      return { dasharray: "4 3", width: 1.6, extra: null };
      case "single":      return { dasharray: "",    width: 2.2, extra: null };
      case "double":      return { dasharray: "",    width: 2.4, extra: "inner-thin" };
      case "distressed":  return { dasharray: "6 2 2 3 3 4", width: 1.6, extra: "inner-thin" };
      default:            return { dasharray: "",    width: 2.2, extra: null };
    }
  }

  // Ink filter — one filter definition per stamp so seed varies
  function inkDefs(seed) {
    const base = 0.75 + ((seed % 100) / 400); // 0.75 – 1.0
    const disp = 0.9 + ((seed % 60) / 40);    // 0.9 – 2.4
    return `
      <filter id="ink-${seed}" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="${base.toFixed(3)}" numOctaves="2" seed="${seed % 100}"/>
        <feDisplacementMap in="SourceGraphic" scale="${disp.toFixed(2)}"/>
      </filter>
      <filter id="bleed-${seed}" x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur stdDeviation="0.35"/>
      </filter>
    `;
  }

  // Missing-ink spots — paper-colored blobs that break up the ink
  function distressSpots(seed, distress, w, h) {
    if (distress <= 0) return "";
    const count = Math.round(distress * 10);
    const rng = mulberry(seed ^ 0xdeadbeef);
    let out = "";
    for (let i = 0; i < count; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const r = 0.8 + rng() * 2.5;
      out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`;
    }
    return `<g fill="var(--paper, #efe6cd)" opacity="${(0.4 + distress * 0.3).toFixed(2)}">${out}</g>`;
  }

  // Auto-fit text — shrink font until it fits target width. We can't measure
  // in SVG-only, so we approximate character advance width.
  function fitFont(text, maxWidth, base, min = 9) {
    const advance = 0.6;
    let size = base;
    while (size > min && text.length * size * advance > maxWidth) size -= 1;
    return size;
  }

  // ---------------------------------------------------------------------------
  // SHAPE RENDERERS
  // Each returns { svg: inner SVG, w, h } — the caller wraps in <svg> with viewBox.
  // ---------------------------------------------------------------------------

  // ---------- CIRCLE ----------
  function renderCircle(cfg) {
    const w = 200, h = 200, cx = 100, cy = 100;
    const border = borderAttrsFor(cfg.border);
    const nameSize = fitFont(cfg.name, 140, 14, 10);
    const uid = cfg._seed;
    const nameArcId = `atop-${uid}`;
    const cityArcId = `abot-${uid}`;

    return { w, h, svg: `
      <g filter="url(#ink-${uid})" style="color: ${cfg._color}">
        <circle cx="${cx}" cy="${cy}" r="86" fill="none" stroke="currentColor" stroke-width="${border.width}" stroke-dasharray="${border.dasharray}" opacity="0.94"/>
        ${border.extra === "inner-thin" ? `<circle cx="${cx}" cy="${cy}" r="78" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.55"/>` : ""}
        <circle cx="${cx}" cy="${cy}" r="58" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.88"/>

        <path id="${nameArcId}" d="M 32 100 A 68 68 0 0 1 168 100" fill="none"/>
        <text font-family="Geist" font-weight="700" font-size="${nameSize}" letter-spacing="3" fill="currentColor" opacity="0.96">
          <textPath href="#${nameArcId}" startOffset="50%" text-anchor="middle">${escapeText(cfg.name)}</textPath>
        </text>

        <path id="${cityArcId}" d="M 32 100 A 68 68 0 0 0 168 100" fill="none"/>
        <text font-family="Geist Mono" font-weight="500" font-size="9" letter-spacing="3.5" fill="currentColor" opacity="0.85">
          <textPath href="#${cityArcId}" startOffset="50%" text-anchor="middle">· ${escapeText(cfg.city)} ·</textPath>
        </text>

        <g transform="translate(${cx} ${cy - 8})">${iconSVG(cfg.icon, 24)}</g>
        <text x="${cx}" y="${cy + 24}" text-anchor="middle" font-family="Geist Mono" font-weight="600" font-size="10" letter-spacing="3.5" fill="currentColor" opacity="0.9">
          ${escapeText(cfg.category.toUpperCase())} · ${cfg.year}
        </text>
        <circle cx="${cx - 22}" cy="${cy + 36}" r="1.1" fill="currentColor" opacity="0.6"/>
        <circle cx="${cx}"      cy="${cy + 36}" r="1.1" fill="currentColor" opacity="0.6"/>
        <circle cx="${cx + 22}" cy="${cy + 36}" r="1.1" fill="currentColor" opacity="0.6"/>
      </g>
      ${distressSpots(uid, cfg.distress, w, h)}
    `};
  }

  // ---------- OVAL ----------
  function renderOval(cfg) {
    const w = 240, h = 160, cx = 120, cy = 80;
    const border = borderAttrsFor(cfg.border);
    const uid = cfg._seed;
    const nameSize = fitFont(cfg.name, 180, 14, 10);
    return { w, h, svg: `
      <g filter="url(#ink-${uid})" style="color: ${cfg._color}">
        <ellipse cx="${cx}" cy="${cy}" rx="106" ry="66" fill="none" stroke="currentColor" stroke-width="${border.width}" stroke-dasharray="${border.dasharray}" opacity="0.94"/>
        ${border.extra === "inner-thin" ? `<ellipse cx="${cx}" cy="${cy}" rx="98" ry="58" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.55"/>` : ""}
        <path id="o-top-${uid}" d="M 30 80 A 90 62 0 0 1 210 80" fill="none"/>
        <text font-family="Geist" font-weight="700" font-size="${nameSize}" letter-spacing="4" fill="currentColor" opacity="0.96">
          <textPath href="#o-top-${uid}" startOffset="50%" text-anchor="middle">${escapeText(cfg.name)}</textPath>
        </text>
        <path id="o-bot-${uid}" d="M 30 80 A 90 62 0 0 0 210 80" fill="none"/>
        <text font-family="Geist Mono" font-weight="500" font-size="9" letter-spacing="4" fill="currentColor" opacity="0.85">
          <textPath href="#o-bot-${uid}" startOffset="50%" text-anchor="middle">· ${escapeText(cfg.city)} · ${cfg.year} ·</textPath>
        </text>
        <g transform="translate(${cx} ${cy})">${iconSVG(cfg.icon, 26)}</g>
      </g>
      ${distressSpots(uid, cfg.distress, w, h)}
    `};
  }

  // ---------- ROUNDED RECT ----------
  function renderRoundedRect(cfg) {
    const w = 260, h = 140;
    const border = borderAttrsFor(cfg.border);
    const uid = cfg._seed;
    const nameSize = fitFont(cfg.name, 200, 18, 11);
    return { w, h, svg: `
      <g filter="url(#ink-${uid})" style="color: ${cfg._color}">
        <rect x="10" y="10" width="${w - 20}" height="${h - 20}" rx="10" ry="10"
              fill="none" stroke="currentColor" stroke-width="${border.width}" stroke-dasharray="${border.dasharray}" opacity="0.94"/>
        ${border.extra === "inner-thin" ? `<rect x="18" y="18" width="${w - 36}" height="${h - 36}" rx="6" ry="6" fill="none" stroke="currentColor" stroke-width="0.8" stroke-dasharray="2 3" opacity="0.5"/>` : ""}
        <g transform="translate(38 ${h/2})">${iconSVG(cfg.icon, 22)}</g>
        <text x="70" y="${h/2 - 6}" font-family="Geist" font-weight="700" font-size="${nameSize}" letter-spacing="2" fill="currentColor" opacity="0.95">${escapeText(cfg.name)}</text>
        <text x="70" y="${h/2 + 12}" font-family="Geist Mono" font-weight="500" font-size="10" letter-spacing="3" fill="currentColor" opacity="0.75">${escapeText(cfg.category.toUpperCase())} · ${escapeText(cfg._motif.code)} · ${cfg.year}</text>
        <line x1="70" y1="${h/2 + 22}" x2="${w - 40}" y2="${h/2 + 22}" stroke="currentColor" stroke-width="0.6" opacity="0.4"/>
      </g>
      ${distressSpots(uid, cfg.distress, w, h)}
    `};
  }

  // ---------- SHIELD ----------
  function renderShield(cfg) {
    const w = 200, h = 240;
    const border = borderAttrsFor(cfg.border);
    const uid = cfg._seed;
    const path = "M 40 24 L 160 24 Q 178 24 178 42 L 178 130 Q 178 168 100 218 Q 22 168 22 130 L 22 42 Q 22 24 40 24 Z";
    const innerPath = "M 46 34 L 154 34 Q 168 34 168 48 L 168 128 Q 168 158 100 204 Q 32 158 32 128 L 32 48 Q 32 34 46 34 Z";
    const nameSize = fitFont(cfg.name, 140, 14, 10);
    return { w, h, svg: `
      <g filter="url(#ink-${uid})" style="color: ${cfg._color}">
        <path d="${path}" fill="none" stroke="currentColor" stroke-width="${border.width}" stroke-dasharray="${border.dasharray}" opacity="0.94"/>
        ${border.extra === "inner-thin" ? `<path d="${innerPath}" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.55"/>` : ""}

        <g transform="translate(100 78)">${iconSVG(cfg.icon, 26)}</g>
        <line x1="55" y1="106" x2="145" y2="106" stroke="currentColor" stroke-width="0.9" opacity="0.5"/>

        <text x="100" y="128" text-anchor="middle" font-family="Geist" font-weight="700" font-size="${nameSize}" letter-spacing="2" fill="currentColor" opacity="0.96">${escapeText(cfg.name)}</text>
        <text x="100" y="148" text-anchor="middle" font-family="Geist Mono" font-weight="500" font-size="9.5" letter-spacing="4" fill="currentColor" opacity="0.75">${escapeText(cfg.city)}</text>
        <line x1="70" y1="158" x2="130" y2="158" stroke="currentColor" stroke-width="0.6" opacity="0.5"/>
        <text x="100" y="176" text-anchor="middle" font-family="Geist Mono" font-weight="600" font-size="11" letter-spacing="4" fill="currentColor" opacity="0.9">${escapeText(cfg.category.toUpperCase())}</text>
        <text x="100" y="196" text-anchor="middle" font-family="Geist Mono" font-weight="500" font-size="10" letter-spacing="3.5" fill="currentColor" opacity="0.7">EST. ${cfg.year}</text>
      </g>
      ${distressSpots(uid, cfg.distress, w, h)}
    `};
  }

  // ---------- HEXAGON ----------
  function renderHexagon(cfg) {
    const w = 220, h = 220, cx = 110, cy = 110;
    const border = borderAttrsFor(cfg.border);
    const uid = cfg._seed;
    const outer = hexPath(cx, cy, 100);
    const inner = hexPath(cx, cy, 88);
    const nameSize = fitFont(cfg.name, 150, 14, 10);
    return { w, h, svg: `
      <g filter="url(#ink-${uid})" style="color: ${cfg._color}">
        <polygon points="${outer}" fill="none" stroke="currentColor" stroke-width="${border.width}" stroke-dasharray="${border.dasharray}" opacity="0.94"/>
        ${border.extra === "inner-thin" ? `<polygon points="${inner}" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.55"/>` : ""}
        <g transform="translate(${cx} ${cy - 22})">${iconSVG(cfg.icon, 22)}</g>
        <text x="${cx}" y="${cy + 12}" text-anchor="middle" font-family="Geist" font-weight="700" font-size="${nameSize}" letter-spacing="2" fill="currentColor" opacity="0.96">${escapeText(cfg.name)}</text>
        <line x1="${cx - 30}" y1="${cy + 22}" x2="${cx + 30}" y2="${cy + 22}" stroke="currentColor" stroke-width="0.6" opacity="0.5"/>
        <text x="${cx}" y="${cy + 38}" text-anchor="middle" font-family="Geist Mono" font-weight="500" font-size="9.5" letter-spacing="3.5" fill="currentColor" opacity="0.75">${escapeText(cfg.city)}</text>
        <text x="${cx}" y="${cy + 54}" text-anchor="middle" font-family="Geist Mono" font-weight="600" font-size="10" letter-spacing="3.5" fill="currentColor" opacity="0.85">${escapeText(cfg.category.toUpperCase())} · ${cfg.year}</text>
      </g>
      ${distressSpots(uid, cfg.distress, w, h)}
    `};
  }

  // ---------- OCTAGON ----------
  function renderOctagon(cfg) {
    const w = 220, h = 220, cx = 110, cy = 110;
    const border = borderAttrsFor(cfg.border);
    const uid = cfg._seed;
    const outer = octPath(cx, cy, 100);
    const inner = octPath(cx, cy, 88);
    const nameArcId = `oc-top-${uid}`;
    const nameSize = fitFont(cfg.name, 140, 13, 10);
    return { w, h, svg: `
      <g filter="url(#ink-${uid})" style="color: ${cfg._color}">
        <polygon points="${outer}" fill="none" stroke="currentColor" stroke-width="${border.width}" stroke-dasharray="${border.dasharray}" opacity="0.94"/>
        ${border.extra === "inner-thin" ? `<polygon points="${inner}" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.55"/>` : ""}
        <path id="${nameArcId}" d="M 30 110 A 80 80 0 0 1 190 110" fill="none"/>
        <text font-family="Geist" font-weight="700" font-size="${nameSize}" letter-spacing="3" fill="currentColor" opacity="0.96">
          <textPath href="#${nameArcId}" startOffset="50%" text-anchor="middle">${escapeText(cfg.name)}</textPath>
        </text>
        <g transform="translate(${cx} ${cy - 4})">${iconSVG(cfg.icon, 24)}</g>
        <text x="${cx}" y="${cy + 30}" text-anchor="middle" font-family="Geist Mono" font-weight="600" font-size="10" letter-spacing="3.5" fill="currentColor" opacity="0.86">${escapeText(cfg.category.toUpperCase())} · ${cfg.year}</text>
        <text x="${cx}" y="${cy + 50}" text-anchor="middle" font-family="Geist Mono" font-weight="500" font-size="9" letter-spacing="4" fill="currentColor" opacity="0.7">· ${escapeText(cfg.city)} ·</text>
      </g>
      ${distressSpots(uid, cfg.distress, w, h)}
    `};
  }

  // ---------- TICKET ----------
  function renderTicket(cfg) {
    const w = 300, h = 130;
    const border = borderAttrsFor(cfg.border);
    const uid = cfg._seed;
    const nameSize = fitFont(cfg.name, 180, 20, 12);
    // ticket path with semicircular side cutouts at vertical center
    const p = "M 14 10 L 130 10 A 8 8 0 0 1 130 26 L 130 104 A 8 8 0 0 1 130 120 L 286 120 A 4 4 0 0 0 290 116 L 290 14 A 4 4 0 0 0 286 10 Z";
    return { w, h, svg: `
      <g filter="url(#ink-${uid})" style="color: ${cfg._color}">
        <rect x="10" y="10" width="${w-20}" height="${h-20}" rx="6" ry="6"
              fill="none" stroke="currentColor" stroke-width="${border.width}" stroke-dasharray="${border.dasharray}" opacity="0.94"/>
        <line x1="120" y1="20" x2="120" y2="${h-20}" stroke="currentColor" stroke-width="1" stroke-dasharray="3 3" opacity="0.7"/>
        <!-- perforation notches -->
        <circle cx="120" cy="10" r="4" fill="var(--paper, #efe6cd)"/>
        <circle cx="120" cy="${h-10}" r="4" fill="var(--paper, #efe6cd)"/>

        <!-- Stub (left) -->
        <g transform="translate(65 ${h/2 - 6})">${iconSVG(cfg.icon, 26)}</g>
        <text x="65" y="${h/2 + 24}" text-anchor="middle" font-family="Geist Mono" font-weight="600" font-size="10" letter-spacing="3" fill="currentColor" opacity="0.85">${escapeText(cfg._motif.code)}</text>

        <!-- Body (right) -->
        <text x="140" y="${h/2 - 12}" font-family="Geist" font-weight="700" font-size="${nameSize}" letter-spacing="2" fill="currentColor" opacity="0.96">${escapeText(cfg.name)}</text>
        <text x="140" y="${h/2 + 8}" font-family="Geist Mono" font-weight="500" font-size="10" letter-spacing="3" fill="currentColor" opacity="0.72">${escapeText(cfg.city)}</text>
        <line x1="140" y1="${h/2 + 16}" x2="${w-30}" y2="${h/2 + 16}" stroke="currentColor" stroke-width="0.6" opacity="0.4"/>
        <text x="140" y="${h/2 + 32}" font-family="Geist Mono" font-weight="600" font-size="10" letter-spacing="3.5" fill="currentColor" opacity="0.9">${escapeText(cfg.category.toUpperCase())} · ${cfg.year}</text>
      </g>
      ${distressSpots(uid, cfg.distress, w, h)}
    `};
  }

  // ---------- EMBLEM (starburst) ----------
  function renderEmblem(cfg) {
    const w = 220, h = 220, cx = 110, cy = 110;
    const border = borderAttrsFor(cfg.border);
    const uid = cfg._seed;
    const burst = burstPath(cx, cy, 100, 80, 24);
    const nameArcId = `em-top-${uid}`;
    const nameSize = fitFont(cfg.name, 130, 13, 10);
    return { w, h, svg: `
      <g filter="url(#ink-${uid})" style="color: ${cfg._color}">
        <path d="${burst}" fill="none" stroke="currentColor" stroke-width="${border.width * 0.9}" opacity="0.88"/>
        <circle cx="${cx}" cy="${cy}" r="74" fill="none" stroke="currentColor" stroke-width="${border.width}" opacity="0.94"/>
        ${border.extra === "inner-thin" ? `<circle cx="${cx}" cy="${cy}" r="66" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.55"/>` : ""}
        <path id="${nameArcId}" d="M 44 110 A 66 66 0 0 1 176 110" fill="none"/>
        <text font-family="Geist" font-weight="700" font-size="${nameSize}" letter-spacing="3" fill="currentColor" opacity="0.96">
          <textPath href="#${nameArcId}" startOffset="50%" text-anchor="middle">${escapeText(cfg.name)}</textPath>
        </text>
        <g transform="translate(${cx} ${cy - 2})">${iconSVG(cfg.icon, 26)}</g>
        <text x="${cx}" y="${cy + 34}" text-anchor="middle" font-family="Geist Mono" font-weight="600" font-size="10" letter-spacing="3.5" fill="currentColor" opacity="0.86">${escapeText(cfg.category.toUpperCase())} · ${cfg.year}</text>
        <text x="${cx}" y="${cy + 52}" text-anchor="middle" font-family="Geist Mono" font-weight="500" font-size="9" letter-spacing="3.5" fill="currentColor" opacity="0.72">· ${escapeText(cfg.city)} ·</text>
      </g>
      ${distressSpots(uid, cfg.distress, w, h)}
    `};
  }

  // ---------------------------------------------------------------------------
  // Path helpers
  // ---------------------------------------------------------------------------
  function hexPath(cx, cy, r) {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
    }
    return pts.join(" ");
  }
  function octPath(cx, cy, r) {
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i - Math.PI / 8 - Math.PI / 2;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
    }
    return pts.join(" ");
  }
  function burstPath(cx, cy, rOut, rIn, points) {
    let d = "";
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? rOut : rIn;
      const a = (Math.PI * i) / points - Math.PI / 2;
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      d += (i === 0 ? "M " : " L ") + x.toFixed(1) + " " + y.toFixed(1);
    }
    return d + " Z";
  }

  function escapeText(s) {
    return String(s || "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // ---------------------------------------------------------------------------
  // Renderer dispatcher
  // ---------------------------------------------------------------------------
  const RENDERERS = {
    "circle":       renderCircle,
    "oval":         renderOval,
    "rounded-rect": renderRoundedRect,
    "shield":       renderShield,
    "hexagon":      renderHexagon,
    "octagon":      renderOctagon,
    "ticket":       renderTicket,
    "emblem":       renderEmblem,
  };

  function render(input) {
    const cfg = resolveConfig(input);
    const renderer = RENDERERS[cfg.shape] || renderCircle;
    const { svg, w, h } = renderer(cfg);
    const uid = cfg._seed;
    return `
      <svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet"
           style="transform: rotate(${cfg._rotation.toFixed(2)}deg); overflow: visible">
        <defs>${inkDefs(uid)}</defs>
        ${svg}
      </svg>
    `;
  }

  // Randomize — returns a new config with shape/ink/icon/border shuffled but
  // sensible for the category.
  function randomize(input, entropy) {
    const cfg = Object.assign({}, input);
    const seed = fnv((cfg.id || "x") + "|" + (entropy || Math.random().toString(36).slice(2, 8)));
    const rng = mulberry(seed);
    const cat = CATEGORY_DEFAULTS[cfg.category] || CATEGORY_DEFAULTS.bar;
    cfg.shape = pick(rng, cat.shapes);
    cfg.ink   = pick(rng, cat.inks);
    cfg.icon  = pick(rng, cat.icons);
    cfg.border = pick(rng, ["single", "double", "dashed", "distressed"]);
    cfg.distress = 0.15 + rng() * 0.5;
    return cfg;
  }

  window.StampEngine = {
    render,
    resolveConfig,
    randomize,
    INKS,
    INK_KEYS,
    SHAPES,
    ICONS,
    ICON_KEYS: Object.keys(ICONS),
    CATEGORY_DEFAULTS,
    CATEGORIES: Object.keys(CATEGORY_DEFAULTS),
  };
})();
