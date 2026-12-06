// =============================================================================
// DIGITAL PASSPORT — Phase 1 + Explorer
// Region-based stamps via browser geolocation + free reverse geocoding.
// No venue cooperation required.
// =============================================================================

// -----------------------------------------------------------------------------
// Sample venue stamps (Phase 1 preview data)
// -----------------------------------------------------------------------------
const SAMPLE_STAMPS = [
  { name: "THE ROOFTOP", city: "BENGALURU",   cat: "BAR",   year: 2026, ink: "burgundy", icon: "skyline", serial: "004821" },
  { name: "CAFE NARA",   city: "INDIRANAGAR", cat: "CAFE",  year: 2026, ink: "brick",    icon: "cup",     serial: "004822" },
  { name: "BOOMERANG",   city: "KORAMANGALA", cat: "BAR",   year: 2026, ink: "navy",     icon: "moon",    serial: "004823" },
  { name: "MIRAGE LIVE", city: "BENGALURU",   cat: "MUSIC", year: 2026, ink: "forest",   icon: "note",    serial: "004824" },
];

const INK = {
  burgundy: "#6a1b1e",
  forest:   "#234a2a",
  navy:     "#172a54",
  oxblood:  "#4b1516",
  teal:     "#124a52",
  ochre:    "#7f5a13",
  brick:    "#7c3524",
  black:    "#1a1614",
};

