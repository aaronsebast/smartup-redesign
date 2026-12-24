/* Smart Up portal — UI kit: icons, modal, double-confirm, toasts, tables, charts, calendar. */
import { $, $$, esc, fmtDate, fmtMonth, parseISO, iso, monthStart, monthEnd, addDays, dow, today, initials, download, money } from "./util.js";
import { getFile, putFile, MAX_UPLOAD, ACCEPT } from "./files.js";
import { uid } from "./util.js";
import { xlsx, cellValue } from "./xlsx.js";

/* ---------------- icons (1.6px stroke line set) ---------------- */
const P = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  calendar: "M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 10h16M9 2v4M15 2v4",
  check: "M20 6 9 17l-5-5",
  checks: "M3 12.5 7 16.5 15 8.5M11 15.5l1 1 8-8",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  file: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  wallet: "M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14.5h.01",
  bell: "M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 21a1.9 1.9 0 0 0 3.4 0",
  chat: "M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  upload: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  alert: "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01",
  star: "m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z",
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  plus: "M12 5v14M5 12h14",
  x: "M18 6 6 18M6 6l12 12",
  spark: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  enter: "M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3",
  flagx: "M4 21V4h11l-1.5 4L15 12H4M19 3l-4 4M15 3l4 4",
  menu: "M3 6h18M3 12h18M3 18h18",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
  sparkles: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9zM5 2l.7 1.6L7.3 4.3l-1.6.7L5 6.6l-.7-1.6L2.7 4.3l1.6-.7z",
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  video: "M23 7l-7 5 7 5zM14 5H3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z",
  pin: "M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  trash: "M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6",
  edit: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  eye: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  activity: "M22 12h-4l-3 9L9 3l-3 9H2",
  inbox: "M22 12h-6l-2 3h-4l-2-3H2M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z",
  clipboard: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 2h6v4H9zM9 12h6M9 16h4",
  receipt: "M4 2v20l3-2 3 2 3-2 3 2 3-2 1 .7V2l-1 .7-3-2-3 2-3-2-3 2-3-2zM8 8h8M8 12h8M8 16h5",
  layers: "M12 2 2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3.5 6 3.5 9s-.5 6-3.5 9c-3-3-3.5-6-3.5-9S9 6 12 3z",
  send: "M22 2 11 13M22 2l-7 20-4-9-9-4z",
  refresh: "M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15",
  archive: "M21 8v13H3V8M1 3h22v5H1zM10 12h4",
  camera: "M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  flag: "M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7",
  briefcase: "M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2zM16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z",
  chevron: "M9 18l6-6-6-6",
  back: "M15 18l-6-6 6-6",
  print: "M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z",
  megaphone: "M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13",
  tool: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z",
  rupee: "M6 3h12M6 8h12M6 13l8.5 8M6 13h3a5 5 0 0 0 0-10",
  sheet: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8.5 12.5l5 6M13.5 12.5l-5 6",
  pulse: "M2 12h4l2.5-6 4 13 3-9 1.5 2H22"
};
export const icon = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.help}"/></svg>`;

