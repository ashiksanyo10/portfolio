// --- live clock (local time) ---
function pad(n) { return String(n).padStart(2, "0"); }
function tickClock() {
  const el = document.getElementById("clock");
  if (!el) return;
  const d = new Date();
  let h = d.getHours();
  const m = pad(d.getMinutes());
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  el.textContent = `${h}:${m} ${ampm}`;
}
tickClock();
setInterval(tickClock, 30 * 1000);

// --- weather via wttr.in (no API key) ---
async function loadWeather() {
  const el = document.getElementById("weather-temp");
  if (!el) return;
  try {
    const res = await fetch("https://wttr.in/Bangalore?format=j1");
    if (!res.ok) throw new Error("wttr " + res.status);
    const data = await res.json();
    const c = data.current_condition?.[0]?.temp_C;
    if (c != null) el.textContent = `${c}°C`;
  } catch {
    el.textContent = "—°C";
  }
}
loadWeather();

// --- GitHub contributions via jogruber's public API (no key) ---
const GH_USER = "ashiksanyo10";
async function loadContributions() {
  const host = document.getElementById("contrib-graph");
  if (!host) return;
  try {
    const res = await fetch(
      `https://github-contributions-api.jogruber.de/v4/${GH_USER}?y=last`
    );
    if (!res.ok) throw new Error("gh " + res.status);
    const data = await res.json();
    const days = data.contributions || [];
    const trimmed = days.slice(-53 * 7); // full year
    host.innerHTML = "";
    for (const d of trimmed) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.level = d.level;
      cell.title = `${d.date}: ${d.count} contribution${d.count === 1 ? "" : "s"}`;
      host.appendChild(cell);
    }
  } catch {
    host.textContent = "couldn't load contributions";
  }
}
loadContributions();

// Share on X: post title + canonical URL, so X shows the preview card.
document.querySelectorAll("a.share-x").forEach((a) => {
  const canon = document.querySelector('link[rel="canonical"]');
  const url = location.protocol.startsWith("http") ? location.href.split("#")[0] : (canon ? canon.href : "");
  const h1 = document.querySelector(".post-title");
  const text = a.dataset.text || (h1 ? h1.textContent.trim() : document.title);
  a.href = "https://x.com/intent/post?" + new URLSearchParams({ text, url });
});

