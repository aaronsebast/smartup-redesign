/* Smart Up portal — small shared helpers */

export const $ = (s, c = document) => c.querySelector(s);
export const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

/** Escape any value for safe insertion into HTML. */
export function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

export const uid = (p = "id") => p + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- dates (local time, ISO yyyy-mm-dd strings) ---------- */
export function iso(d = new Date()) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}
export const today = () => iso(new Date());
export function parseISO(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
export function addDays(s, n) { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); }
export function dow(s) { return parseISO(s).getDay(); } // 0 Sun..6 Sat
export function daysBetween(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 86400000); }
export function eachDay(from, to, fn) { for (let d = from; d <= to; d = addDays(d, 1)) fn(d); }
export function monthKey(s) { return s.slice(0, 7); }
export function monthStart(s) { return s.slice(0, 8) + "01"; }
export function monthEnd(s) { const d = parseISO(monthStart(s)); d.setMonth(d.getMonth() + 1); d.setDate(0); return iso(d); }
export function addMonths(s, n) { const d = parseISO(monthStart(s)); d.setMonth(d.getMonth() + n); return iso(d); }

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const DAYS = DAY;
export function fmtDate(s, opt = {}) {
  if (!s) return "—";
  const d = parseISO(s.slice(0, 10));
  const base = `${d.getDate()} ${MON[d.getMonth()]}${opt.noYear ? "" : " " + d.getFullYear()}`;
  return opt.day ? `${opt.long ? DAYL[d.getDay()] : DAY[d.getDay()]}, ${base}` : base;
}
export function fmtMonth(s) { const d = parseISO(monthStart(s)); return `${MONTH[d.getMonth()]} ${d.getFullYear()}`; }
export function fmtTime(t) {
  if (!t) return "—";
  let [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ap}`;
}
export function fmtStamp(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  return `${fmtDate(iso(d))}, ${fmtTime(`${d.getHours()}:${d.getMinutes()}`)}`;
}
export function ago(ts) {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 45) return "just now";
  if (s < 3600) return Math.round(s / 60) + " min ago";
  if (s < 86400) return Math.round(s / 3600) + " h ago";
  if (s < 86400 * 7) return Math.round(s / 86400) + " d ago";
  return fmtDate(iso(new Date(ts)));
}
export function nowHM() { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; }
export function toMin(t) { const [h, m] = t.split(":").map(Number); return h * 60 + m; }

/* ---------- numbers ---------- */
export const money = n => "₹" + Math.round(n || 0).toLocaleString("en-IN");
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export function grade(p) {
  if (p >= 90) return "A+"; if (p >= 80) return "A"; if (p >= 70) return "B+"; if (p >= 60) return "B";
  if (p >= 50) return "C+"; if (p >= 40) return "C"; if (p >= 30) return "D+"; if (p >= 20) return "D"; return "E";
}

/* ---------- misc ---------- */
export function initials(name) { return String(name).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join(""); }
export function debounce(fn, ms = 200) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
export function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function hashStr(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function isURL(v) { try { const u = new URL(v); return u.protocol === "https:"; } catch { return false; } }
/**
 * Save a file on any device.
 * Computers: downloads straight away.
 * Phones & tablets (iOS/Android, including in-app browsers that ignore normal downloads):
 * shows a small sheet with a direct "Download" link the person taps, plus "Share / Save to Files"
 * through the system share sheet when the browser supports it.
 */
export function download(name, content, type = "text/plain") {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const touch = matchMedia("(pointer: coarse)").matches || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  if (!touch) {
    const a = document.createElement("a"); a.href = url; a.download = name; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    return;
  }
  saveSheet(name, blob, url);
}
function saveSheet(name, blob, url) {
  document.querySelector(".dlsheet")?.remove();
  let file = null;
  try { file = new File([blob], name, { type: blob.type || "application/octet-stream" }); } catch { /* old browsers */ }
  const canShare = !!(file && navigator.canShare && navigator.share && (() => { try { return navigator.canShare({ files: [file] }); } catch { return false; } })());
  const ext = (name.split(".").pop() || "").toLowerCase();
  const kind = { xlsx: "Excel workbook", csv: "Spreadsheet", pdf: "PDF document", html: "Document", json: "Backup file" }[ext] || "File";
  const size = blob.size > 1048576 ? (blob.size / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(blob.size / 1024)) + " KB";
  const el = document.createElement("div");
  el.className = "dlsheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Save file");
  el.innerHTML = `<div class="dlsheet__bg" data-x></div><div class="dlsheet__p">
    <div class="dlsheet__f"><span class="dlsheet__ic ${ext === "xlsx" || ext === "csv" ? "is-xl" : ""}">${ext ? ext.toUpperCase().slice(0, 4) : "FILE"}</span><div><b></b><small>${kind} · ${size} · ready</small></div></div>
    <a class="btn btn--primary dlsheet__go" download>Download</a>
    ${canShare ? `<button type="button" class="btn btn--ghost dlsheet__sh">Share / Save to Files</button>` : ""}
    <button type="button" class="btn btn--ghost dlsheet__x" data-x>Close</button>
    <p class="dlsheet__n">${canShare ? "If Download does nothing in your browser, use Share and choose “Save to Files” or open it in Excel / Sheets." : "Your browser will save the file to Downloads."}</p></div>`;
  el.querySelector("b").textContent = name;
  const go = el.querySelector(".dlsheet__go"); go.href = url; go.setAttribute("download", name);
  const close = () => { el.classList.remove("on"); setTimeout(() => el.remove(), 250); setTimeout(() => URL.revokeObjectURL(url), 120000); };
  go.addEventListener("click", () => setTimeout(close, 600));
  el.querySelectorAll("[data-x]").forEach(x => x.addEventListener("click", close));
  el.querySelector(".dlsheet__sh")?.addEventListener("click", async () => {
    try { await navigator.share({ files: [file], title: name }); close(); }
    catch (e) { if (e?.name !== "AbortError") go.click(); }
  });
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("on"));
  go.focus({ preventScroll: true });
}

/** Avatar as an SVG data URI (used as staff "profile picture" in the demo). */
export function avatar(name, hue) {
  const h = hue ?? hashStr(name) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},55%,58%)"/><stop offset="1" stop-color="hsl(${(h + 40) % 360},60%,38%)"/></linearGradient></defs><rect width="96" height="96" rx="48" fill="url(#g)"/><circle cx="48" cy="38" r="17" fill="rgba(255,255,255,.9)"/><path d="M16 86c4-18 17-27 32-27s28 9 32 27" fill="rgba(255,255,255,.9)"/></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

export async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}