const ICONS = {
  skyline: `<path d="M-22 8 L-22 -6 L-14 -6 L-14 -14 L-6 -14 L-6 -2 L4 -2 L4 -18 L12 -18 L12 -2 L22 -2 L22 8 Z" fill="currentColor"/><line x1="-22" y1="10" x2="22" y2="10" stroke="currentColor" stroke-width="1.4"/>`,
  cup:     `<path d="M-14 -10 h20 v14 a6 6 0 0 1 -6 6 h-8 a6 6 0 0 1 -6 -6 z" fill="currentColor"/><path d="M6 -6 h6 a5 5 0 0 1 0 10 h-4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M-8 -18 v4 M-2 -18 v4 M4 -18 v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  moon:    `<path d="M-6 -14 A 14 14 0 1 0 6 14 A 10 10 0 1 1 -6 -14 Z" fill="currentColor"/><circle cx="8" cy="-8" r="2" fill="currentColor"/><circle cx="12" cy="0" r="1.4" fill="currentColor"/>`,
  note:    `<path d="M-6 -14 L14 -18 L14 4 A5 5 0 1 1 8 -1 L8 -12 L-6 -8 L-6 8 A5 5 0 1 1 -12 3 Z" fill="currentColor"/>`,
};

// -----------------------------------------------------------------------------
// Utilities
// -----------------------------------------------------------------------------
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < String(str).length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function clip(s, n) { s = String(s || ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; }
function pickInkForKey(key, palette = ["burgundy", "navy", "forest", "brick", "teal", "ochre", "oxblood"]) {
  return palette[hash(key) % palette.length];
}
function short(s, n = 3) { return String(s || "").replace(/[^A-Za-z]/g, "").slice(0, n).toUpperCase(); }
function fmtDate(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const months = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  return `${String(d.getDate()).padStart(2,"0")} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

// -----------------------------------------------------------------------------
// Chrome date
// -----------------------------------------------------------------------------
(function fillDate() {
  const el = document.getElementById("chrome-date");
  if (!el) return;
  const d = new Date();
  const days = ["SUN","MON","TUE","WED","THU","FRI","SAT"];
  const months = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  el.textContent = `${days[d.getDay()]} · ${String(d.getDate()).padStart(2,"0")} ${months[d.getMonth()]} ${d.getFullYear()}`;
})();

// =============================================================================
// VENUE STAMP RENDERER (existing style)
// =============================================================================
function venueStampSVG(s) {
  const color = INK[s.ink] || INK.burgundy;
  const icon = ICONS[s.icon] || ICONS.skyline;
  const rot = ((hash(s.serial) % 700) - 350) / 100;
  return `
    <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet"
         style="transform: rotate(${rot}deg); color:${color}">
      <g filter="url(#ink-imperfect)">
        <circle cx="100" cy="100" r="86" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.94"/>
        <circle cx="100" cy="100" r="78" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.6"/>
        <circle cx="100" cy="100" r="58" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.92"/>
        <path id="atop-${s.serial}" d="M 34 100 A 66 66 0 0 1 166 100" fill="none"/>
        <text font-family="Geist" font-weight="700" font-size="13" letter-spacing="3" fill="currentColor" opacity="0.96">
          <textPath href="#atop-${s.serial}" startOffset="50%" text-anchor="middle">${clip(s.name, 20)}</textPath>
        </text>
        <path id="abot-${s.serial}" d="M 34 100 A 66 66 0 0 0 166 100" fill="none"/>
        <text font-family="Geist Mono" font-weight="500" font-size="9" letter-spacing="3.5" fill="currentColor" opacity="0.88">
          <textPath href="#abot-${s.serial}" startOffset="50%" text-anchor="middle">· ${clip(s.city, 22)} ·</textPath>
        </text>
        <g transform="translate(100 90)">${icon}</g>
        <text x="100" y="120" text-anchor="middle" font-family="Geist Mono" font-weight="600" font-size="11" letter-spacing="3.5" fill="currentColor" opacity="0.94">
          ${s.cat} · ${s.year}
        </text>
        <circle cx="80" cy="134" r="1.2" fill="currentColor" opacity="0.7"/>
        <circle cx="100" cy="134" r="1.2" fill="currentColor" opacity="0.7"/>
        <circle cx="120" cy="134" r="1.2" fill="currentColor" opacity="0.7"/>
      </g>
      <g fill="#f2ead3" opacity="0.55">
        <circle cx="46" cy="70" r="2.2"/>
        <circle cx="156" cy="132" r="1.8"/>
        <circle cx="88" cy="176" r="1.4"/>
      </g>
    </svg>
  `;
}

// =============================================================================
// EXPLORER TIER STAMPS — three shapes so the tiers read distinct
// =============================================================================

// COUNTRY: oval "ARRIVED" postmark. Big country code in the middle.
function countryStampSVG(c) {
  const color = INK[pickInkForKey(c.code)] || INK.navy;
  const rot = ((hash("c" + c.code) % 500) - 250) / 100;
  const code = (c.code || short(c.name, 2)).toUpperCase();
  const name = clip(c.name.toUpperCase(), 24);
  return `
    <svg viewBox="0 0 240 160" preserveAspectRatio="xMidYMid meet"
         style="transform: rotate(${rot}deg); color:${color}">
      <g filter="url(#ink-imperfect)">
        <ellipse cx="120" cy="80" rx="106" ry="66" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.94"/>
        <ellipse cx="120" cy="80" rx="98"  ry="58" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.6"/>
        <path id="c-top-${c.code}" d="M 30 80 A 90 62 0 0 1 210 80" fill="none"/>
        <text font-family="Geist" font-weight="700" font-size="13" letter-spacing="4" fill="currentColor" opacity="0.96">
          <textPath href="#c-top-${c.code}" startOffset="50%" text-anchor="middle">${name}</textPath>
        </text>
        <path id="c-bot-${c.code}" d="M 30 80 A 90 62 0 0 0 210 80" fill="none"/>
        <text font-family="Geist Mono" font-weight="600" font-size="10" letter-spacing="6" fill="currentColor" opacity="0.85">
          <textPath href="#c-bot-${c.code}" startOffset="50%" text-anchor="middle">· ARRIVED ·</textPath>
        </text>
        <text x="120" y="94" text-anchor="middle" font-family="Geist Mono" font-weight="700" font-size="42" letter-spacing="6" fill="currentColor">${code}</text>
      </g>
      <g fill="#f2ead3" opacity="0.55">
        <circle cx="46" cy="60" r="2.4"/>
        <circle cx="196" cy="102" r="1.8"/>
      </g>
    </svg>
  `;
}

// STATE: rounded rectangle official-style, license-plate feel.
function stateStampSVG(s) {
  const color = INK[pickInkForKey("s" + s.key)] || INK.forest;
  const rot = ((hash("s" + s.key) % 400) - 200) / 100;
  const name = clip(s.name.toUpperCase(), 20);
  const code = short(s.name, 3);
  return `
    <svg viewBox="0 0 240 120" preserveAspectRatio="xMidYMid meet"
         style="transform: rotate(${rot}deg); color:${color}">
      <g filter="url(#ink-imperfect-2)">
        <rect x="10" y="10" width="220" height="100" rx="10" ry="10" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.94"/>
        <rect x="18" y="18" width="204" height="84" rx="6" ry="6" fill="none" stroke="currentColor" stroke-width="0.8" stroke-dasharray="2 3" opacity="0.55"/>
        <text x="30" y="52" font-family="Geist" font-weight="700" font-size="20" letter-spacing="2" fill="currentColor">${name}</text>
        <text x="30" y="76" font-family="Geist Mono" font-weight="500" font-size="10" letter-spacing="4" fill="currentColor" opacity="0.75">STATE · ${code}</text>
        <g transform="translate(200 60)">
          <circle cx="0" cy="0" r="20" fill="none" stroke="currentColor" stroke-width="1.4"/>
          <circle cx="0" cy="0" r="14" fill="none" stroke="currentColor" stroke-width="0.7" stroke-dasharray="1 2"/>
          <text x="0" y="4" text-anchor="middle" font-family="Geist Mono" font-weight="700" font-size="10" fill="currentColor">${code}</text>
        </g>
        <line x1="30" y1="88" x2="180" y2="88" stroke="currentColor" stroke-width="0.6" opacity="0.4"/>
      </g>
    </svg>
  `;
}

// DISTRICT: hexagonal, more casual, common tier.
function districtStampSVG(d) {
  const color = INK[pickInkForKey("d" + d.key)] || INK.brick;
  const rot = ((hash("d" + d.key) % 700) - 350) / 100;
  const name = clip(d.name.toUpperCase(), 16);
  return `
    <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet"
         style="transform: rotate(${rot}deg); color:${color}">
      <g filter="url(#ink-imperfect)">
        <polygon points="100,18 172,58 172,142 100,182 28,142 28,58"
          fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.94"/>
        <polygon points="100,30 160,64 160,136 100,170 40,136 40,64"
          fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.55"/>
        <text x="100" y="90" text-anchor="middle" font-family="Geist" font-weight="700" font-size="14" letter-spacing="2" fill="currentColor">${name}</text>
        <line x1="60" y1="100" x2="140" y2="100" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
        <text x="100" y="120" text-anchor="middle" font-family="Geist Mono" font-weight="500" font-size="9" letter-spacing="3" fill="currentColor" opacity="0.8">DISTRICT</text>
        <text x="100" y="140" text-anchor="middle" font-family="Geist Mono" font-weight="600" font-size="10" letter-spacing="3" fill="currentColor" opacity="0.9">· ${short(d.name, 3)} ·</text>
      </g>
    </svg>
  `;
}

// =============================================================================
// Fill the punch grid (venue stamps)
// =============================================================================
(function fillPunchGrid() {
  const host = document.getElementById("punch-grid");
  if (!host) return;
  const total = 20;
  for (let i = 0; i < total; i++) {
    const slot = document.createElement("div");
    slot.className = "punch";
    if (i < SAMPLE_STAMPS.length) {
      slot.classList.add("filled");
      slot.innerHTML = venueStampSVG(SAMPLE_STAMPS[i]);
      slot.setAttribute("title", `${SAMPLE_STAMPS[i].name} · ${SAMPLE_STAMPS[i].city}`);
    }
    host.appendChild(slot);
  }
})();

// =============================================================================
// EXPLORER — geolocation + reverse geocoding + tier awards
// =============================================================================
const LS_KEY = "digital-passport.explorer.v1";
const RATE_LIMIT_MS = 60 * 60 * 1000; // 1 hour between check-ins

function loadCollection() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { countries: {}, states: {}, districts: {}, lastCheckIn: 0 };
}
function saveCollection(c) {
  localStorage.setItem(LS_KEY, JSON.stringify(c));
}

