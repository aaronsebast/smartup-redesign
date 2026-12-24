/* Smart Up portal — widgets on every home page.
   - Time and weather: India time with seconds over a small backwater scene whose sky follows the
     real sun: dawn, daylight, a golden late afternoon, sunset, then the moon and stars. Rain, cloud,
     mist and thunder come from the live weather (Open-Meteo, no key, no personal data sent).
   - Coming up: the next holiday, exam or event.
   - My notes: a private list, kept on this device.
   Each one can be switched off, and so can the movement. The scene draws at most 30 frames a second
   and stops when it is off screen, in a background tab, or when the person prefers less movement. */
import * as D from "./db.js";
import { $, $$, esc, fmtDate, today, addDays, daysBetween } from "./util.js";
import { icon, popover, toast } from "./ui.js";
import { calm } from "./motion.js";

/* ---------------- choices, kept per account on this device ---------------- */
const PK = () => `su-widgets-${D.me?.role}-${D.me?.ref}`;
const CITIES = [["kochi", "Kakkanad, Kochi", 10.0159, 76.3419], ["tvm", "Thiruvananthapuram", 8.5241, 76.9366], ["kollam", "Kollam", 8.8932, 76.6141], ["kottayam", "Kottayam", 9.5916, 76.5222], ["alappuzha", "Alappuzha", 9.4981, 76.3388], ["thrissur", "Thrissur", 10.5276, 76.2144], ["palakkad", "Palakkad", 10.7867, 76.6548], ["kozhikode", "Kozhikode", 11.2588, 75.7804], ["kannur", "Kannur", 11.8745, 75.3704], ["bengaluru", "Bengaluru", 12.9716, 77.5946], ["chennai", "Chennai", 13.0827, 80.2707], ["mumbai", "Mumbai", 19.076, 72.8777], ["delhi", "New Delhi", 28.6139, 77.209]];
const city = () => CITIES.find(c => c[0] === widgetPrefs().city) || CITIES[0];
export function widgetPrefs() {
  let p = null; try { p = JSON.parse(localStorage.getItem(PK()) || "null"); } catch { /* start fresh */ }
  return { sky: true, next: true, notes: true, move: true, city: "kochi", ...(p && typeof p === "object" ? p : {}) };
}
export function setWidget(k, v) {
  try { localStorage.setItem(PK(), JSON.stringify({ ...widgetPrefs(), [k]: v })); } catch { /* storage full */ }
  if (k === "city") { weather = null; loadWeather(true); }
  build(true);
}

/* ---------------- India time ---------------- */
const FMT = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "long" });
function india(now = Date.now()) {
  const o = {}; FMT.formatToParts(now).forEach(p => (o[p.type] = p.value));
  return { iso: `${o.year}-${o.month}-${o.day}`, day: o.weekday, h: +o.hour, m: +o.minute, s: +o.second, min: +o.hour * 60 + +o.minute + +o.second / 60 };
}
const h12 = h => h % 12 || 12, two = n => String(n).padStart(2, "0");
const hm = min => `${h12(Math.floor(min / 60))}:${two(Math.floor(min % 60))} ${min >= 720 ? "PM" : "AM"}`;

/* ---------------- the real sun and moon ---------------- */
const R = Math.PI / 180;
/** Height of the sun above the horizon, in degrees. */
function sunAlt(ts, lat, lon) {
  const n = ts / 864e5 + 2440587.5 - 2451545, L = (280.46 + .9856474 * n) % 360, g = (357.528 + .9856003 * n) * R;
  const l = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = 23.439 * R;
  const dec = Math.asin(Math.sin(e) * Math.sin(l)), ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const lst = ((18.697374558 + 24.06570982441908 * n) % 24) * 15 * R + lon * R, H = lst - ra;
  return Math.asin(Math.sin(lat * R) * Math.sin(dec) + Math.cos(lat * R) * Math.cos(dec) * Math.cos(H)) / R;
}
/** Sunrise and sunset today, in minutes of India time. */
function sunTimes(ts, lat, lon) {
  const t = india(ts), midnight = ts - t.min * 60e3; let up = 360, down = 1080, prev = sunAlt(midnight + 180 * 60e3, lat, lon);
  for (let m = 182; m < 1320; m += 2) { const a = sunAlt(midnight + m * 60e3, lat, lon); if (prev < -.83 && a >= -.83) up = m; if (prev >= -.83 && a < -.83) down = m; prev = a; }
  return { up, down };
}
const moonAge = ts => (((ts / 864e5 - 10962.76) % 29.530588) + 29.530588) % 29.530588; // days since new moon (6 Jan 2000)

