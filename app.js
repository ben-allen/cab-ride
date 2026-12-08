// Cab ride map: plays a YouTube cab-view video and shows the train's live position on a route map.
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const ids = Object.keys(window.ROUTES || {});
  const routeId = ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : ids[0];
  const R = window.ROUTES[routeId];
  const KEY = "cabride:" + routeId;

  // ---------- saved adjustments (per browser) ----------
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {} };
  const stations = R.stations.map((s, i) => {
    const o = saved.times && saved.times[i];
    return { name: s.name, arr: o ? o[0] : s.arr, dep: o ? o[1] : s.dep, shape: s.shape };
  });
  let offset = saved.offset || 0;
  const n = stations.length;

  // ---------- helpers ----------
  function fmt(s) {
    if (s == null || !isFinite(s)) return "—";
    s = Math.max(0, Math.round(s));
    const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------- timeline model ----------
  function points() {
    const p = [];
    stations.forEach((s, i) => {
      if (s.arr != null) p.push({ t: s.arr, pos: i });
      if (s.dep != null) p.push({ t: s.dep, pos: i });
    });
    return p;
  }
  let P = points();
  function state(t) {
    if (!P.length) return { phase: "none", pos: 0 };
    const first = P[0], last = P[P.length - 1];
    const base = { start: first.t, end: last.t, endPos: last.pos };
    if (t < first.t) return { ...base, phase: "before", pos: first.pos, at: first.pos, eta: first.t - t, segFrac: 0 };
    for (let j = 0; j < P.length - 1; j++) {
      const a = P[j], b = P[j + 1];
      if (t >= a.t && t < b.t) {
        const f = (t - a.t) / (b.t - a.t);
        if (a.pos === b.pos) return { ...base, phase: "dwell", pos: a.pos, at: a.pos, eta: b.t - t, segFrac: f };
        const pos = a.pos + (b.pos - a.pos) * f;
        const next = Math.min(b.pos, Math.floor(pos) + 1);
        const prev = Math.max(a.pos, Math.ceil(pos) - 1);
        const tAt = k => a.t + (k - a.pos) / (b.pos - a.pos) * (b.t - a.t);
        return { ...base, phase: "moving", pos, from: prev, next, eta: tAt(next) - t, segFrac: (t - tAt(prev)) / (tAt(next) - tAt(prev)) };
      }
    }
    return { ...base, phase: last.pos === n - 1 ? "end" : "after", pos: last.pos, at: last.pos, segFrac: 1 };
  }

  // ---------- map ----------
  // Real-geography map: project station coordinates to map units (KM units per kilometre).
  const NET = window.NETWORK, KM = 40;
  const proj = ([lat, lon]) => [(lon + 123.25) * Math.cos(49.23 * Math.PI / 180) * 111.32 * KM, (49.32 - lat) * 111.32 * KM];
  const netXY = NET && R.line ? Object.fromEntries(Object.entries(NET.coords).map(([k, v]) => [k, proj(v)])) : null;
  const useNet = !!netXY && stations.every(s => netXY[s.name]);
  const geo = useNet ? stations.map(s => netXY[s.name])
    : stations.every(s => s.shape) ? stations.map(s => s.shape) : null;
  const STRIP = { W: 1000, PADL: 60, PADR: 60, Y: 60 };
  const segKey = (a, b) => a < b ? a + "|" + b : b + "|" + a;
  // The rest of the network, drawn faintly. Track this route shares with another line is drawn side by side.
  function networkLayer() {
    const onRoute = new Set(stations.slice(1).map((s, i) => segKey(stations[i].name, s.name)));
    const routeStations = new Set(stations.map(s => s.name));
    let h = "";
    NET.lines.forEach(L => {
      const color = NET.colors[L.line] || "#888";
      L.stations.slice(1).forEach((s, i) => {
        const k = segKey(L.stations[i], s);
        if (L.line === R.line && onRoute.has(k)) return;          // drawn by the route itself
        const a = netXY[L.stations[i]], b = netXY[s];
        let ox = 0, oy = 0;
        if (onRoute.has(k)) {                                    // shared with this route: sit alongside it
          const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, o = 10 * (L.stations[i] < s ? 1 : -1);
          ox = -dy / len * o; oy = dx / len * o;
        }
        h += `<line class="trk-idle" stroke="${color}" x1="${(a[0] + ox).toFixed(1)}" y1="${(a[1] + oy).toFixed(1)}" x2="${(b[0] + ox).toFixed(1)}" y2="${(b[1] + oy).toFixed(1)}"/>`;
      });
    });
    const seen = new Set();
    NET.lines.forEach(L => L.stations.forEach(name => {
      if (routeStations.has(name) || seen.has(name)) return;
      seen.add(name);
      const [x, y] = netXY[name];
      h += `<circle class="dot-idle" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5"/>`;
    }));
    return h;
  }
  // Label placement for the real-geography map: try spots around each station and keep the one
  // that overlaps least with labels already placed, the track and other stations.
  const FS = 24, CW = FS * 0.55;
  function placeLabels() {
    const obstacles = [];
    const seg = (a, b, w) => { const m = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8)); for (let k = 0; k <= m; k++) { const f = k / m; obstacles.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, w]); } };
    NET.lines.forEach(L => L.stations.slice(1).forEach((s, i) => seg(netXY[L.stations[i]], netXY[s], 1)));
    geo.slice(1).forEach((p, i) => seg(geo[i], p, 3));
    Object.values(netXY).forEach(p => obstacles.push([p[0], p[1], 4]));
    const placed = [];
    return stations.map((st, i) => {
      const p = geo[i], w = st.name.length * CW;
      let best = null;
      for (const r of [20, 34, 52]) for (let k = 0; k < 16; k++) {
        const ang = k * Math.PI / 8, ux = Math.cos(ang), uy = Math.sin(ang);
        const anchor = ux > .38 ? "start" : ux < -.38 ? "end" : "middle";
        const x = p[0] + ux * r, y = p[1] + uy * r + (uy > .38 ? FS * .7 : uy < -.38 ? 0 : FS * .35);
        const x0 = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
        const b = [x0, y - FS * .78, x0 + w, y + FS * .22];
        let score = (r - 20) * .6 + (anchor === "middle" ? 3 : 0);
        for (const q of placed) { const ox = Math.min(b[2], q[2]) - Math.max(b[0], q[0]), oy = Math.min(b[3], q[3]) - Math.max(b[1], q[1]); if (ox > 0 && oy > 0) score += ox * oy * .4 + 60; }
        for (const [ox, oy, wt] of obstacles) if (ox > b[0] - 4 && ox < b[2] + 4 && oy > b[1] - 4 && oy < b[3] + 4) score += wt;
        if (!best || score < best.score) best = { score, x, y, anchor, b };
      }
      placed.push(best.b);
      return best;
    });
  }
  function xy(pos) {
    const p = Math.max(0, Math.min(n - 1, pos));
    if (!geo) return [STRIP.PADL + p * (STRIP.W - STRIP.PADL - STRIP.PADR) / (n - 1), STRIP.Y];
    const i = Math.min(n - 2, Math.floor(p)), f = p - i, a = geo[i], b = geo[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  const LP = { W: ["end", -15, 7], E: ["start", 15, 7], NE: ["start", 11, -12], NW: ["end", -11, -12], SE: ["start", 11, 27], SW: ["end", -11, 27], S: ["middle", 0, 32], N: ["middle", 0, -18] };
  function buildMap() {
    const svg = $("svg");
    let h = "";
    const pts = stations.map((_, i) => xy(i).join(",")).join(" ");
    svg.setAttribute("viewBox", "0 0 1000 600");
    if (useNet) h += networkLayer();
    h += `<polyline class="track" points="${pts}"/><polyline class="spent" id="spent" points=""/>`;
    const labels = useNet ? placeLabels() : null;
    (R.landmarks || []).forEach(l => {
      const [a, b] = l.between.map(xy);
      h += `<text class="note" x="${(a[0] + b[0]) / 2}" y="${(a[1] + b[1]) / 2 + (l.dy || 0)}" text-anchor="middle">${esc(l.text)}</text>`;
    });
    stations.forEach((s, i) => {
      const [x, y] = xy(i);
      h += `<circle class="dot" id="d${i}" cx="${x}" cy="${y}" r="7.5"/>`;
      if (labels) {
        const L = labels[i];
        h += `<text class="lbl" id="l${i}" x="${L.x.toFixed(1)}" y="${L.y.toFixed(1)}" text-anchor="${L.anchor}">${esc(s.name)}</text>`;
      } else if (geo) {
        const [anchor, dx, dy] = LP[geo[i][2]] || LP.E;
        h += `<text class="lbl" id="l${i}" x="${x + dx}" y="${y + dy}" text-anchor="${anchor}">${esc(s.name)}</text>`;
      } else {
        h += `<text class="lbl" id="l${i}" x="${x}" y="${STRIP.Y + 22}" text-anchor="end" transform="rotate(-40 ${x} ${STRIP.Y + 22})">${esc(s.name)}</text>`;
      }
    });
    h += `<g class="train" id="train"><circle class="halo" r="17"/><circle class="core" r="10"/></g>`;
    svg.innerHTML = h;
    bounds = null; boxes = null;
  }
  // ---------- camera: a zoomed-in, north-up view that follows the train ----------
  // The zoom is set by label size: station names (LABEL_UNITS in map units) appear LABEL_PX tall on screen.
  // Raise LABEL_PX to zoom in (fewer stations visible), lower it to zoom out.
  const LABEL_UNITS = 24, LABEL_PX = 15;
  // How far ahead the view looks, in stations. The train sits a little behind centre so you see what's coming.
  const LOOK_AHEAD = 1.5;
  let bounds = null, cam = null, boxes = null;
  function measure() {
    try {
      const b = $("svg").getBBox(), pad = 24;
      if (b.width) bounds = { x: b.x - pad, y: b.y - pad, w: b.width + pad * 2, h: b.height + pad * 2 };
    } catch (e) {}
  }
  function clampAxis(c, size, lo, span) {
    if (size >= span) return lo + span / 2;               // whole drawing fits: centre it
    return Math.min(Math.max(c, lo + size / 2), lo + span - size / 2);
  }
  function aim(pos) {
    const svg = $("svg"), r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    if (!bounds) measure();
    const k = LABEL_PX / LABEL_UNITS, w = r.width / k, h = r.height / k;
    // Centre on the box around the nearby stations (dots and their labels): the last stop,
    // the train, and LOOK_AHEAD stations ahead, so the names you care about stay in view.
    if (!boxes) boxes = stations.map((_, i) => { try { return [$("d" + i).getBBox(), $("l" + i).getBBox()]; } catch (e) { return null; } });
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = Math.max(0, Math.floor(pos)); i <= Math.min(n - 1, Math.ceil(pos + LOOK_AHEAD)); i++) {
      (boxes[i] || []).forEach(bb => { x0 = Math.min(x0, bb.x); y0 = Math.min(y0, bb.y); x1 = Math.max(x1, bb.x + bb.width); y1 = Math.max(y1, bb.y + bb.height); });
    }
    const t = xy(pos);
    let cx = isFinite(x0) ? (x0 + x1) / 2 : t[0], cy = isFinite(y0) ? (y0 + y1) / 2 : t[1];
    // If that box is wider than the view, keep the train itself comfortably inside.
    cx = Math.min(Math.max(cx, t[0] - w / 2 + 40), t[0] + w / 2 - 40);
    if (bounds) { cx = clampAxis(cx, w, bounds.x, bounds.w); cy = clampAxis(cy, h, bounds.y, bounds.h); }
    // Ease toward the target; snap on big jumps (seeking, resizing).
    if (!cam || Math.hypot(cx - cam.x, cy - cam.y) > 150 || Math.abs(w - cam.w) > 1) cam = { x: cx, y: cy, w };
    else { cam.x += (cx - cam.x) * 0.12; cam.y += (cy - cam.y) * 0.12; }
    svg.setAttribute("viewBox", `${(cam.x - w / 2).toFixed(1)} ${(cam.y - h / 2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
  }
  document.fonts && document.fonts.ready.then(() => { bounds = null; boxes = null; cam = null; });
  function spentPoints(pos) {
    const pts = [];
    for (let i = 0; i <= Math.floor(pos); i++) pts.push(xy(i));
    pts.push(xy(pos));
    return pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  }

  // ---------- player ----------
  let player = null, playing = false;
  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player("player", {
      videoId: R.videoId,
      playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
      events: { onStateChange: e => { playing = e.data === YT.PlayerState.PLAYING; } }
    });
  };
  const videoTime = () => (player && player.getCurrentTime ? player.getCurrentTime() || 0 : 0);

  // ---------- render ----------
  let last = null;
  function render() {
    const vt = videoTime(), t = vt + offset, s = state(t);
    $("clock").textContent = fmt(vt);
    const E = $("eyebrow"), H = $("headline"), S = $("sub");
    if (s.phase === "none") { E.textContent = "No times"; H.textContent = stations[0].name; S.innerHTML = ""; }
    else if (s.phase === "before") { E.textContent = "Approaching"; H.textContent = stations[s.at].name; S.innerHTML = `Arriving in <b>${fmt(s.eta)}</b>`; }
    else if (s.phase === "dwell") { E.textContent = "Now at"; H.textContent = stations[s.at].name; S.innerHTML = `Departs in <b>${fmt(s.eta)}</b>`; }
    else if (s.phase === "moving") { E.textContent = `Departed ${stations[s.from].name}`; H.textContent = `Next: ${stations[s.next].name}`; S.innerHTML = `Arriving in <b>${fmt(s.eta)}</b>`; }
    else if (s.phase === "end") { E.textContent = "End of line"; H.textContent = stations[s.at].name; S.innerHTML = "Ride complete."; }
    else { E.textContent = "After"; H.textContent = stations[s.at].name; S.innerHTML = ""; }

    const stationNo = s.phase === "moving" ? s.next : Math.round(s.pos);
    $("tStation").textContent = `${stationNo + 1}/${n}`;
    if (s.start != null) {
      $("tElapsed").textContent = fmt(Math.max(0, t - s.start));
      $("tRemainLbl").textContent = "To " + stations[s.endPos].name;
      $("tRemain").textContent = fmt(Math.max(0, s.end - t));
      const frac = s.end > s.start ? Math.min(1, Math.max(0, (t - s.start) / (s.end - s.start))) : 0;
      $("overall").style.width = frac * 100 + "%";
    }
    $("segbar").style.width = (s.segFrac || 0) * 100 + "%";

    aim(s.pos);
    const [x, y] = xy(s.pos);
    $("spent").setAttribute("points", spentPoints(s.pos));
    const tr = $("train");
    tr.setAttribute("transform", `translate(${x} ${y})`);
    tr.classList.toggle("moving", s.phase === "moving" && playing);
    const here = s.phase === "moving" ? -1 : Math.round(s.pos);
    for (let i = 0; i < n; i++) {
      const done = i < s.pos - 1e-6 && i !== here;
      $("d" + i).setAttribute("class", "dot" + (i === here ? " here" : done ? " done" : ""));
            $("l" + i).setAttribute("class", "lbl" + (i === here ? " here" : (s.phase === "moving" && i === s.next) ? " next" : done ? " done" : ""));
    }
    if (s.phase === "moving" || s.phase === "dwell" || s.phase === "before") document.title = `${H.textContent} · ${R.name}`;
    last = s;
  }

  // ---------- adjustments ----------
  const showOffset = () => { $("offset").textContent = (offset > 0 ? "+" : "") + offset + "s"; };
  document.querySelectorAll("[data-off]").forEach(b => b.onclick = () => { offset += Number(b.dataset.off); saved.offset = offset; persist(); showOffset(); });
  $("offReset").onclick = () => { offset = 0; saved.offset = 0; persist(); showOffset(); };
  function saveTimes(msg) {
    saved.times = stations.map(s => [s.arr, s.dep]); persist(); P = points();
    $("msg").textContent = msg;
  }
  $("mark").onclick = () => {
    if (!last) return;
    const i = last.phase === "moving" ? last.next : last.at;
    if (i == null) return;
    stations[i].arr = Math.round(videoTime() * 10) / 10;
    saveTimes(`Arrival at ${stations[i].name} set to ${fmt(stations[i].arr)}.`);
  };
  $("markDep").onclick = () => {
    if (!last) return;
    const i = last.phase === "moving" ? last.from : last.at;
    if (i == null || i === n - 1) return;
    stations[i].dep = Math.round(videoTime() * 10) / 10;
    saveTimes(`Departure from ${stations[i].name} set to ${fmt(stations[i].dep)}.`);
  };
  let armed = null;
  $("resetTimes").onclick = () => {
    if (!armed) { $("resetTimes").textContent = "Click again to restore"; armed = setTimeout(() => { armed = null; $("resetTimes").textContent = "Restore original times"; }, 3000); return; }
    clearTimeout(armed); armed = null; $("resetTimes").textContent = "Restore original times";
    R.stations.forEach((s, i) => { stations[i].arr = s.arr; stations[i].dep = s.dep; });
    delete saved.times; persist(); P = points(); $("msg").textContent = "Original times restored.";
  };

  // ---------- full screen ----------
  function toggleFs() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
  }
  $("fs").onclick = toggleFs;
  document.addEventListener("keydown", e => {
    if (e.target.tagName === "INPUT" || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "f" || e.key === "F") toggleFs();
    else if (e.code === "Space" && player && player.getPlayerState) {
      e.preventDefault();
      playing ? player.pauseVideo() : player.playVideo();
    }
  });
  window.addEventListener("hashchange", () => location.reload());

  // ---------- init ----------
  $("routeName").textContent = R.name;
  $("routeSub").textContent = R.subtitle || "";
  $("credit").textContent = R.credit || "";
  if (R.color) document.documentElement.style.setProperty("--line", R.color);
  if (R.trainColor) document.documentElement.style.setProperty("--train", R.trainColor);
  // Ride switcher (only shown when there's more than one route)
  if (ids.length > 1) {
    $("routes").innerHTML = ids.map(id => {
      const r = window.ROUTES[id];
      return `<a href="#${id}"${id === routeId ? ' aria-current="page"' : ""}><span class="sw" style="background:${esc(r.color || "#888")}"></span>${esc(r.name)}</a>`;
    }).join("");
  } else $("routes").hidden = true;
  showOffset();
  buildMap();
  (function loop() { render(); requestAnimationFrame(loop); })();
})();