/* ---------------- toasts ---------------- */
export function toast(msg, type = "ok", ms = 4200) {
  let box = $("#toasts");
  if (!box) { box = document.createElement("div"); box.id = "toasts"; box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
  const t = document.createElement("div");
  t.className = `toast toast--${type}`;
  t.style.setProperty("--ms", ms + "ms");
  t.innerHTML = `${icon(type === "err" ? "alert" : type === "urgent" ? "flag" : type === "info" ? "bell" : "check")}<span>${esc(msg)}</span><button type="button" class="toast__x" aria-label="Close message">${icon("x")}</button>`;
  box.appendChild(t);
  const bye = () => { t.classList.remove("in"); setTimeout(() => t.remove(), 300); };
  $(".toast__x", t).onclick = bye;
  requestAnimationFrame(() => t.classList.add("in"));
  setTimeout(bye, ms);
}

/* ---------------- modal ---------------- */
let lastFocus = null;
export function modal({ title, body, foot = "", wide = false, onMount, kicker = "" }) {
  lastFocus = document.activeElement;
  const wrap = document.createElement("div");
  wrap.className = "mdl";
  wrap.innerHTML = `<div class="mdl__scrim" data-close></div>
  <div class="mdl__card ${wide ? "mdl__card--wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="mdlT">
    <header class="mdl__head"><div>${kicker ? `<div class="kicker">${esc(kicker)}</div>` : ""}<h3 id="mdlT">${esc(title)}</h3></div><button class="icon-btn" data-close aria-label="Close">${icon("x")}</button></header>
    <div class="mdl__body">${body}</div>${foot ? `<footer class="mdl__foot">${foot}</footer>` : ""}
  </div>`;
  document.body.appendChild(wrap);
  document.body.classList.add("has-modal");
  requestAnimationFrame(() => wrap.classList.add("in"));
  const close = () => {
    wrap.classList.remove("in");
    setTimeout(() => { wrap.remove(); if (!$(".mdl")) document.body.classList.remove("has-modal"); lastFocus?.focus?.(); }, 200);
    document.removeEventListener("keydown", key);
  };
  const key = e => {
    if (e.key === "Escape") close();
    if (e.key === "Tab") { // keep focus inside the dialog
      const f = $$("button,input,select,textarea,a[href]", wrap).filter(x => !x.disabled && x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  };
  document.addEventListener("keydown", key);
  $$("[data-close]", wrap).forEach(b => b.addEventListener("click", close));
  const first = $("input:not([type=hidden]),select,textarea", $(".mdl__body", wrap)) || $(".mdl__foot .btn", wrap) || $("[data-close].icon-btn", wrap);
  setTimeout(() => first?.focus(), 60);
  onMount?.(wrap, close);
  return { el: wrap, close };
}

/** Run a form inside a modal; `submit(data, el)` may throw to show an inline error. */
export function formModal({ title, kicker, fields, submitLabel = "Save", wide, submit, note = "", onMount }) {
  return modal({
    title, kicker, wide,
    body: `<form class="form" id="mf" novalidate>${note ? `<p class="note">${note}</p>` : ""}${fields}<p class="form__err" role="alert" hidden></p></form>`,
    foot: `<button class="btn btn--ghost" data-close type="button">Cancel</button><button class="btn btn--primary" type="submit" form="mf">${esc(submitLabel)}</button>`,
    onMount(el, close) {
      const f = $("#mf", el);
      f.addEventListener("submit", async e => {
        e.preventDefault();
        const err = $(".form__err", f);
        err.hidden = true;
        const btn = $(".mdl__foot .btn--primary", el);
        btn.disabled = true;
        try {
          const data = Object.fromEntries(new FormData(f).entries());
          const keep = await submit(data, el, f);
          if (keep !== false) close();
        } catch (ex) {
          err.textContent = ex.message || String(ex); err.hidden = false;
        } finally { btn.disabled = false; }
      });
      onMount?.(el, close);
    }
  });
}

/**
 * Two-step confirmation used for money and destructive actions.
 * Step 1 shows the summary; step 2 asks for an explicit final confirmation.
 */
export function confirm2({ title, summary, check, step2, okLabel = "Confirm", danger = false, kicker = "Needs confirmation" }) {
  return new Promise(resolve => {
    let done = false;
    const m = modal({
      title, kicker,
      body: `<div class="c2"><div class="c2__steps"><span class="on">1 · Review</span><span>2 · Confirm</span></div><div class="c2__s1">${summary}</div>
        <div class="c2__s2" hidden>${step2 || ""}${check ? `<label class="chk"><input type="checkbox" id="c2chk"><span>${esc(check)}</span></label>` : ""}</div></div>`,
      foot: `<button class="btn btn--ghost" data-close>Cancel</button><button class="btn ${danger ? "btn--danger" : "btn--primary"}" id="c2go">Continue</button>`,
      onMount(el, close) {
        let step = 1;
        const go = $("#c2go", el), chk = $("#c2chk", el);
        const sync = () => { go.disabled = step === 2 && chk && !chk.checked; };
        chk?.addEventListener("change", sync);
        go.addEventListener("click", () => {
          if (step === 1) {
            step = 2; $(".c2__s2", el).hidden = false; $(".c2__s1", el).classList.add("dim");
            $$(".c2__steps span", el)[1].classList.add("on");
            go.textContent = okLabel; sync(); go.focus();
          } else { done = true; resolve(true); close(); }
        });
        const obs = new MutationObserver(() => { if (!document.body.contains(el)) { obs.disconnect(); if (!done) resolve(false); } });
        obs.observe(document.body, { childList: true });
      }
    });
    return m;
  });
}
export function confirm1(title, text, okLabel = "Confirm", danger = false) {
  return new Promise(resolve => {
    let done = false;
    modal({
      title, body: `<p>${text}</p>`,
      foot: `<button class="btn btn--ghost" data-close>Cancel</button><button class="btn ${danger ? "btn--danger" : "btn--primary"}" id="c1go">${esc(okLabel)}</button>`,
      onMount(el, close) {
        $("#c1go", el).addEventListener("click", () => { done = true; resolve(true); close(); });
        const obs = new MutationObserver(() => { if (!document.body.contains(el)) { obs.disconnect(); if (!done) resolve(false); } });
        obs.observe(document.body, { childList: true });
      }
    });
  });
}

/* ---------------- form fields ---------------- */
export function field(label, input, hint = "") { return `<label class="fld"><span class="fld__l">${esc(label)}</span>${input}${hint ? `<small class="fld__h">${hint}</small>` : ""}</label>`; }
export const inp = (name, attrs = "") => `<input name="${name}" ${attrs}>`;
export function sel(name, options, value = "", attrs = "") {
  return `<select name="${name}" ${attrs}>${options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(value) ? " selected" : ""}>${esc(l)}</option>`; }).join("")}</select>`;
}

/* ---------------- small components ---------------- */
const SAFE_PHOTO = /^(data:image\/(svg\+xml|png|jpeg|webp)[;,]|\.\.\/assets\/img\/)/; // generated avatars or our own images only
export function avatarImg(p, size = 36) {
  if (!p) return "";
  return SAFE_PHOTO.test(p.photo || "") ? `<img class="av" src="${esc(p.photo)}" width="${size}" height="${size}" alt="">` : `<span class="av av--txt" style="width:${size}px;height:${size}px">${esc(initials(p.name))}</span>`;
}
export const pill = (text, tone = "") => `<span class="pill ${tone ? "pill--" + tone : ""}">${esc(text)}</span>`;
const STATUS = {
  paid: ["Paid", "ok"], unpaid: ["Unpaid", "warn"], overdue: ["Overdue", "bad"], pending: ["Awaiting approval", "info"], draft: ["Awaiting approval", "info"], void: ["Cancelled", ""],
  approved: ["Approved", "ok"], rejected: ["Rejected", "bad"], declined: ["Declined", "bad"], open: ["Open", "warn"], answered: ["Answered", "ok"], closed: ["Closed", ""], resolved: ["Resolved", "ok"],
  upcoming: ["Upcoming", "info"], completed: ["Marks pending", "warn"], published: ["Published", "ok"], live: ["Live now", "live"], done: ["Done", ""], cancelled: ["Cancelled", "bad"],
  active: ["Active", "ok"], disabled: ["Disabled", "bad"], archived: ["Archived", ""], planned: ["Planned", "info"], "in-progress": ["In progress", "warn"]
};
export function status(s) { const [l, t] = STATUS[s] || [s, ""]; return pill(l, t); }
export const ATT_TONE = { P: "p", A: "a", L: "l", NJ: "nj" };
export const ATT_LABEL = { P: "Present", A: "Absent", L: "Late", NJ: "Not joined", "": "Not marked" };
export function attDot(st) { return `<span class="ad ad--${ATT_TONE[st] || "none"}" title="${ATT_LABEL[st] ?? st}">${st === "NJ" ? "–" : st || ""}</span>`; }

export function stat(label, value, sub = "", tone = "", ic = "", go = "") {
  return `<${go ? `a href="#/${go}"` : "div"} class="stat ${tone ? "stat--" + tone : ""}">${ic ? `<span class="stat__i">${icon(ic)}</span>` : ""}<div><div class="stat__l">${esc(label)}</div><div class="stat__v">${value}</div>${sub ? `<div class="stat__s">${sub}</div>` : ""}</div></${go ? "a" : "div"}>`;
}
export function empty(text, ic = "inbox") { return `<div class="empty">${icon(ic)}<p>${text}</p></div>`; }
export function card(title, body, { action = "", cls = "", sub = "" } = {}) {
  return `<section class="card ${cls}">${title ? `<header class="card__h"><div><h3>${title}</h3>${sub ? `<p class="card__sub">${sub}</p>` : ""}</div>${action}</header>` : ""}<div class="card__b">${body}</div></section>`;
}
export function tabs(items, active, name = "tab") {
  return `<div class="tabs" role="tablist">${items.map(([v, l, n]) => `<button role="tab" class="tab ${v === active ? "on" : ""}" data-${name}="${esc(v)}" aria-selected="${v === active}">${esc(l)}${n ? `<b>${n}</b>` : ""}</button>`).join("")}</div>`;
}

/** Simple data table with optional search + Excel export. cols: [{k, l, r(row), cls, csv(row)}] */
export function table(cols, rows, { id = "t" + Math.random().toString(36).slice(2, 7), empty: emptyText = "Nothing to show yet.", searchable = false, csv = "", dense = false, onRow = false } = {}) {
  if (!rows.length) return empty(emptyText);
  const head = cols.map(c => `<th class="${c.cls || ""}">${esc(c.l)}</th>`).join("");
  const body = rows.map((r, i) => `<tr ${onRow ? `data-row="${i}" tabindex="0" class="click"` : ""}>${cols.map(c => `<td class="${c.cls || ""}" data-l="${esc(c.l)}">${c.r ? c.r(r) : esc(r[c.k])}</td>`).join("")}</tr>`).join("");
  return `<div class="tbl-tools">${searchable ? `<label class="tsearch">${icon("search")}<input type="search" placeholder="Search…" data-tsearch="${id}" aria-label="Search table"></label>` : "<span></span>"}${csv ? `<button class="btn btn--ghost btn--sm" data-csv="${id}">${icon("sheet")} Download Excel</button>` : ""}</div>
  <div class="tbl-wrap"><table class="tbl ${dense ? "tbl--dense" : ""}" id="${id}" data-csvname="${esc(csv)}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}
/** Wire up table search & Excel export inside a container (call once per render). */
export function wireTables(root) {
  $$("[data-tsearch]", root).forEach(inp => inp.addEventListener("input", () => {
    const q = inp.value.trim().toLowerCase();
    $$(`#${inp.dataset.tsearch} tbody tr`, root).forEach(tr => { tr.hidden = q && !tr.textContent.toLowerCase().includes(q); });
  }));
  $$("[data-csv]", root).forEach(b => b.addEventListener("click", () => {
    const t = $("#" + b.dataset.csv, root);
    const cols = $$("thead th", t).map((th, i) => ({ i, l: th.textContent.trim() })).filter(c => c.l);
    const rows = [cols.map(c => c.l), ...$$("tbody tr", t).filter(r => !r.hidden).map(r => { const td = $$("td", r); return cols.map(c => cellValue(cellText(td[c.i]))); })];
    const name = (t.dataset.csvname || "export").replace(/[\\/:*?"<>|]+/g, "-");
    download(`smartup-${name}-${new Date().toISOString().slice(0, 10)}.xlsx`, xlsx(rows, name.slice(0, 31), `Smart Up · ${name}`));
    toast(`Excel ready — ${rows.length - 1} row${rows.length === 2 ? "" : "s"}.`, "info");
  }));
}

/* ---------------- charts (SVG, accessible) ---------------- */
/** Horizontal bars: [{label, value, max=100, tone, note}] */
export function hbars(rows, { unit = "%" } = {}) {
  if (!rows.length) return empty("No data yet.", "chart");
  return `<div class="hbars">${rows.map(r => {
    const p = Math.max(0, Math.min(100, (r.value / (r.max || 100)) * 100));
    return `<div class="hbar"><span class="hbar__l">${esc(r.label)}</span><span class="hbar__t"><span class="hbar__f ${r.tone ? "t-" + r.tone : ""}" style="--w:${p}%"></span></span><span class="hbar__v">${r.note ?? Math.round(r.value) + unit}</span></div>`;
  }).join("")}</div>`;
}
/** Vertical columns: [{label, value, tone}] */
export function columns(rows, { max, unit = "", h = 160, fmt } = {}) {
  if (!rows.length) return empty("No data yet.", "chart");
  const M = max || Math.max(1, ...rows.map(r => r.value));
  return `<div class="cols" style="--h:${h}px">${rows.map(r => `<div class="col" title="${esc(r.label)}: ${fmt ? fmt(r.value) : Math.round(r.value) + unit}"><span class="col__v">${fmt ? fmt(r.value) : Math.round(r.value) + unit}</span><span class="col__b ${r.tone ? "t-" + r.tone : ""}" style="--p:${(r.value / M) * 100}%"></span><span class="col__l">${esc(r.label)}</span></div>`).join("")}</div>`;
}
/** Line chart for 1–3 series: series = [{name, points:[{x,label,y}], tone}] y in 0..max */
export function line(series, { max = 100, h = 200, unit = "%" } = {}) {
  const pts = series[0]?.points || [];
  if (pts.length < 2) return empty("Trend appears after two or more exams.", "trend");
  const W = 640, H = h, L = 34, R = 12, T = 14, B = 30;
  const x = i => L + (i * (W - L - R)) / (pts.length - 1);
  const y = v => T + (1 - v / max) * (H - T - B);
  const grid = [0, 25, 50, 75, 100].map(g => `<line x1="${L}" x2="${W - R}" y1="${y((g / 100) * max)}" y2="${y((g / 100) * max)}" class="ln-grid"/><text x="${L - 8}" y="${y((g / 100) * max) + 4}" class="ln-ax" text-anchor="end">${Math.round((g / 100) * max)}</text>`).join("");
  const labels = pts.map((p, i) => (pts.length <= 12 || i % Math.ceil(pts.length / 10) === 0) ? `<text x="${x(i)}" y="${H - 8}" class="ln-ax" text-anchor="middle">${esc(p.label)}</text>` : "").join("");
  const paths = series.map(s => {
    const d = s.points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join("");
    const area = `${d}L${x(s.points.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;
    return `<path d="${area}" class="ln-area t-${s.tone || "brand"}"/><path d="${d}" class="ln-path t-${s.tone || "brand"}"/>${s.points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.y)}" r="3.5" class="ln-dot t-${s.tone || "brand"}"><title>${esc(s.name)} · ${esc(p.label)}: ${Math.round(p.y)}${unit}</title></circle>`).join("")}`;
  }).join("");
  const legend = series.length > 1 ? `<div class="legend">${series.map(s => `<span><i class="t-${s.tone || "brand"}"></i>${esc(s.name)}</span>`).join("")}</div>` : "";
  return `<figure class="ln"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(series.map(s => s.name).join(", "))} trend">${grid}${paths}${labels}</svg>${legend}</figure>`;
}
/** Ring/donut with a centre value */
export function ring(p, label = "", tone = "brand", size = 120) {
  const none = p == null, r = 42, c = 2 * Math.PI * r, v = none ? 0 : Math.max(0, Math.min(100, p));
  return `<div class="ring" style="--s:${size}px"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" class="ring__bg"/><circle cx="50" cy="50" r="${r}" class="ring__fg t-${tone}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v / 100)}"/></svg><div class="ring__c"><b>${none ? "—" : Math.round(v) + "%"}</b>${label ? `<span>${esc(label)}</span>` : ""}</div></div>`;
}
export function spark(values, tone = "brand") {
  if (values.length < 2) return "";
  const W = 100, H = 28, M = Math.max(...values, 1), m = Math.min(...values, 0);
  const d = values.map((v, i) => `${i ? "L" : "M"}${((i * W) / (values.length - 1)).toFixed(1)},${(H - ((v - m) / (M - m || 1)) * (H - 4) - 2).toFixed(1)}`).join("");
  return `<svg class="spark t-${tone}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
}
/** Stacked attendance bar: {P,L,A,NJ} */
export function attBar(c) {
  const tot = (c.P || 0) + (c.L || 0) + (c.A || 0) + (c.NJ || 0) || 1;
  return `<div class="abar" title="Present ${c.P || 0} · Late ${c.L || 0} · Absent ${c.A || 0} · Not joined ${c.NJ || 0}">${["P", "L", "A", "NJ"].map(k => c[k] ? `<span class="ad--${ATT_TONE[k]}" style="flex:${c[k] / tot}"></span>` : "").join("")}</div>`;
}

/* ---------------- attendance month calendar ---------------- */
/** records: [{date, status}] ; month: 'yyyy-mm-01' */
export function attCalendar(records, month, { holidays = {}, onDay = false } = {}) {
  const map = Object.fromEntries(records.map(r => [r.date, r.status]));
  const first = monthStart(month), last = monthEnd(month);
  const lead = (dow(first) + 6) % 7; // weeks start Monday
  let cells = "";
  for (let i = 0; i < lead; i++) cells += `<span class="cal__d cal__d--pad"></span>`;
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const st = map[d];
    const cls = holidays[d] ? "hol" : st === undefined ? "none" : st === "" ? "unm" : st === "future" ? "fut" : ATT_TONE[st];
    const tip = holidays[d] ? holidays[d] : st === undefined ? "No class" : st === "future" ? "Upcoming class" : ATT_LABEL[st];
    cells += `<span class="cal__d cal__d--${cls} ${d === today() ? "is-today" : ""}" title="${fmtDate(d, { day: true })} · ${esc(tip)}" ${onDay ? `data-day="${d}" tabindex="0"` : ""}><b>${+d.slice(8)}</b></span>`;
  }
  return `<div class="cal"><div class="cal__w">${["M", "T", "W", "T", "F", "S", "S"].map(x => `<span>${x}</span>`).join("")}</div><div class="cal__g">${cells}</div></div>`;
}
export const attLegend = () => `<div class="legend legend--att"><span><i class="ad--p"></i>Present</span><span><i class="ad--l"></i>Late</span><span><i class="ad--a"></i>Absent</span><span><i class="ad--nj"></i>Not joined</span><span><i class="ad--hol"></i>Holiday</span></div>`;

/* ---------------- files ---------------- */
export async function pickAndStore(input) {
  const f = input.files?.[0];
  if (!f) throw new Error("Choose a file to upload.");
  if (f.size > MAX_UPLOAD) throw new Error("That file is larger than 15 MB. Please compress it or upload a smaller file.");
  if (!ACCEPT.split(",").includes(f.type)) throw new Error("Only PDF, JPG, PNG or WEBP files can be uploaded.");
  if ((await sniff(f)) !== f.type) throw new Error("That file isn't really a PDF, JPG, PNG or WEBP. Please export it again and upload that."); // a renamed file (an SVG or HTML page called .png) is refused
  const id = uid("f");
  await putFile(id, f);
  return { id, name: f.name, type: f.type, size: f.size };
}
/** What the first bytes say the file is (only the four types we accept). */
async function sniff(blob) {
  const b = new Uint8Array(await blob.slice(0, 12).arrayBuffer()), s = String.fromCharCode(...b);
  if (s.startsWith("%PDF-")) return "application/pdf";
  if (b[0] === 0x89 && s.slice(1, 4) === "PNG") return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (s.startsWith("RIFF") && s.slice(8, 12) === "WEBP") return "image/webp";
  return "";
}
export async function openFile(id, fallbackName = "file") {
  const rec = await getFile(id);
  if (!rec) { toast("This file was uploaded on another device. In the live portal it is stored on the server and opens everywhere.", "info", 6000); return; }
  const type = ACCEPT.split(",").includes(rec.type) && (await sniff(rec.blob)) === rec.type ? rec.type : "application/octet-stream"; // never open an SVG or HTML page from storage in a tab
  const blob = new Blob([rec.blob], { type });
  if (matchMedia("(pointer: coarse)").matches) { download(rec.name || fallbackName, blob); return; }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
  if (type === "application/octet-stream") a.download = rec.name || fallbackName;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
/** Save an uploaded file under a readable name. */
export async function saveFile(id, name) {
  const rec = await getFile(id);
  if (!rec) { toast("This file was uploaded on another device. In the live portal it is stored on the server and opens everywhere.", "info", 6000); return false; }
  const type = ACCEPT.split(",").includes(rec.type) && (await sniff(rec.blob)) === rec.type ? rec.type : "application/octet-stream";
  const ext = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[type] || "bin";
  download(`${fileSafe(name)}.${ext}`, new Blob([rec.blob], { type }));
  return true;
}
export const fileSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";

/** Printable document (invoice, receipt, report card, payslip) shown inside the page — no pop-ups,
 *  so it works on every phone and in-app browser. Print / Save as PDF, or download a copy. */
export const centre = { name: "Smart Up", branch: "Kakkanad", city: "Kochi", phone: "+91 88919 10919" }; // kept in step with Centre details by app.js
const DOC_CSS = `body{font:14px/1.55 system-ui,"Segoe UI",sans-serif;color:#17121f;margin:0;background:#f4f1fa}main{max-width:780px;margin:24px auto;background:#fff;padding:36px 40px;border-radius:14px;box-shadow:0 10px 30px -18px rgba(61,26,114,.4)}
  .hd{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;border-bottom:2px solid #5f2ea8;padding-bottom:14px;margin-bottom:20px}.hd img{width:54px}.hd h1{font-size:20px;margin:0}.k{font-size:11px;letter-spacing:.12em;color:#5f2ea8;font-weight:700;text-transform:uppercase}
  table{width:100%;border-collapse:collapse;margin:12px 0}th,td{padding:8px 10px;border-bottom:1px solid #ebe6f3;text-align:left}th{background:#f6f2fc;font-size:12px;text-transform:uppercase;letter-spacing:.05em}.r{text-align:right}.tot td{font-weight:700;border-top:2px solid #17121f}
  .muted{color:#655b7a}.stamp{display:inline-block;border:2px solid #1f7a47;color:#1f7a47;padding:4px 12px;border-radius:8px;font-weight:700;transform:rotate(-4deg)}.grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 24px}
  @media (max-width:560px){main{margin:0;border-radius:0;padding:20px 16px}.grid{grid-template-columns:1fr}th,td{padding:6px}}
  @media print{body{background:#fff}main{box-shadow:none;margin:0}}`;
const fileSafe = t => String(t).replace(/[·•–—]/g, "-").replace(/[^\w .()-]+/g, "-").replace(/(\d)-(?=\d)/g, "$1~").replace(/\s*-\s*/g, " - ").replace(/~/g, "-").replace(/\s+/g, " ").trim().slice(0, 80) || "document";
function docMarkup(title, inner) {
  const logo = new URL("../assets/img/smartup-logo.png", location.href).href;
  const docHtml = `<div class="hd"><div style="display:flex;gap:12px;align-items:center"><img src="${logo}" alt=""><div><h1>${esc(centre.name)}</h1><div class="muted">${esc([[centre.branch, centre.city].filter(Boolean).join(", "), centre.phone, "smartupedu.in"].filter(Boolean).join(" · "))}</div></div></div><div class="k">${esc(title)}</div></div>
  ${inner}<p class="muted" style="margin-top:28px;font-size:12px">Computer-generated document from the Smart Up portal.</p>`;
  return docHtml;
}
const PDF_CSS = ".pdfsrc .grid{grid-template-columns:1fr 1fr!important}.pdfsrc th,.pdfsrc td{padding:8px 10px!important}.pdfsrc{font-size:14px!important}";
/** The same document, saved straight away as a PDF. */
export async function savePdf(title, inner) { const { htmlToPdf } = await import("./pdf.js"); download(`${fileSafe(title)}.pdf`, await htmlToPdf(docMarkup(title, inner), PDF_CSS, title)); }
export function printDoc(title, inner) {
  document.querySelector(".docv")?.remove();
  const docHtml = docMarkup(title, inner);
  const v = document.createElement("div");
  v.className = "docv"; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", title);
  v.innerHTML = `<div class="docv__bar"><button type="button" class="btn btn--ghost btn--sm" data-close aria-label="Close">${icon("x")} Close</button><b>${esc(title)}</b>
    <button type="button" class="btn btn--ghost btn--sm" data-print>${icon("print")} <span>Print</span></button><button type="button" class="btn btn--primary btn--sm" data-dl>${icon("download")} <span>Download PDF</span></button></div>
    <div class="docv__s"><article class="docv__doc">${docHtml}</article></div>`;
  const prevFocus = document.activeElement;
  const close = () => { v.classList.remove("on"); document.body.classList.remove("printing"); document.documentElement.classList.remove("no-scroll"); setTimeout(() => v.remove(), 200); document.removeEventListener("keydown", onKey); prevFocus?.focus?.({ preventScroll: true }); };
  const onKey = e => { if (e.key === "Escape") close(); };
  v.querySelector("[data-close]").onclick = close;
  v.querySelector("[data-print]").onclick = () => { document.body.classList.add("printing"); const done = () => { document.body.classList.remove("printing"); window.removeEventListener("afterprint", done); }; window.addEventListener("afterprint", done); setTimeout(() => window.print(), 50); };
  v.querySelector("[data-dl]").onclick = async e => {
    const btn = e.currentTarget; btn.disabled = true; btn.classList.add("busy");
    try { const { htmlToPdf } = await import("./pdf.js"); download(`${fileSafe(title)}.pdf`, await htmlToPdf(docHtml, PDF_CSS, title)); }
    catch (ex) { console.warn(ex); download(`${fileSafe(title)}.html`, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${DOC_CSS}</style></head><body><main>${docHtml}</main></body></html>`, "text/html"); }
    finally { btn.disabled = false; btn.classList.remove("busy"); }
  };
  document.addEventListener("keydown", onKey);
  document.body.appendChild(v);
  document.documentElement.classList.add("no-scroll");
  requestAnimationFrame(() => v.classList.add("on"));
  v.querySelector("[data-close]").focus({ preventScroll: true });
}
export { money, fmtMonth, iso, parseISO };

// Text of a table cell for Excel: skip avatars, icons and buttons; keep a sub-line (e.g. student ID) after " · ".
function cellText(td) {
  if (!td) return "";
  const c = td.cloneNode(true);
  c.querySelectorAll(".av, svg, button, .sr-only, [aria-hidden=true]").forEach(e => e.remove());
  const parts = [...c.querySelectorAll("small, .muted")].map(e => { const x = e.innerText || e.textContent; e.remove(); return x.trim(); }).filter(Boolean);
  const main = (c.innerText || c.textContent || "").replace(/\s+/g, " ").trim();
  return [main, ...parts].filter(Boolean).join(" · ");
}

/** Turn a page's first header into the calm purple hero with a one-line Smart Up AI summary. */
export function heroize(el, aiHtml = "") {
  const hero = el.querySelector(".hero");
  if (hero) { if (aiHtml && !hero.querySelector(".hero__ai")) (hero.querySelector("h2")?.parentElement || hero).insertAdjacentHTML("beforeend", `<p class="hero__ai">${icon("spark")} <span>${aiHtml}</span></p>`); return; }
  const ph = el.querySelector(".ph");
  if (!ph) return;
  ph.classList.add("hero--ph");
  if (aiHtml) (ph.firstElementChild || ph).insertAdjacentHTML("beforeend", `<p class="hero__ai">${icon("spark")} <span>${aiHtml}</span></p>`);
}

/* ---------------- popover menu ---------------- */
let popOpen = null;
export function popover(anchor, html, onMount) {
  if (popOpen) { const same = popOpen.anchor === anchor; popOpen.close(); if (same) return; }
  const el = document.createElement("div"); el.className = "pop"; el.innerHTML = html; document.body.append(el);
  const r = anchor.getBoundingClientRect(), w = el.offsetWidth;
  el.style.top = Math.min(r.bottom + 8, innerHeight - el.offsetHeight - 12) + "px";
  el.style.left = Math.max(12, Math.min(r.right - w, innerWidth - w - 12)) + "px";
  anchor.setAttribute("aria-expanded", "true");
  const close = () => { if (popOpen?.el !== el) return; popOpen = null; anchor.setAttribute("aria-expanded", "false"); el.classList.remove("in"); setTimeout(() => el.remove(), 160); removeEventListener("pointerdown", out, true); removeEventListener("keydown", key, true); };
  const out = e => { if (!el.contains(e.target) && !anchor.contains(e.target)) close(); };
  const key = e => {
    if (e.key === "Escape") { e.stopPropagation(); close(); anchor.focus(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const f = $$("a,button", el), i = f.indexOf(document.activeElement); f[(i + (e.key === "ArrowDown" ? 1 : -1) + f.length) % f.length]?.focus(); }
  };
  popOpen = { el, anchor, close };
  addEventListener("pointerdown", out, true); addEventListener("keydown", key, true);
  requestAnimationFrame(() => el.classList.add("in"));
  const x = document.createElement("button"); x.type = "button"; x.className = "icon-btn pop__x"; x.setAttribute("aria-label", "Close"); x.innerHTML = icon("x"); x.onclick = () => { close(); anchor.focus?.(); };
  el.append(x);
  onMount?.(el, close); $("a,button", el)?.focus({ preventScroll: true });
  return close;
}