// --- alter ego: a night theme with a spiderweb that glows red near the cursor ---
(function () {
  const root = document.documentElement;
  const KEY = "alter-ego";
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const inner = document.querySelector(".top-inner");
  // Alter ego lives on the home page only; every other page always shows the normal theme.
  if (!inner || !document.querySelector(".hero")) { root.classList.remove("alter"); return; }

  const btn = document.createElement("button");
  btn.className = "ego-btn";
  btn.type = "button";
  btn.title = "Alter ego";
  btn.setAttribute("aria-label", "Switch to alter ego theme");
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">'
    + '<ellipse cx="12" cy="13.5" rx="3" ry="4" fill="currentColor" stroke="none"/><circle cx="12" cy="8.2" r="2" fill="currentColor" stroke="none"/>'
    + '<path d="M9.5 11 5 8l-1-4M9.3 13H4.5L2 11M9.5 15l-4 2.5L4 21M10 17l-2.5 3.5M14.5 11 19 8l1-4M14.7 13h4.8l2.5-2M14.5 15l4 2.5L20 21M14 17l2.5 3.5"/></svg>'
    + '<span>alter ego</span>';
  inner.insertBefore(btn, inner.querySelector(".meta"));

  let web, raf = 0;
  const mouse = { x: -9999, y: -9999, on: false };
  let W = 0, H = 0, dpr = 1, nodes = [], hub = { x: 0, y: 0 }, corner = [];

  // A web is spokes out from a hub, plus rings that sag a little between spokes.
  function makeWeb(cx, cy, spokes, maxR, first, grow, extend) {
    const angs = [], rings = [];
    for (let i = 0; i < spokes; i++) angs.push((i / spokes) * Math.PI * 2 + (Math.sin(i * 7.3) * 0.08));
    for (let r = first; r < maxR; r *= grow) {
      rings.push(angs.map((a, i) => {
        const rr = r * (1 + Math.sin(i * 3.1 + r) * 0.05);
        const bx = cx + Math.cos(a) * rr, by = cy + Math.sin(a) * rr; return { bx, by, x: bx, y: by };
      }));
    }
    // The big web's spokes run off-screen; a small web stops at its last ring.
    if (extend) rings.push(angs.map((a) => { const bx = cx + Math.cos(a) * maxR * 1.6, by = cy + Math.sin(a) * maxR * 1.6; return { bx, by, x: bx, y: by }; }));
    return { cx, cy, rings, spokes, open: extend ? 1 : 0 };
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    web.width = W * dpr; web.height = H * dpr; web.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    const diag = Math.hypot(W, H);
    hub = { x: W * 0.68, y: H * 0.3 };
    nodes = [makeWeb(hub.x, hub.y, 18, diag, 26, 1.32, true)];
    if (still) drawWeb();
  }

  // Threads near the cursor get tugged toward it, then spring back.
  function pull(n) {
    let dx = 0, dy = 0;
    if (mouse.on) {
      const ex = mouse.x - n.bx, ey = mouse.y - n.by, d2 = ex * ex + ey * ey;
      const f = 0.22 * Math.exp(-d2 / (2 * 90 * 90));
      dx = ex * f; dy = ey * f;
    }
    n.x += (n.bx + dx - n.x) * 0.15; n.y += (n.by + dy - n.y) * 0.15;
  }

  function drawWeb() {
    const g = web.getContext("2d");
    g.clearRect(0, 0, W, H);
    g.lineWidth = 1;
    for (const w of nodes) {
      for (const ring of w.rings) for (const n of ring) still ? (n.x = n.bx, n.y = n.by) : pull(n);
      g.strokeStyle = "rgba(255,255,255,0.075)";
      g.beginPath();
      for (let i = 0; i < w.spokes; i++) {
        g.moveTo(w.cx, w.cy);
        for (const ring of w.rings) g.lineTo(ring[i].x, ring[i].y);
      }
      for (let k = 0; k < w.rings.length - w.open; k++) {
        const ring = w.rings[k];
        g.moveTo(ring[0].x, ring[0].y);
        for (let i = 0; i < w.spokes; i++) {
          const a = ring[i], b = ring[(i + 1) % w.spokes];
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          g.quadraticCurveTo(mx + (w.cx - mx) * 0.1, my + (w.cy - my) * 0.1, b.x, b.y);
        }
      }
      g.stroke();
      if (!still) glowPass(g, w);
    }
  }

  // Threads near the cursor light up red, then fade out slowly behind it.
  const GLOW_R = 170;
  function heat(ax, ay, bx, by) {
    if (!mouse.on) return 0;
    const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((mouse.x - ax) * vx + (mouse.y - ay) * vy) / L));
    const d = Math.hypot(mouse.x - (ax + vx * t), mouse.y - (ay + vy * t));
    return d >= GLOW_R ? 0 : 1 - d / GLOW_R;
  }
  function glowPass(g, w) {
    g.lineWidth = 1.2;
    for (let k = 0; k < w.rings.length; k++) {
      const ring = w.rings[k], prev = k ? w.rings[k - 1] : null;
      for (let i = 0; i < w.spokes; i++) {
        const n = ring[i];
        // spoke piece: from the ring inside (or the hub) out to this node
        const ax = prev ? prev[i].x : w.cx, ay = prev ? prev[i].y : w.cy;
        n.gs = Math.max((n.gs || 0) * 0.94, heat(ax, ay, n.x, n.y));
        if (n.gs > 0.02) {
          g.strokeStyle = `rgba(226,54,54,${(n.gs * 0.9).toFixed(3)})`;
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(n.x, n.y); g.stroke();
        }
        // ring piece: from this node to the next one round
        if (k >= w.rings.length - w.open) continue;
        const b = ring[(i + 1) % w.spokes];
        const mx = (n.x + b.x) / 2, my = (n.y + b.y) / 2;
        const qx = mx + (w.cx - mx) * 0.1, qy = my + (w.cy - my) * 0.1;
        n.gr = Math.max((n.gr || 0) * 0.94, heat(n.x, n.y, b.x, b.y));
        if (n.gr > 0.02) {
          g.strokeStyle = `rgba(226,54,54,${(n.gr * 0.9).toFixed(3)})`;
          g.beginPath(); g.moveTo(n.x, n.y); g.quadraticCurveTo(qx, qy, b.x, b.y); g.stroke();
        }
      }
    }
  }

  function frame() { drawWeb(); raf = requestAnimationFrame(frame); }

  function onMove(e) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; }
  function onLeave() { mouse.on = false; }

  function start() {
    web = document.createElement("canvas"); web.className = "ego-web";
    web.setAttribute("aria-hidden", "true");
    document.body.prepend(web);
    resize();
    addEventListener("resize", resize);
    addEventListener("pointermove", onMove);
    document.addEventListener("pointerleave", onLeave);
    drawWeb(); // draw once now so the web is already there when the transition captures the page
    if (!still) raf = requestAnimationFrame(frame);
  }
  function stop() {
    cancelAnimationFrame(raf);
    removeEventListener("resize", resize);
    removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerleave", onLeave);
    web && web.remove();
  }
  // The home photo has an alter ego too.
  const photo = document.querySelector(".photo-frame img");
  const normalSrc = photo && photo.getAttribute("src");
  const alterSrc = normalSrc && normalSrc.replace("profile.jpg", "profile-alter.jpg");
  if (alterSrc) new Image().src = alterSrc; // preload so the swap is instant
  function swapPhoto(on) {
    if (!photo) return;
    photo.src = on ? alterSrc : normalSrc;
    photo.alt = on ? "Ashik Sanyo in a spider mask, stepping through a tear into another dimension" : "Ashik Sanyo";
  }

  function set(on) {
    root.classList.toggle("alter", on);
    swapPhoto(on);
    btn.setAttribute("aria-pressed", on);
    try { sessionStorage.setItem(KEY, on ? "1" : "0"); } catch {} // per tab, so a fresh visit starts normal
    on ? start() : stop();
  }

  // Switching: a multiverse glitch. The page stutters at a choppy frame rate, splits into
  // red/blue copies, slices into shifted bands with halftone dots, flashes jagged
  // "dimension tear" shards, and the theme flips halfway through.
  const NS = "http://www.w3.org/2000/svg";
  let fx = null, busy = false;
  function makeFx() {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", "0"); svg.setAttribute("height", "0"); svg.style.position = "absolute";
    svg.innerHTML = '<filter id="ego-rgb" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">'
      + '<feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>'
      + '<feOffset in="r" dx="0" result="r2"/>'
      + '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>'
      + '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>'
      + '<feOffset in="b" dx="0" result="b2"/>'
      + '<feComposite in="r2" in2="g" operator="arithmetic" k2="1" k3="1" result="rg"/>'
      + '<feComposite in="rg" in2="b2" operator="arithmetic" k2="1" k3="1"/></filter>';
    document.body.append(svg);
    const layer = document.createElement("div");
    layer.className = "ego-glitch";
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
    const [r2, b2] = svg.querySelectorAll("feOffset");
    return { layer, r2, b2 };
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const KINDS = ["inv", "shift", "mag", "cyan", "inv", "shift", "dark"];
  function shard() {
    // a long, sharp white-edged spike, like the tear in the photo
    const left = Math.random() < 0.5, y = rnd(5, 90), len = rnd(30, 70), h = rnd(5, 14);
    const x0 = left ? rnd(-5, 30) : rnd(70, 105), dir = left ? 1 : -1;
    const tip = `${x0 + dir * len},${y + rnd(-h, h)}`;
    const mid = `${x0 + dir * len * rnd(0.35, 0.6)},${y + h * rnd(0.2, 0.6)}`;
    return `<polygon points="${x0},${y} ${tip} ${mid} ${x0 + dir * len * 0.25},${y + h} ${x0},${y + h * 0.7}"/>`;
  }
  function frameOf(i, total, layer) {
    const p = i / total, power = Math.sin(Math.PI * p); // strongest in the middle
    let html = "";
    const bands = Math.round(3 + power * 7);
    for (let k = 0; k < bands; k++) {
      const kind = KINDS[(Math.random() * KINDS.length) | 0];
      html += `<i class="${kind}" style="top:${rnd(0, 100)}%;height:${rnd(1, 6 * power + 1.5)}%;transform:translateX(${rnd(-6, 6) * power}%)"></i>`;
    }
    if (power > 0.55) html += `<svg class="tear" viewBox="0 0 100 100" preserveAspectRatio="none">${shard()}${shard()}${Math.random() < 0.5 ? shard() : ""}</svg>`;
    if (power > 0.8) html += '<b class="flash"></b>';
    layer.innerHTML = html;
    layer.style.setProperty("--dots", (0.04 + power * 0.16).toFixed(2));
    return power;
  }
  function glitchTo(on) {
    if (busy) return;
    busy = true;
    fx = fx || makeFx();
    const { layer, r2, b2 } = fx;
    const total = 12, tick = 55; // ~18fps, choppy on purpose
    let i = 0;
    root.classList.add("ego-glitching");
    const step = () => {
      const power = frameOf(i, total, layer);
      const split = (power * 10 * (Math.random() < 0.5 ? -1 : 1)).toFixed(1);
      r2.setAttribute("dx", split); b2.setAttribute("dx", -split);
      root.style.setProperty("--gx", `${(rnd(-1, 1) * power * 10).toFixed(1)}px`);
      root.style.setProperty("--gy", `${(rnd(-1, 1) * power * 4).toFixed(1)}px`);
      root.style.setProperty("--gk", `${(rnd(-1, 1) * power * 1.5).toFixed(2)}deg`);
      if (i === Math.floor(total / 2)) set(on); // cross over at peak glitch
      if (++i <= total) return setTimeout(step, tick);
      root.classList.remove("ego-glitching");
      layer.innerHTML = "";
      busy = false;
    };
    step();
  }

  btn.addEventListener("click", () => {
    const on = !root.classList.contains("alter");
    still ? set(on) : glitchTo(on);
  });
  if (root.classList.contains("alter") || (() => { try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; } })()) set(true);
  else btn.setAttribute("aria-pressed", "false");
})();
