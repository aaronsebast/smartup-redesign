/* Smart Up portal — urgent notices from the admin.
   Each one opens as a full-screen letter for ten seconds (Centre details can change this). Nothing else on the page works while
   it is open. It then shrinks into the red notice at the top of the page, which stays until the
   person confirms they have read it. The seconds count only while the page is in view, so
   an urgent notice is never missed in a background tab. */
import * as D from "./db.js";
import { $, $$, esc, fmtDate, fmtStamp, fmtTime, iso, ago } from "./util.js";
import { icon, modal, toast } from "./ui.js";
import { calm } from "./motion.js";

const MAX_QUEUE = 3;
const EASE = "cubic-bezier(.16, 1, .3, 1)";
let open = null, starting = 0;
export const urgentOpen = () => !!open;

const ROLE = r => ({ admin: D.admin(r?.ref)?.designation || "Admin", staff: D.staff(r?.ref)?.designation || "Staff" }[r?.role] || "Smart Up");
const clock = ts => { const d = new Date(ts); return fmtTime(`${d.getHours()}:${d.getMinutes()}`); };
/** "Rekha Menon, parent of Ananya" */
function toLine() {
  const p = D.personOf(D.me); if (!p) return D.me?.name || "";
  if (D.me.role === "parent") return `${p.name}, parent of ${p.studentIds.map(i => D.student(i)?.name.split(" ")[0]).filter(Boolean).join(" and ")}`;
  if (D.me.role === "student") return `${p.name}, ${D.batch(p.batchId)?.name || ""}`;
  return `${p.name}, ${p.designation || "Staff"}`;
}
/** The message set out as a letter. Used by the takeover, the reader and the admin's preview. */
export function letterHtml(x, to = toLine()) {
  const c = D.db.settings;
  return `<header class="ul__h"><img src="../assets/img/smartup-logo.png" alt="" width="54" height="47"><div><b>${esc(c.name)}</b><small>${esc([c.branch, c.city].filter(Boolean).join(", "))}</small></div><p>${fmtDate(iso(new Date(x.at)), { day: true, long: true })}<br>${clock(x.at)}</p></header>
    <dl class="ul__m"><dt>To</dt><dd>${esc(to)}</dd><dt>From</dt><dd>${esc(D.nameOf(x.by))}, ${esc(ROLE(x.by))}</dd></dl>
    <h2 class="ul__t" id="ulT">${esc(x.title)}</h2>
    <div class="ul__b">${esc(x.text || "")}</div>
    <footer class="ul__s"><div><b>${esc(D.nameOf(x.by))}</b><small>${esc(ROLE(x.by))}, ${esc(c.name)}</small></div><span class="ul__seal" aria-hidden="true">${icon("flag")}<i>Urgent</i></span></footer>`;
}