async function getPosition() {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("Geolocation not supported."));
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false, // faster on desktop
      timeout: 12000,
      maximumAge: 60000,
    });
  });
}

async function reverseGeocode(lat, lng) {
  const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Reverse geocoding failed.");
  return res.json();
}

function pickDistrictName(data) {
  // BigDataCloud returns localityInfo.administrative[] with different adminLevels.
  // In India, adminLevel 5 or 6 is typically the district.
  const admin = data?.localityInfo?.administrative || [];
  const byLevel = [...admin].sort((a, b) => (b.adminLevel || 0) - (a.adminLevel || 0));
  // Prefer something with "district" in the name, else the smallest administrative area above city.
  const districtNamed = admin.find(a => (a.name || "").toLowerCase().includes("district"));
  if (districtNamed) return districtNamed.name;
  const fallback = byLevel.find(a => a.adminLevel && a.adminLevel >= 4 && a.adminLevel <= 6);
  if (fallback && fallback.name) return fallback.name;
  return data.city || data.locality || null;
}

function normaliseRegion(data) {
  return {
    country:     data.countryName || "Unknown",
    countryCode: (data.countryCode || "??").toUpperCase(),
    state:       data.principalSubdivision || "Unknown",
    district:    pickDistrictName(data) || data.city || data.locality || "Unknown",
    lat:         data.latitude,
    lng:         data.longitude,
  };
}