/* ---------------- live weather ---------------- */
const WK = "su-weather-v1", EVERY = 10 * 60e3;
let weather = null, asked = 0, failed = false;
const TEXT = c => c === 0 ? "Clear sky" : c === 1 ? "Mostly clear" : c === 2 ? "Partly cloudy" : c === 3 ? "Cloudy" : c === 45 || c === 48 ? "Misty" : c <= 57 ? "Drizzle" : c <= 63 ? "Rain" : c <= 67 ? "Heavy rain" : c <= 77 ? "Snow" : c === 80 ? "Light showers" : c <= 82 ? "Showers" : c <= 86 ? "Snow showers" : "Thunderstorm";
function cached() { try { const w = JSON.parse(localStorage.getItem(WK) || "null"); return w && w.city === city()[0] && isFinite(w.temp) ? w : null; } catch { return null; } }
async function loadWeather(force) {
  weather ||= cached();
  if (!widgetPrefs().sky || document.hidden || (!force && Date.now() - Math.max(asked, weather?.at || 0) < EVERY)) return;
  asked = Date.now();
  const c = city();
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${c[2]}&longitude=${c[3]}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,cloud_cover,wind_speed_10m,precipitation&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FKolkata&forecast_days=1`;
    const r = await fetch(u, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout?.(12000) });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json(), k = j.current, d = j.daily || {}, num = v => (isFinite(+v) && v !== null ? +v : null);
    if (num(k?.temperature_2m) === null) throw new Error("no reading");
    if (c[0] !== city()[0]) return; // the place was changed while we waited
    weather = { city: c[0], at: Date.now(), temp: num(k.temperature_2m), feels: num(k.apparent_temperature), hum: num(k.relative_humidity_2m), code: num(k.weather_code) ?? 0, cloud: num(k.cloud_cover) ?? 0, wind: num(k.wind_speed_10m), rain: num(k.precipitation) || 0, max: num(d.temperature_2m_max?.[0]), min: num(d.temperature_2m_min?.[0]), chance: num(d.precipitation_probability_max?.[0]) };
    failed = false;
    try { localStorage.setItem(WK, JSON.stringify(weather)); } catch { /* fine without */ }
  } catch { failed = true; }
  drawWeather(); scene?.dirty();
}

/* ---------------- colours of the sky, by height of the sun ---------------- */
const SKY = [ // height, top, middle, horizon, far hills, near trees, water
  [-18, "#060a1f", "#0d1536", "#1b2450", "#0c1230", "#05081a", "#0a1230"],
  [-10, "#0d1338", "#262557", "#50356e", "#161a40", "#080b22", "#161b45"],
  [-5, "#1f2560", "#6a3f79", "#c9665f", "#2b2450", "#0e0f2a", "#3b2f5c"],
  [-1, "#34397a", "#b35a72", "#f58b4c", "#4a2f58", "#15112c", "#7a4a60"],
  [3, "#46549a", "#d9766a", "#ffb052", "#6a3f5c", "#1d1530", "#a8635c"],
  [9, "#4a70b4", "#e39a77", "#ffc765", "#7b566a", "#26203a", "#b98465"],
  [17, "#4682c6", "#b9ab9c", "#ffd483", "#6a7288", "#23314a", "#8c9a96"],
  [28, "#2f7dcd", "#6fb0e4", "#d8e6e4", "#5f8aa8", "#1d4147", "#4d93b4"],
  [55, "#1d6cc2", "#4d9ee0", "#bfe0f3", "#5490b4", "#194a48", "#3c8cba"]
];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const css = (c, a = 1) => `rgba(${c.map(Math.round).join(",")},${a})`;
function palette(alt, w) {
  let i = 0; while (i < SKY.length - 2 && alt > SKY[i + 1][0]) i++;
  const a = SKY[i], b = SKY[i + 1], k = Math.max(0, Math.min(1, (alt - a[0]) / (b[0] - a[0])));
  let p = [1, 2, 3, 4, 5, 6].map(n => mix(rgb(a[n]), rgb(b[n]), k));
  const wet = w && w.code >= 51, grey = w ? Math.min(.72, (w.cloud / 100) * .42 + (wet ? .3 : 0)) : 0; // cloud takes the colour out of the sky
  if (grey) { const g = alt > 0 ? [116, 132, 150] : [28, 32, 48]; p = p.map((c, n) => mix(c, g, n < 3 ? grey : grey * .45)); }
  return p;
}

/* ---------------- the scene ---------------- */
let scene = null;
function makeScene(cv) {
  const g = cv.getContext("2d"), back = document.createElement("canvas"), front = document.createElement("canvas");
  let W = 0, H = 0, S = 1, raf = 0, last = 0, key = "", seen = true, gone = false, st = {};
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stars = Array.from({ length: 70 }, () => [rnd(), rnd() * .62, .5 + rnd() * 1.1, rnd() * 6.3]);
  const clouds = Array.from({ length: 7 }, (_, i) => ({ x: rnd(), y: .1 + rnd() * .34, s: .55 + rnd() * .8, v: .0018 + rnd() * .0026, n: i }));
  const drops = Array.from({ length: 90 }, () => [rnd(), rnd(), .7 + rnd() * .6]);
  const birds = Array.from({ length: 5 }, (_, i) => [i * .035 + rnd() * .012, Math.abs(i - 2) * .022 + rnd() * .012, rnd() * 6]);
  let puff = null, shoot = null, flash = 0, nextFlash = 6;

  function cloudSprite(tone) { // one soft cloud, drawn once and reused
    const c = document.createElement("canvas"); c.width = 260; c.height = 110; const x = c.getContext("2d");
    [[70, 70, 34], [110, 52, 42], [152, 58, 38], [192, 74, 28], [130, 78, 40], [92, 80, 32]].forEach(([a, b, r]) => { const q = x.createRadialGradient(a, b - r * .25, r * .1, a, b, r); q.addColorStop(0, css(tone, .8)); q.addColorStop(.45, css(tone, .5)); q.addColorStop(1, css(tone, 0)); x.fillStyle = q; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); });
    return c;
  }
  function palm(x, bx, by, h, lean) {
    x.lineCap = "round"; x.lineWidth = Math.max(1.6, h * .035); x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + lean * .2, by - h * .6, bx + lean, by - h); x.stroke();
    const tx = bx + lean, ty = by - h;
    for (const [a, l] of [[-2.9, .42], [-2.45, .46], [-1.95, .4], [-1.3, .38], [-.8, .44], [-.3, .46], [.12, .38], [3.05, .36]]) {
      const ex = tx + Math.cos(a) * h * l, ey = ty + Math.sin(a) * h * l * .62 + h * .13, mx = tx + Math.cos(a) * h * l * .55, my = ty + Math.sin(a) * h * l * .85 - h * .03;
      x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(mx, my, ex, ey); x.quadraticCurveTo(mx, my + h * .085, tx, ty + h * .02); x.fill();
    }
  }
  /** Sky, hills and trees change slowly, so they are drawn once a minute and reused. */
  function layers(p) {
    [back, front].forEach(c => { c.width = Math.round(W * S); c.height = Math.round(H * S); });
    const b = back.getContext("2d"), f = front.getContext("2d"), hz = H * .74;
    b.scale(S, S); f.scale(S, S);
    const q = b.createLinearGradient(0, 0, 0, hz); q.addColorStop(0, css(p[0])); q.addColorStop(.58, css(p[1])); q.addColorStop(1, css(p[2])); b.fillStyle = q; b.fillRect(0, 0, W, H);
    // far hills, then the near bank with coconut palms
    f.fillStyle = css(mix(p[3], p[2], .28)); f.beginPath(); f.moveTo(0, hz); for (let i = 0; i <= 40; i++) { const x = (i / 40) * W; f.lineTo(x, hz - H * (.055 + .045 * Math.sin(i * .31 + 1) + .025 * Math.sin(i * .83))); } f.lineTo(W, hz); f.fill();
    f.fillStyle = css(p[3]); f.beginPath(); f.moveTo(0, hz); for (let i = 0; i <= 50; i++) { const x = (i / 50) * W; f.lineTo(x, hz - H * (.022 + .022 * Math.abs(Math.sin(i * .55)) + .012 * Math.sin(i * 1.7))); } f.lineTo(W, hz); f.fill();
    const w = f.createLinearGradient(0, hz, 0, H); w.addColorStop(0, css(mix(p[5], p[2], .45))); w.addColorStop(.35, css(p[5])); w.addColorStop(1, css(mix(p[5], [6, 10, 30], .62))); f.fillStyle = w; f.fillRect(0, hz, W, H - hz);
    f.fillStyle = f.strokeStyle = css(p[4]);
    const u = Math.min(H, W * .55);
    f.beginPath(); f.moveTo(W, hz - H * .05); f.quadraticCurveTo(W * .86, hz - H * .045, W * .74, hz + H * .012); f.quadraticCurveTo(W * .88, hz + H * .035, W, hz + H * .05); f.fill();
    palm(f, W * .955, hz - H * .015, u * .27, -u * .05); palm(f, W * .905, hz, u * .2, u * .03); palm(f, W * .865, hz + 1, u * .15, -u * .035);
  }
  function resize() {
    const r = cv.getBoundingClientRect(); if (!r.width) return false;
    const s = Math.min(2, devicePixelRatio || 1);
    if (Math.abs(r.width - W) > 1 || Math.abs(r.height - H) > 1 || s !== S) { W = r.width; H = r.height; S = s; cv.width = Math.round(W * S); cv.height = Math.round(H * S); key = ""; }
    return true;
  }
  function draw(now) {
    if (!resize()) return;
    const ts = Date.now(), c = city(), w = weather, t = india(ts), k = `${t.h}:${t.m}|${W}x${H}|${w?.at || 0}|${c[0]}`;
    if (k !== key) { key = k; const alt = sunAlt(ts, c[2], c[3]); st = { alt, p: palette(alt, w), sun: sunTimes(ts, c[2], c[3]) }; layers(st.p); puff = cloudSprite(alt > 12 ? [255, 255, 255] : alt > -4 ? mix(st.p[2], [255, 226, 214], .45) : [70, 80, 120]); }
    const { alt, p, sun } = st, hz = H * .74, sec = now / 1000, still = !moving();
    g.setTransform(S, 0, 0, S, 0, 0); g.drawImage(back, 0, 0, W, H);
    const cloud = w ? w.cloud / 100 : .2, night = Math.max(0, Math.min(1, (-alt - 4) / 8));
    if (night) { g.fillStyle = "#fff"; stars.forEach(([x, y, r, o]) => { g.globalAlpha = night * (1 - cloud * .8) * (still ? .75 : .5 + .45 * Math.sin(sec * 1.3 + o)); g.beginPath(); g.arc(x * W, y * H, r, 0, 7); g.fill(); }); g.globalAlpha = 1; }
    // the sun climbs and sets along an arc; at night the moon follows the same path
    const day = t.min >= sun.up - 14 && t.min <= sun.down + 14, len = 1440 - (sun.down - sun.up);
    const f = day ? (t.min - sun.up) / (sun.down - sun.up) : ((t.min - sun.down + 1440) % 1440) / len;
    const bx = W * (.42 + .34 * f) /* the gap between the clock and the temperature */, by = hz - Math.sin(Math.max(-.03, Math.min(1.03, f)) * Math.PI) * hz * .76 + (f < 0 || f > 1 ? H * .03 : 0);
    if (day) {
      const low = Math.max(0, Math.min(1, (18 - alt) / 18)), r = Math.min(W, H) * (.062 + .03 * low), col = mix([255, 252, 226], [255, 158, 74], low), dim = 1 - cloud * .5;
      const gl = r * (5 + 3.4 * low) * (still ? 1 : 1 + .03 * Math.sin(sec * .9)), q = g.createRadialGradient(bx, by, r * .4, bx, by, gl); q.addColorStop(0, css(col, .85 * dim)); q.addColorStop(.35, css(col, .28 * dim)); q.addColorStop(1, css(col, 0)); g.fillStyle = q; g.fillRect(bx - gl, by - gl, gl * 2, gl * 2);
      g.globalAlpha = cloud > .8 ? .22 : 1 - cloud * .3; g.fillStyle = css(mix(col, [255, 255, 255], .3 * (1 - low))); g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill(); g.globalAlpha = 1;
    } else {
      const r = Math.min(W, H) * .07, ph = moonAge(ts) / 29.530588, gl = r * 5, q = g.createRadialGradient(bx, by, r, bx, by, gl), lit = (1 - Math.cos(ph * 2 * Math.PI)) / 2; q.addColorStop(0, `rgba(214,224,255,${.12 + .22 * lit})`); q.addColorStop(1, "rgba(214,224,255,0)"); g.fillStyle = q; g.fillRect(bx - gl, by - gl, gl * 2, gl * 2);
      g.fillStyle = "rgba(200,212,245,.16)"; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill();
      g.globalAlpha = 1 - cloud * .65; const wax = ph < .5, e = Math.cos(ph * 2 * Math.PI); // today's real phase
      g.fillStyle = "#f3f1e2"; g.beginPath(); g.arc(bx, by, r, -Math.PI / 2, Math.PI / 2, !wax); g.ellipse(bx, by, Math.abs(e) * r, r, 0, Math.PI / 2, -Math.PI / 2, wax ? e > 0 : e < 0); g.fill(); g.globalAlpha = 1;
      if (!still && cloud < .5) { if (!shoot && Math.random() < .0016) shoot = { x: W * (.25 + Math.random() * .45), y: H * (.05 + Math.random() * .15), t: sec }; if (shoot) { const a = (sec - shoot.t) / .8; if (a > 1) shoot = null; else { const x = shoot.x + a * W * .2, y = shoot.y + a * H * .16, l = g.createLinearGradient(x - W * .07, y - H * .056, x, y); l.addColorStop(0, "rgba(255,255,255,0)"); l.addColorStop(1, `rgba(255,255,255,${.9 * (1 - a)})`); g.strokeStyle = l; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - W * .07, y - H * .056); g.lineTo(x, y); g.stroke(); } } }
    }
    const nC = Math.round(1 + cloud * 6), scale = Math.max(.7, H / 230);
    clouds.slice(0, nC).forEach(o => { const x = ((o.x + (still ? 0 : sec * o.v)) % 1.3 - .15) * W, wd = 170 * o.s * scale; g.globalAlpha = (alt > -4 ? .82 : .5) * (.45 + cloud * .5); g.drawImage(puff, x - wd / 2, o.y * H - wd * .2, wd, wd * .42); }); g.globalAlpha = 1;
    if (alt > -3 && alt < 40 && !(w && w.code >= 51)) { const fx = ((still ? .55 : sec * .012) % 1.3 - .1) * W; g.strokeStyle = css(p[4], .75); g.lineWidth = 1.5; birds.forEach(([a, b, o]) => { const x = fx - a * W, y = H * .3 + b * H, u = 4.5 * scale, fl = still ? .5 : Math.sin(sec * 5 + o) * .7 + .2; g.beginPath(); g.moveTo(x - u, y - u * fl); g.quadraticCurveTo(x - u * .3, y - u * .15, x, y); g.quadraticCurveTo(x + u * .3, y - u * .15, x + u, y - u * fl); g.stroke(); }); }
    g.drawImage(front, 0, 0, W, H);
    // light on the water, and one small boat going home
    const lc = day ? mix([255, 246, 214], [255, 176, 92], Math.max(0, Math.min(1, (18 - alt) / 18))) : [205, 217, 250], str = (day ? .6 : .34) * (1 - cloud * .55);
    for (let i = 0; i < 9; i++) { const y = hz + 3 + i * i * .36 * (H / 230) + i * 2.2, wd = (8 + i * 5.5) * scale * (still ? 1 : .75 + .35 * Math.sin(sec * 1.7 + i * 1.9)); g.fillStyle = css(lc, str * (1 - i / 11)); g.fillRect(bx - wd / 2 + (still ? 0 : Math.sin(sec * 1.1 + i) * 3), y, wd, 1.5); }
    { const x = ((still ? .52 : .15 + sec * .0035) % 1.2 - .1) * W, y = hz + H * .075 + (still ? 0 : Math.sin(sec * .9) * .9), u = 15 * scale; g.fillStyle = css(p[4]); g.beginPath(); g.moveTo(x - u * 1.5, y - u * .32); g.quadraticCurveTo(x, y + u * .42, x + u * 1.5, y - u * .36); g.quadraticCurveTo(x, y + u * .02, x - u * 1.5, y - u * .32); g.fill(); g.fillRect(x - u * .1, y - u * .62, u * .17, u * .62); g.beginPath(); g.arc(x - u * .01, y - u * .74, u * .15, 0, 7); g.fill(); g.strokeStyle = css(p[4]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - u * .35, y - u * 1.05); g.lineTo(x + u * .5, y + u * .2); g.stroke(); }
    if (w && (w.code === 45 || w.code === 48)) { const q = g.createLinearGradient(0, H * .35, 0, H * .9); q.addColorStop(0, "rgba(225,230,238,0)"); q.addColorStop(.55, "rgba(225,230,238,.42)"); q.addColorStop(1, "rgba(225,230,238,.08)"); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    if (w && w.code >= 51 && !(w.code >= 71 && w.code <= 77)) { const n = w.code <= 57 ? 34 : w.code >= 65 ? 90 : 60; g.strokeStyle = "rgba(220,232,250,.42)"; g.lineWidth = 1; g.beginPath(); drops.slice(0, n).forEach(([x, y, v]) => { const yy = ((y + (still ? 0 : sec * v * 1.5)) % 1) * H, xx = x * W * 1.08 - yy * .1; g.moveTo(xx, yy); g.lineTo(xx - 1.4, yy + 11 * v); }); g.stroke(); }
    if (w && w.code >= 95 && !still) { if (sec > nextFlash) { flash = 1; nextFlash = sec + 9 + Math.random() * 9; } if (flash > .02) { g.fillStyle = `rgba(226,230,255,${flash * .2})`; g.fillRect(0, 0, W, H); flash *= .86; } } // one soft, rare glow: never a strobe
    // keeps the white figures readable on a pale sky
    const q = g.createLinearGradient(0, 0, W * .8, 0); q.addColorStop(0, "rgba(8,12,38,.46)"); q.addColorStop(.6, "rgba(8,12,38,.16)"); q.addColorStop(1, "rgba(8,12,38,0)"); g.fillStyle = q; g.fillRect(0, 0, W, H);
    const v = g.createLinearGradient(0, H * .7, 0, H); v.addColorStop(0, "rgba(6,10,30,0)"); v.addColorStop(1, "rgba(6,10,30,.5)"); g.fillStyle = v; g.fillRect(0, H * .7, W, H * .3);
    cv.dataset.alt = alt.toFixed(1);
  }
  const moving = () => widgetPrefsNow.move && !calm();
  function loop(now) { raf = 0; if (gone) return; if (cv.isConnected && seen && !document.hidden) { if (now - last > 32) { last = now; draw(now); } if (moving()) raf = requestAnimationFrame(loop); } }
  const wake = () => { if (!raf && !gone) raf = requestAnimationFrame(loop); };
  const io = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; if (seen) wake(); }); io.observe(cv);
  const ro = new ResizeObserver(() => { last = 0; wake(); }); ro.observe(cv);
  return { wake: () => { last = 0; wake(); }, dirty: () => { key = ""; last = 0; wake(); }, stop: () => { gone = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); } };
}

/* ---------------- the widgets ---------------- */
let row = null, rowFor = "", widgetPrefsNow = { move: true };
const shut = (k, name) => `<button type="button" class="icon-btn wcard__x" data-wx="${k}" aria-label="Close ${name}">${icon("x")}</button>`;
const skyHtml = () => `<section class="wsky" aria-label="Time and weather in India"><canvas aria-hidden="true"></canvas>
  <div class="wsky__l"><p class="wsky__d" data-wd></p><p class="wsky__c" role="timer" aria-live="off"><span data-wh></span><i data-ws></i><em data-wa></em></p><p class="wsky__p">India, ${esc(city()[1])}</p></div>
  <div class="wsky__r" data-ww></div><p class="wsky__f" data-wf></p>
  <button type="button" class="wsky__b" data-wset aria-label="Widget settings" aria-haspopup="menu">${icon("settings")}</button><button type="button" class="wsky__b wsky__x" data-wx="sky" aria-label="Close time and weather">${icon("x")}</button></section>`;
function drawWeather() {
  const el = row && $("[data-ww]", row); if (!el) return;
  const w = weather;
  el.innerHTML = w ? `<b>${Math.round(w.temp)}°</b><span>${esc(TEXT(w.code))}</span>${w.max != null ? `<small>High ${Math.round(w.max)}°, low ${Math.round(w.min)}°</small>` : ""}` : `<small>${failed ? "Weather is not available right now" : "Getting the weather"}</small>`;
  const c = city(), s = sunTimes(Date.now(), c[2], c[3]), now = india().min, bits = [now < s.up || now > s.down ? `Sunrise ${hm(s.up)}` : `Sunset ${hm(s.down)}`];
  if (w) { if (w.feels != null) bits.push(`Feels like ${Math.round(w.feels)}°`); if (w.hum != null) bits.push(`Humidity ${Math.round(w.hum)}%`); if (w.chance != null) bits.push(`Rain ${Math.round(w.chance)}%`); if (Date.now() - w.at > 45 * 60e3) bits.push(`Reading from ${hm(india(w.at).min)}`); }
  $("[data-wf]", row).innerHTML = bits.map(b => `<span>${esc(b)}</span>`).join("");
}
let shownMin = -1;
/** Change the text in place: replacing nodes every second would wake the page's motion layer each time. */
const put = (el, v) => { const n = el.firstChild || el.appendChild(document.createTextNode("")); if (n.data === v) return false; n.data = v; return true; };
function tick() {
  if (!row?.isConnected || document.hidden) return;
  const h = $("[data-wh]", row); if (!h) return;
  const t = india(), sec = $("[data-ws]", row), txt = `${h12(t.h)}:${two(t.m)}`;
  put(h, txt); put($("[data-wa]", row), t.h >= 12 ? "PM" : "AM");
  if (put(sec, two(t.s))) { if (!calm() && widgetPrefsNow.move) sec.animate([{ transform: "translateY(28%)", opacity: .2 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.16,1,.3,1)" }); }
  if (t.m !== shownMin) { shownMin = t.m; put($("[data-wd]", row), `${t.day}, ${fmtDate(t.iso, { noYear: true })}`); drawWeather(); scene?.wake(); loadWeather(); }
}
setInterval(tick, 250);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { tick(); scene?.wake(); loadWeather(); } });

function coming() {
  const t = today(), end = addDays(t, 120), out = [];
  Object.entries(D.db.settings.holidays).filter(([d]) => d >= t && d <= end).forEach(([d, n]) => out.push({ d, t: n, s: "Holiday", c: "hol" }));
  D.eventsForMe(t, end).forEach(e => out.push({ d: e.date, t: e.title, s: "Event", c: "ev" }));
  if (D.me.role !== "staff" || D.deptOf() === "teaching") { const by = {}; D.examsFor(D.myBatchIds()).filter(e => e.date >= t && e.date <= end && e.status === "upcoming").forEach(e => (by[e.date + e.title] ||= { d: e.date, t: e.title, n: [], s: "Exam", c: "ex" }).n.push(`${e.subject}`)); Object.values(by).forEach(x => out.push({ ...x, t: x.n.length > 1 ? `${x.n.length} exams, ${x.t}` : `${x.n[0]}, ${x.t}` })); }
  if (D.me.role === "parent") D.invoicesFor(D.myStudents().map(s => s.id)).filter(i => i.status === "unpaid" && i.due >= t).forEach(i => out.push({ d: i.due, t: i.title, s: "Fee due", c: "fee" }));
  return out.sort((a, b) => a.d.localeCompare(b.d)).slice(0, 3);
}
const nextHtml = () => { const l = coming(); return `<section class="wcard wnext"><header><h3>Coming up</h3><a class="link small" href="#/calendar">Calendar</a>${shut("next", "Coming up")}</header>${l.length ? `<ul>${l.map(x => { const n = daysBetween(today(), x.d); return `<li class="is-${x.c}"><b class="wnext__n">${n || ""}<small>${n === 0 ? "Today" : n === 1 ? "day" : "days"}</small></b><div><b>${esc(x.t)}</b><small>${esc(x.s)}, ${fmtDate(x.d, { day: true, noYear: true })}</small></div></li>`; }).join("")}</ul>` : `<p class="muted">Nothing in the next four months.</p>`}</section>`; };

const NK = () => `su-notes-${D.me?.role}-${D.me?.ref}`;
const notes = () => { try { const n = JSON.parse(localStorage.getItem(NK()) || "[]"); return Array.isArray(n) ? n.slice(0, 40) : []; } catch { return []; } };
const saveNotes = n => { try { localStorage.setItem(NK(), JSON.stringify(n.slice(0, 40))); } catch { /* full */ } };
const notesHtml = () => `<section class="wcard wnote"><header><h3>My notes</h3>${shut("notes", "My notes")}</header><ul data-nl></ul><form data-nf><input name="t" maxlength="140" placeholder="Only you see these" aria-label="New note" autocomplete="off"><button class="icon-btn" aria-label="Add note">${icon("plus")}</button></form></section>`;
function drawNotes(fresh) {
  const ul = row && $("[data-nl]", row); if (!ul) return;
  const l = notes();
  ul.innerHTML = l.map((n, i) => `<li class="${n.x ? "is-x" : ""} ${fresh && i === 0 ? "is-in" : ""}"><button type="button" class="wnote__k" data-nx="${i}" role="checkbox" aria-checked="${!!n.x}" aria-label="${esc(n.t)}">${icon("check")}</button><span contenteditable="plaintext-only" data-ne="${i}" role="textbox" aria-label="Edit note">${esc(n.t)}</span><button type="button" class="wnote__d" data-nd="${i}" aria-label="Delete note">${icon("x")}</button></li>`).join("") || `<li class="wnote__e">Write down anything you want to remember today.</li>`;
  $$("[data-nx]", ul).forEach(b => b.onclick = () => { const n = notes(), i = +b.dataset.nx; if (!n[i]) return; n[i].x = !n[i].x; saveNotes(n); b.setAttribute("aria-checked", !!n[i].x); b.closest("li").classList.toggle("is-x", n[i].x); });
  $$("[data-nd]", ul).forEach(b => b.onclick = () => { const n = notes(); n.splice(+b.dataset.nd, 1); saveNotes(n); drawNotes(); });
  $$("[data-ne]", ul).forEach(s => { s.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); s.blur(); } }; s.onblur = () => { const n = notes(), i = +s.dataset.ne, v = s.textContent.trim().slice(0, 140); if (!n[i] || n[i].t === v) return; if (v) n[i].t = v; else n.splice(i, 1); saveNotes(n); drawNotes(); }; });
}
function settings(btn) {
  const p = widgetPrefs(), sw = (k, l, ic) => `<button type="button" class="pop__i" data-w="${k}" role="switch" aria-checked="${p[k]}">${icon(ic)} ${l} <i class="tgl"></i></button>`;
  popover(btn, `<div class="pop__h"><div><b>Home widgets</b><small>Saved for you on this device</small></div></div>${sw("sky", "Time and weather", "sun")}${sw("next", "Coming up", "calendar")}${sw("notes", "My notes", "edit")}${sw("move", "Moving sky", "pulse")}
    <label class="wset__c"><span>Weather for</span><select data-wcity>${CITIES.map(c => `<option value="${c[0]}" ${c[0] === city()[0] ? "selected" : ""}>${esc(c[1])}</option>`).join("")}</select></label><p class="wset__s">Weather data by <a class="link" href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a></p>`, (el, close) => {
    $$("[data-w]", el).forEach(b => b.onclick = () => { const on = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", on); setWidget(b.dataset.w, on); if (!btn.isConnected) close(); });
    $("[data-wcity]", el).onchange = e => { setWidget("city", e.target.value); close(); };
  });
}
/** Build the row once and keep it, so live updates never restart the sky or lose a half-written note. */
function build(force) {
  const p = widgetPrefsNow = widgetPrefs(), k = [PK(), p.sky, p.next, p.notes, p.city].join();
  if (row && rowFor === k) { scene?.dirty(); return; }
  const old = row; scene?.stop(); scene = null; rowFor = k; shownMin = -1;
  row = document.createElement("div"); row.className = "wrow"; row.id = "widgets";
  row.classList.toggle("has-sky", p.sky);
  const any = p.sky || p.next || p.notes;
  row.innerHTML = any ? `${p.sky ? skyHtml() : ""}${p.next ? `<div data-wnx>${nextHtml()}</div>` : ""}${p.notes ? notesHtml() : ""}${p.sky ? "" : `<button type="button" class="wrow__s icon-btn" data-wset aria-label="Widget settings" title="Widget settings">${icon("settings")}</button>`}` : `<button type="button" class="btn btn--ghost btn--sm" data-wset>${icon("sun")} Turn on home widgets</button>`;
  row.classList.toggle("is-off", !any);
  $$("[data-wset]", row).forEach(b => b.onclick = () => settings(b));
  row.addEventListener("click", e => { const b = e.target.closest("[data-wx]"); if (b) { setWidget(b.dataset.wx, false); toast("Closed. Turn it on again from the settings button, or from your name at the top.", "info"); } });
  const f = $("[data-nf]", row); if (f) f.onsubmit = e => { e.preventDefault(); const v = f.t.value.trim(); if (!v) return; saveNotes([{ t: v }, ...notes()]); f.reset(); drawNotes(true); };
  drawNotes();
  if (force && old?.isConnected) old.replaceWith(row);
  if (p.sky) { scene = makeScene($("canvas", row)); weather ||= cached(); drawWeather(); loadWeather(); }
  if (row.isConnected) tick();
}
/** Called each time a home page is drawn: puts the row under the greeting. */
export function mountWidgets(el) {
  if (!D.me) return;
  build();
  const nx = $("[data-wnx]", row), h = nx && nextHtml(); if (nx && nx._h !== h) { nx._h = h; nx.innerHTML = h; }
  const first = $(":scope > .ph, :scope > .hero", el) || el.firstElementChild;
  first ? first.after(row) : el.prepend(row);
  tick(); scene?.wake();
}