/* ---------------- the lock ---------------- */
const EVENTS = ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu", "touchstart", "touchmove", "touchend", "wheel", "keydown", "keyup", "keypress", "dragstart", "submit"];
function block(e) {
  if (!e.isTrusted && e.type === "click") return; // the portal's own code, not a person
  if (e.target?.closest?.("[data-ulx]")) return; // the X on a preview
  if (e.type === "keydown" && e.key === "Escape") $("[data-ulx]", open?.el)?.click();
  e.stopImmediatePropagation();
  const browserKey = e.type.startsWith("key") && (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)); // leave the browser's own shortcuts alone
  if (e.cancelable && !browserKey) e.preventDefault();
  if ((e.type === "pointerdown" || e.type === "keydown") && open && !calm()) { // answer the touch: "please read this first"
    const f = $(".ul__c", open.el);
    f?.animate([{ transform: "scale(1)" }, { transform: "scale(1.035)" }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" });
  }
}
function lock(el) {
  EVENTS.forEach(t => addEventListener(t, block, { capture: true, passive: false }));
  const off = [...document.body.children].filter(x => x !== el && !x.inert && !/^(SCRIPT|STYLE|LINK)$/.test(x.tagName));
  off.forEach(x => (x.inert = true));
  document.documentElement.classList.add("ul-lock");
  const before = document.activeElement;
  return () => {
    EVENTS.forEach(t => removeEventListener(t, block, { capture: true }));
    off.forEach(x => (x.inert = false));
    document.documentElement.classList.remove("ul-lock");
    if (before?.isConnected && before !== document.body) before.focus?.({ preventScroll: true });
  };
}

/* ---------------- full screen, everything else locked ---------------- */
function takeover(x, { n = 1, of = 1, to, preview = false, done }) {
  const secs = D.urgentSecs(), HOLD = secs * 1000, el = document.createElement("div");
  el.className = "ul"; el.tabIndex = -1;
  el.setAttribute("role", "alertdialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "ulT");
  el.innerHTML = `<i class="ul__glow" aria-hidden="true"></i><article class="ul__p">${letterHtml(x, to)}</article>
    <div class="ul__c"><span class="ul__n" aria-hidden="true">${secs}</span><p><b>${of > 1 ? `Urgent notice ${n} of ${of}` : "Urgent notice"}</b><small>${preview ? "This is how it opens for them." : "Please read this. It then moves to the top of your page."}</small></p><span class="ul__bars" aria-hidden="true">${"<i><u></u></i>".repeat(secs)}</span></div>${preview ? `<button type="button" class="ul__x" data-ulx aria-label="Close the preview">${icon("x")}</button>` : ""}`;
  $(".ul__bars", el).style.gridTemplateColumns = `repeat(${secs}, 1fr)`;
  document.body.append(el);
  const sheet = $(".ul__p", el), body = $(".ul__b", el);
  // long letters: smaller type first, then a fade; the whole text stays on the page afterwards
  for (const s of ["", "is-long", "is-longer"]) { if (s) sheet.classList.add(s); if (body.scrollHeight <= body.clientHeight + 2) break; }
  if (body.scrollHeight > body.clientHeight + 2) sheet.classList.add("is-cut");
  const unlock = lock(el);
  open = { el };
  el.focus({ preventScroll: true });
  requestAnimationFrame(() => el.classList.add("in"));
  if (navigator.vibrate && !preview) try { navigator.vibrate([90, 60, 90]); } catch { /* not allowed before a tap */ }

  let closed = false; // only the admin's own preview can be closed early
  if (preview) { $("[data-ulx]", el).onclick = () => { closed = true; }; }
  let spent = 0, last = performance.now(), sec = secs;
  const bars = $$(".ul__bars u", el), num = $(".ul__n", el);
  const t = setInterval(() => {
    const now = performance.now();
    if (closed) spent = HOLD;
    if (!document.hidden) spent += Math.min(now - last, 400);
    last = now;
    bars.forEach((b, i) => { b.style.transform = `scaleX(${Math.max(0, Math.min(1, (spent - i * 1000) / 1000))})`; });
    const left = Math.max(1, Math.ceil((HOLD - spent) / 1000));
    if (left !== sec) { sec = left; num.textContent = left; if (!calm()) num.animate([{ transform: "translateY(-35%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: EASE }); }
    if (spent < HOLD) return;
    clearInterval(t);
    if (!preview) D.markUrgent(x.kind, x.id, "seen");
    const end = () => { el.remove(); unlock(); open = null; done?.(); };
    shrink(el, sheet, preview ? null : x, end);
  }, 80);
}
/** The letter folds down into its place at the top of the page. */
function shrink(el, sheet, x, end) {
  drawUrgent();
  const target = x && $(`#urgentBox [data-u="${CSS.escape(x.id)}"]`);
  if (calm() || !sheet.animate) { el.classList.add("out"); setTimeout(end, 220); return; }
  el.classList.add("out");
  if (!target) { sheet.animate([{ transform: "none", opacity: 1 }, { transform: "scale(.94) translateY(16px)", opacity: 0 }], { duration: 320, easing: "ease-in", fill: "forwards" }); setTimeout(end, 330); return; }
  scrollTo({ top: 0, behavior: "instant" });
  const a = sheet.getBoundingClientRect(), b = target.getBoundingClientRect();
  target.style.opacity = "0";
  const an = sheet.animate([
    { transform: "none", opacity: 1, borderRadius: "10px" },
    { opacity: 1, offset: .6 },
    { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - a.height / 2}px) scale(${b.width / a.width}, ${b.height / a.height})`, opacity: 0, borderRadius: "10px" }
  ], { duration: 680, easing: EASE, fill: "forwards" });
  setTimeout(() => { target.style.opacity = ""; target.animate([{ opacity: 0, transform: "scale(1.02)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: EASE }); target.classList.add("is-new"); }, 380);
  an.onfinish = end; setTimeout(() => el.isConnected && end(), 1200);
}

/** Open whatever is waiting. Safe to call often; it does nothing while one is already open. */
export function checkUrgent(delay = 0) {
  if (!D.me || D.me.role === "admin" || D.me.actor) return; // "view as": the admin sees the red notice, never uses up the person's own showing
  clearTimeout(starting);
  starting = setTimeout(() => {
    if (open || !D.me) return;
    if (document.documentElement.classList.contains("su-splashing") || $(".skshell")) { checkUrgent(300); return; } // let the owl finish first
    const all = D.urgentForMe().filter(u => !u.seen), show = all.slice(0, MAX_QUEUE);
    if (!show.length) return;
    let i = 0;
    const next = () => { if (i < show.length) takeover(show[i], { n: ++i, of: show.length, done: next }); else { drawUrgent(); checkUrgent(400); } };
    next();
  }, delay);
}
/** Lets the admin see exactly what will happen before sending it. */
export function previewUrgent({ title, text, to = "Everyone you choose" }) {
  if (open) return;
  takeover({ title: title?.trim() || "Your subject", text: text?.trim() || "Your message appears here.", by: { role: D.me.role, ref: D.me.ref }, at: Date.now() }, { to, preview: true });
}

/* ---------------- afterwards: red at the top of the page ---------------- */
let isHome = () => true;
export const setHomeCheck = fn => { isHome = fn; };
export function readUrgent(x) {
  modal({ title: "Urgent notice", kicker: `${D.nameOf(x.by)}, ${fmtStamp(x.at)}`, wide: true, body: `<div class="ul__p ul__p--in">${letterHtml(x)}</div>`,
    foot: `<button class="btn btn--ghost" data-close>Close</button>${D.me.actor || x.ack ? "" : `<button class="btn btn--danger" data-ack>${icon("check")} I have read this</button>`}`,
    onMount(m, close) { const b = $("[data-ack]", m); if (b) b.onclick = () => { D.markUrgent(x.kind, x.id, "ack"); close(); toast("Thank you. The office can see that you have read it."); }; } });
}
export function drawUrgent() {
  const box = $("#urgentBox"); if (!box || !D.me) return;
  const list = D.urgentForMe().filter(u => u.seen || D.me.actor), home = isHome();
  const html = list.slice(0, 4).map(u => `<section class="uc ${home ? "" : "uc--slim"}" data-u="${esc(u.id)}" aria-label="Urgent notice"><span class="uc__i">${icon("flag")}</span>
      <div class="uc__t"><b>${esc(u.title)}</b>${home && u.text ? `<p>${esc(u.text.replace(/\s*\n\s*/g, " "))}</p>` : ""}<small>${esc(D.nameOf(u.by))}, ${ago(u.at)}</small></div>
      <div class="uc__a"><button type="button" class="btn btn--sm uc__r" data-ur="${esc(u.id)}">Read it</button>${D.me.actor ? "" : `<button type="button" class="btn btn--sm uc__k" data-uk="${esc(u.id)}">${icon("check")} I have read this</button>`}</div></section>`).join("");
  if (box._h === html) return;
  box._h = html; box.innerHTML = html; box.hidden = !list.length;
  $$("[data-ur]", box).forEach(b => b.onclick = () => { const u = list.find(x => x.id === b.dataset.ur); if (u) readUrgent(u); });
  $$("[data-uk]", box).forEach(b => b.onclick = () => {
    const u = list.find(x => x.id === b.dataset.uk), c = b.closest(".uc"); if (!u) return;
    const go = () => { D.markUrgent(u.kind, u.id, "ack"); drawUrgent(); toast("Thank you. The office can see that you have read it."); };
    if (calm() || !c.animate) return go();
    b.disabled = true; c.classList.add("is-done");
    c.animate([{ opacity: 1, transform: "none" }, { opacity: 1, transform: "none", offset: .45 }, { opacity: 0, transform: "translateY(-10px) scale(.98)" }], { duration: 620, easing: "ease-in-out", fill: "forwards" }).onfinish = go;
  });
}