function awardStamps(collection, region) {
  const now = Date.now();
  const newStamps = [];

  if (region.countryCode && region.countryCode !== "??" && !collection.countries[region.countryCode]) {
    const rec = { tier: "country", code: region.countryCode, name: region.country, at: now };
    collection.countries[region.countryCode] = rec;
    newStamps.push(rec);
  }
  const sKey = `${region.countryCode}|${region.state}`;
  if (region.state && region.state !== "Unknown" && !collection.states[sKey]) {
    const rec = { tier: "state", key: sKey, name: region.state, country: region.countryCode, at: now };
    collection.states[sKey] = rec;
    newStamps.push(rec);
  }
  const dKey = `${region.countryCode}|${region.state}|${region.district}`;
  if (region.district && region.district !== "Unknown" && !collection.districts[dKey]) {
    const rec = { tier: "district", key: dKey, name: region.district, state: region.state, country: region.countryCode, at: now };
    collection.districts[dKey] = rec;
    newStamps.push(rec);
  }

  return newStamps;
}

// -----------------------------------------------------------------------------
// Render explorer grid
// -----------------------------------------------------------------------------
function renderExplorer() {
  const collection = loadCollection();

  const countries = Object.values(collection.countries).sort((a, b) => b.at - a.at);
  const states    = Object.values(collection.states).sort((a, b) => b.at - a.at);
  const districts = Object.values(collection.districts).sort((a, b) => b.at - a.at);

  const gc = document.getElementById("grid-countries");
  const gs = document.getElementById("grid-states");
  const gd = document.getElementById("grid-districts");

  gc.innerHTML = countries.length
    ? countries.map(c => `<div class="tier-slot country-slot">${countryStampSVG(c)}</div>`).join("")
    : `<div class="tier-empty">no country stamps yet</div>`;

  gs.innerHTML = states.length
    ? states.map(s => `<div class="tier-slot state-slot">${stateStampSVG(s)}</div>`).join("")
    : `<div class="tier-empty">no state stamps yet</div>`;

  gd.innerHTML = districts.length
    ? districts.map(d => `<div class="tier-slot district-slot">${districtStampSVG(d)}</div>`).join("")
    : `<div class="tier-empty">no district stamps yet</div>`;

  document.getElementById("count-countries").textContent = countries.length;
  document.getElementById("count-states").textContent    = states.length;
  document.getElementById("count-districts").textContent = districts.length;
  document.getElementById("c-country").textContent  = countries.length;
  document.getElementById("c-state").textContent    = states.length;
  document.getElementById("c-district").textContent = districts.length;
}

// -----------------------------------------------------------------------------
// Award modal
// -----------------------------------------------------------------------------
function showAwardModal(stamps, region) {
  const backdrop = document.getElementById("award-backdrop");
  const modal    = document.getElementById("award-modal");
  const stampsEl = document.getElementById("award-stamps");
  const locEl    = document.getElementById("award-loc");
  const pluralEl = document.getElementById("award-plural");

  pluralEl.textContent = stamps.length > 1 ? "S" : "";
  stampsEl.innerHTML = stamps.map((s, i) => {
    const svg = s.tier === "country" ? countryStampSVG(s)
             : s.tier === "state"    ? stateStampSVG(s)
             : districtStampSVG(s);
    return `
      <div class="award-stamp" style="--i:${i}">
        <div class="award-svg">${svg}</div>
        <div class="award-tier mono">${s.tier.toUpperCase()}</div>
      </div>
    `;
  }).join("");
  locEl.innerHTML = `
    <span class="mono">STAMPED IN</span>
    <b>${region.district || region.state || region.country}</b>
    <span class="mono">${region.state}, ${region.country}</span>
  `;
  backdrop.hidden = false;
  modal.hidden = false;
  requestAnimationFrame(() => {
    backdrop.classList.add("in");
    modal.classList.add("in");
  });
}

function hideAwardModal() {
  const backdrop = document.getElementById("award-backdrop");
  const modal    = document.getElementById("award-modal");
  backdrop.classList.remove("in");
  modal.classList.remove("in");
  setTimeout(() => { backdrop.hidden = true; modal.hidden = true; }, 260);
}

// -----------------------------------------------------------------------------
// Toast
// -----------------------------------------------------------------------------
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add("in"));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove("in");
    setTimeout(() => { el.hidden = true; }, 260);
  }, 2600);
}

// -----------------------------------------------------------------------------
// Button state
// -----------------------------------------------------------------------------
function setBtnState(state) {
  const btn = document.getElementById("btn-checkin");
  const label = document.getElementById("ci-label");
  const hint  = document.getElementById("ci-hint");
  const top   = document.getElementById("btn-checkin-top");
  btn.classList.toggle("busy", state !== "idle");
  top.classList.toggle("busy", state !== "idle");
  const map = {
    idle:      { l: "Check in from here", h: "Uses browser location · one tap · rate-limited to 1/hr" },
    locating:  { l: "Getting your location…", h: "Waiting for the browser to answer" },
    geocoding: { l: "Reading the map…",       h: "Turning coordinates into a place" },
    awarding:  { l: "Stamping…",              h: "Adding to your passport" },
  };
  const m = map[state] || map.idle;
  label.textContent = m.l;
  hint.textContent  = m.h;
}

// -----------------------------------------------------------------------------
// Main check-in flow
// -----------------------------------------------------------------------------
async function checkIn() {
  const collection = loadCollection();
  const now = Date.now();
  const since = now - (collection.lastCheckIn || 0);
  if (since < RATE_LIMIT_MS) {
    const mins = Math.ceil((RATE_LIMIT_MS - since) / 60000);
    showToast(`One check-in per hour. Try again in ${mins} min.`);
    return;
  }

  setBtnState("locating");
  try {
    const pos = await getPosition();
    setBtnState("geocoding");
    const data = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
    const region = normaliseRegion(data);
    setBtnState("awarding");

    const newStamps = awardStamps(collection, region);
    collection.lastCheckIn = now;
    saveCollection(collection);
    renderExplorer();

    if (newStamps.length) {
      showAwardModal(newStamps, region);
    } else {
      showToast(`You've already stamped ${region.district || region.state || region.country}.`);
    }
  } catch (err) {
    console.error(err);
    const denied =
      err && (err.code === 1 || /denied|permission/i.test(err.message || ""));
    showToast(denied ? "Location permission denied." : "Couldn't fetch your location. Try again.");
  } finally {
    setTimeout(() => setBtnState("idle"), 400);
  }
}

// -----------------------------------------------------------------------------
// Bindings
// -----------------------------------------------------------------------------
document.getElementById("btn-checkin").addEventListener("click", checkIn);
document.getElementById("btn-checkin-top").addEventListener("click", checkIn);
document.getElementById("award-close").addEventListener("click", hideAwardModal);
document.getElementById("award-add").addEventListener("click", hideAwardModal);
document.getElementById("award-backdrop").addEventListener("click", hideAwardModal);
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") hideAwardModal();
});

// Initial render
renderExplorer();
