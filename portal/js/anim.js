/* Smart Up portal — live motion layer.
   CSS does the moving (css/anim.css); this module only orchestrates it:
   - sign-in: drifting timetable art, sliding role pill, shake on a wrong password, a check on
     success, then a skeleton of the office that fills in as the portal opens
   - navigation: view transitions between pages, sliding markers in the phone tab bar and tabs,
     a title that swaps, a menu that springs open
   - data: reveal-on-scroll for cards and charts below the fold (with counters started on reveal),
     sparklines that draw, owls in empty states
   - live changes: FLIP for rows that move, arrive or leave (approvals, enquiries, tickets),
     a check or cross on the row you just handled, chips that morph when a status changes
   - touch: ripples on buttons, attendance chips that pop
   Everything is skipped when the person prefers reduced motion or turned on "Less movement".
   No element is ever left hidden: every reveal has a fallback that shows the content. */
import { $, $$ } from "./util.js";
import { calm, countUp } from "./motion.js";

const root = document.documentElement;
const view = () => $("#view");
const wait = ms => new Promise(r => setTimeout(r, ms));
const SPRING_OK = typeof CSS !== "undefined" && CSS.supports?.("transition-timing-function", "linear(0, 1)");
/* the same gentle spring as --spring in anim.css (WAAPI needs it as a string) */
const SPRING = SPRING_OK ? "linear(0, .006, .025 2.8%, .101 6.1%, .539 18.9%, .721 25.3%, .849 31.5%, .937 38.1%, .968 41.8%, .991 45.7%, 1.006 50.1%, 1.015 55%, 1.017 63.9%, 1.001 85.5%, 1)" : "cubic-bezier(.2, 1.2, .4, 1)";
const EASE = "cubic-bezier(.16, 1, .3, 1)";
const ITEMS = ".lead, .q__i, .need, .feed li, .dlist li, .tbl tbody tr, .list > li, .revcard, .staff-card, .thread__item, .plan li, .sess, .msg, .sent li, .revs__b";
const ID_LIKE = /^(?=.*[A-Za-z])(?=.*\d)[\w:|.-]{2,60}$/; // "L12", "t_9", "inv-3" — not "0.1" (a position)
const MAX_ANIM = 20;

/** Play a WAAPI animation unless motion is off. Returns the Animation or null. */
function play(el, kf, opts) {
  if (calm() || !el?.animate) return null;
  try { return el.animate(kf, opts); } catch { return el.animate(kf, { ...opts, easing: EASE }); }
}

/* =====================================================================
   stylesheet: linked from here so index.html <head> stays untouched
   ===================================================================== */
if (!$('link[href$="css/anim.css"]')) {
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.href = new URL("../css/anim.css", import.meta.url).href;
  document.head.append(l);
}

/* =====================================================================
   1. sign-in
   ===================================================================== */
function initLogin() {
  const L = $("#login"); if (!L) return;
  // drifting timetable blocks and a slow light behind the copy (decoration only)
  const art = $(".lg__art", L);
  if (art && !$(".lgfx", art)) {
    const fx = document.createElement("div");
    fx.className = "lgfx"; fx.setAttribute("aria-hidden", "true");
    // [top %, left %, width px, kind]: kept to the quiet corners, clear of the headline and the board
    const blocks = [[5, 50, 120, 0], [15, 70, 104, 1], [26, 66, 150, 2], [36, 78, 96, 0], [91, 36, 150, 1], [95, 64, 118, 2]];
    fx.innerHTML = `<i class="lgfx__mesh"></i><i class="lgfx__mesh lgfx__mesh--b"></i>${blocks.map(([t, l, w, k], i) => `<i class="lgfx__blk lgfx__blk--${k}" style="top:${t}%;left:${l}%;width:${w}px;--i:${i}"></i>`).join("")}`;
    art.prepend(fx);
  }
  // sliding pill behind the chosen role
  const roles = $(".lg__roles", L);
  if (roles && !$(".lg__pill", roles)) {
    const pill = document.createElement("i"); pill.className = "lg__pill"; pill.setAttribute("aria-hidden", "true");
    roles.prepend(pill); roles.classList.add("has-pill");
    const move = () => {
      const on = $(".lg__role.on", roles); if (!on || !on.offsetWidth) return;
      pill.style.width = on.offsetWidth + "px"; pill.style.height = on.offsetHeight + "px";
      pill.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
    };
    new MutationObserver(move).observe(roles, { subtree: true, attributes: true, attributeFilter: ["class"] });
    addEventListener("resize", move, { passive: true });
    requestAnimationFrame(move); setTimeout(move, 400); // after fonts settle
  }
  // shake the fields when the password is wrong
  const err = $("#lgErr"), form = $("#lgForm");
  if (err && form) new MutationObserver(() => {
    if (err.hidden || calm()) return;
    form.classList.remove("is-shake"); void form.offsetWidth; form.classList.add("is-shake");
  }).observe(err, { attributes: true, attributeFilter: ["hidden"] });
  form?.addEventListener("animationend", e => { if (e.animationName === "suShake") form.classList.remove("is-shake"); });
}

/** A ghost of the office (dark menu, top bar, cards) shown while the portal opens. */
function skeletonShell() {
  const s = document.createElement("div");
  s.className = "skshell"; s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<div class="skshell__side">${'<i class="sk sk--line"></i>'.repeat(9)}</div><div class="skshell__main"><div class="skshell__top"><i class="sk sk--t"></i><i class="sk sk--find"></i></div><div class="skshell__view"><i class="sk sk--h"></i><i class="sk sk--p"></i><div class="skshell__row">${'<i class="sk sk--stat"></i>'.repeat(4)}</div><i class="sk sk--board"></i><div class="skshell__row"><i class="sk sk--card"></i><i class="sk sk--card"></i></div></div></div>`;
  return s;
}

/**
 * Called by the sign-in form once the password is accepted: check mark on the button,
 * the panel zooms away, a skeleton of the office appears, then `open()` builds the portal
 * underneath and the skeleton fades out while the menu slides in and the cards cascade.
 */
export async function loginDone(btn, open) {
  if (calm()) return open();
  btn?.classList.remove("busy"); btn?.classList.add("is-ok");
  await wait(380);
  const L = $("#login"), sk = skeletonShell(), t0 = performance.now();
  document.body.append(sk);
  L?.classList.add("is-leaving");
  requestAnimationFrame(() => sk.classList.add("in"));
  entering = true;
  try {
    await wait(250);
    await open();
    const left = 560 - (performance.now() - t0); if (left > 0) await wait(left); // long enough to read as a step, never longer
  } finally {
    entering = false;
    L?.classList.remove("is-leaving"); btn?.classList.remove("is-ok");
    sk.classList.remove("in"); sk.classList.add("out");
    arrive();
    setTimeout(() => sk.remove(), 450);
  }
}
let entering = false;
function arrive() {
  if (calm() || $("#app")?.hidden) return;
  document.body.classList.remove("is-entering"); void document.body.offsetWidth;
  document.body.classList.add("is-entering");
  clearTimeout(arrive.t); arrive.t = setTimeout(() => document.body.classList.remove("is-entering"), 1300);
}

/* the office arriving: menu slides in, top bar drops, cards cascade (also after a restored session) */
function watchApp() {
  const app = $("#app"); if (!app) return;
  let was = app.hidden;
  new MutationObserver(() => {
    if (was && !app.hidden && !entering) arrive(); // sign-in calls arrive() itself as the skeleton lifts
    was = app.hidden;
  }).observe(app, { attributes: true, attributeFilter: ["hidden"] });
}

/* =====================================================================
   2. navigation
   ===================================================================== */
/** Swap the page with a view transition where the browser has them (CSS cascade otherwise). */
export function swapView(render) {
  if (entering || calm() || !document.startViewTransition || document.hidden || $(".mdl, .docv")) { render(); return; }
  root.classList.add("vt-nav");
  let t;
  try { t = document.startViewTransition(render); } catch { root.classList.remove("vt-nav"); render(); return; }
  t.finished.finally(() => root.classList.remove("vt-nav"));
}

function tabbarMarker() {
  const bar = $("#tabbar"); if (!bar) return;
  let mk = $(".tabbar__mk", bar);
  const on = $(".on", bar);
  if (!on) { if (mk) mk.style.opacity = 0; return; }
  const fresh = !mk;
  if (fresh) { mk = document.createElement("i"); mk.className = "tabbar__mk"; mk.setAttribute("aria-hidden", "true"); bar.append(mk); bar.classList.add("has-mk"); }
  const x = on.offsetLeft + on.offsetWidth / 2 - 17;
  if (fresh) { mk.style.transition = "none"; mk.style.transform = `translateX(${x}px)`; void mk.offsetWidth; mk.style.transition = ""; }
  mk.style.opacity = 1; mk.style.transform = `translateX(${x}px)`;
}

function watchChrome() {
  const crumb = $("#crumb");
  if (crumb) {
    let last = crumb.textContent;
    new MutationObserver(() => {
      if (crumb.textContent === last) return; last = crumb.textContent;
      if (calm()) return;
      crumb.classList.remove("is-swap"); void crumb.offsetWidth; crumb.classList.add("is-swap");
    }).observe(crumb, { childList: true, characterData: true, subtree: true });
  }
  const bar = $("#tabbar");
  if (bar) new MutationObserver(muts => { if (muts.some(m => m.target !== bar || [...m.addedNodes].some(n => !n.classList?.contains("tabbar__mk")))) requestAnimationFrame(tabbarMarker); })
    .observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  addEventListener("resize", () => requestAnimationFrame(tabbarMarker), { passive: true });
  // menu items stagger in when the phone menu opens
  const side = $("#side");
  if (side) new MutationObserver(() => $$(".nav__a", side).forEach((a, i) => a.style.setProperty("--i", Math.min(i, MAX_ANIM)))).observe(side, { childList: true });
  // the bell: a ring of light whenever it starts ringing
  const bell = $("#bellBtn");
  if (bell) new MutationObserver(muts => { if (bell.classList.contains("is-ringing") && muts.some(m => !/is-ringing/.test(m.oldValue || ""))) { bell.classList.remove("is-ping"); void bell.offsetWidth; bell.classList.add("is-ping"); } })
    .observe(bell, { attributes: true, attributeOldValue: true, attributeFilter: ["class"] }); // only when the ringing starts: this callback changes the class itself, and must not answer its own change
}

/* tabs: one underline that slides to the open tab, remembered across re-renders */
const tabPos = new Map();
function syncTabs(scope) {
  $$(".tabs", scope).forEach((tb, i) => {
    const on = $(".tab.on", tb), key = location.hash.split("?")[0] + "|" + i;
    let mk = $(".tabs__mk", tb);
    if (!on) { mk?.remove(); tb.classList.remove("has-mk"); return; }
    const fresh = !mk;
    if (fresh) { mk = document.createElement("i"); mk.className = "tabs__mk"; mk.setAttribute("aria-hidden", "true"); tb.append(mk); tb.classList.add("has-mk"); }
    const to = { x: on.offsetLeft, w: on.offsetWidth }, from = fresh ? tabPos.get(key) : null;
    if (fresh) { mk.style.transition = "none"; const p = from || to; mk.style.width = p.w + "px"; mk.style.transform = `translateX(${p.x}px)`; void mk.offsetWidth; mk.style.transition = ""; }
    mk.style.width = to.w + "px"; mk.style.transform = `translateX(${to.x}px)`;
    tabPos.set(key, to);
  });
}

/* =====================================================================
   3. data: reveal below the fold, sparklines, owls, calendar cells
   ===================================================================== */
const REVEAL = ".card, .bd, .kpi, .phero, .astrip, .flow, .need, .apilot, .revcard, .stats";
const io = "IntersectionObserver" in window ? new IntersectionObserver(entries => entries.forEach(e => {
  if (!e.isIntersecting) return;
  io.unobserve(e.target); show(e.target);
}), { rootMargin: "0px 0px -32px 0px" }) : null;
function show(el) {
  if (!el.classList.contains("rv")) return;
  el.classList.add("rv-in"); // stays on: removing it would restart the element's own entrance
  countUp(el);
}
const showAll = () => $$(".rv").forEach(show);
addEventListener("beforeprint", showAll);

function reveal(scope) {
  if (!io || calm()) return;
  const fold = innerHeight;
  let n = 0;
  $$(REVEAL, scope).forEach(el => {
    if (el.parentElement?.closest(".rv") || el.closest(".mdl, .docv")) return;   // the outermost one is enough
    const r = el.getBoundingClientRect();
    if (!r.height || r.top < fold || n >= 40) return; // only what starts fully below the fold
    el.classList.add("rv"); io.observe(el); n++;
  });
}

function enhance(scope, soft) {
  // sparklines and chart paths draw themselves: normalise their length so CSS can dash them
  $$(".spark path:not([pathLength])", scope).forEach(p => p.setAttribute("pathLength", "1"));
  // a small living owl in every empty state (owl.js turns the logo into the blinking owl)
  $$(".empty", scope).forEach(e => {
    if (e.querySelector(".empty__owl")) return;
    const img = document.createElement("img");
    img.src = new URL("../../assets/img/smartup-logo.png", import.meta.url).href;
    img.alt = ""; img.width = 46; img.height = 40;
    img.className = "empty__owl" + (e.classList.contains("empty--good") ? " is-happy" : "");
    e.prepend(img);
  });
  syncTabs(scope);
  if (soft) return;
  // attendance calendars: cells arrive as a diagonal wave
  $$(".cal__g", scope).forEach(g => [...g.children].forEach((c, i) => c.style.setProperty("--ci", (i % 7) + Math.floor(i / 7))));
  reveal(scope);
}

/* =====================================================================
   4. live changes: FLIP, rows you handled, chips that morph
   ===================================================================== */
function keyOf(el) {
  for (const [n, v] of Object.entries(el.dataset)) if (n !== "d" && n !== "l" && ID_LIKE.test(v)) return v;
  for (const c of el.querySelectorAll("[data-lead],[data-pick],[data-done],[data-tk],[data-open],[data-ok],[data-apr],[data-rev],[data-th],[data-view],[data-slip],[data-inv],[data-route],[data-tri],[data-unsure],[data-ticket],[data-edit],[data-del],[data-staff],[data-paper],[data-pay],[data-marks],[data-call]")) {
    for (const v of Object.values(c.dataset)) if (ID_LIKE.test(v)) return v;
  }
  const t = el.querySelector("b, strong, td, h3") || el;
  const s = (t.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80);
  return s ? "t:" + s : "";
}
const pillText = el => [...el.querySelectorAll(".pill, .chip.is-on, .aichip")].map(p => p.textContent.trim()).join("|");

function snap(scope) {
  const m = new Map(), y = scrollY;
  let n = 0;
  for (const el of scope.querySelectorAll(ITEMS)) {
    if (n++ > 400) break;
    const k = keyOf(el); if (!k || m.has(k)) continue;
    const r = el.getBoundingClientRect(); if (!r.height) continue;
    m.set(k, { x: r.left, y: r.top + y, w: r.width, h: r.height, pills: pillText(el), enterAt: el._enterAt || 0 });
  }
  return m;
}

let pending = null; // layout just before a render we expect (a click, or a live update)
let acted = null;   // the row someone just acted on, kept for a ghost if it leaves
/** Called by renderView just before a live (soft) re-render. */
export function flipBefore(scope = view()) { if (!calm() && scope) pending = { m: snap(scope), at: performance.now(), hash: location.hash }; }

function flip(scope) {
  const before = pending; pending = null;
  if (!before || performance.now() - before.at > 2500 || before.hash !== location.hash) return; // a new page cascades instead
  const y = scrollY, now = [];
  for (const el of scope.querySelectorAll(ITEMS)) { const k = keyOf(el); if (k) now.push([k, el]); if (now.length > 400) break; }
  if (!now.length && !before.m.size) return;
  const known = now.filter(([k]) => before.m.has(k)).length;
  const sameList = before.m.size && known >= Math.max(1, now.length * 0.5); // otherwise it is a different page: let the cascade run
  const seen = new Set();
  let moved = 0, born = 0;
  for (const [k, el] of now) {
    if (seen.has(k)) continue; seen.add(k);
    const b = before.m.get(k), r = el.getBoundingClientRect();
    if (!r.height || r.bottom < -40 || r.top > innerHeight + 40) continue; // only what's on screen
    if (b) {
      const dx = b.x - r.left, dy = b.y - (r.top + y);
      if ((Math.abs(dx) > 1 || Math.abs(dy) > 1) && moved < MAX_ANIM) {
        moved++;
        const far = Math.hypot(dx, dy) > 140;
        if (far && el.tagName !== "TR") { if (getComputedStyle(el).position === "static") el.style.position = "relative"; el.style.zIndex = "5"; }
        const a = play(el, far
          ? [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: `translate(${dx * .45}px, ${dy * .45}px) scale(1.03)`, boxShadow: "0 18px 40px -16px rgba(37,18,63,.45)", offset: .5 }, { transform: "none" }]
          : [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: far ? 620 : 420, easing: far ? EASE : SPRING });
        if (a && far) a.finished.finally(() => { el.style.zIndex = ""; }).catch(() => {});
      }
      const p = pillText(el);
      if (b.pills && p && p !== b.pills) {
        el.querySelectorAll(".pill, .aichip").forEach(pl => play(pl, [{ transform: "scale(.6)", filter: "blur(3px)", opacity: .2 }, { transform: "scale(1.12)", filter: "blur(0)", opacity: 1, offset: .6 }, { transform: "none" }], { duration: 460, easing: SPRING }));
        play(el, [{ backgroundColor: "color-mix(in srgb, var(--sun) 30%, transparent)" }, { backgroundColor: "transparent" }], { duration: 1200, easing: "ease-out" });
      }
      if (b.enterAt && performance.now() - b.enterAt < 520) enterRow(el, performance.now() - b.enterAt); // carry an entrance across a quick second render
    } else if (sameList && born < MAX_ANIM) { born++; enterRow(el, 0); }
  }
  // the row you handled: gone → a ghost of it shows a check (or a cross) and folds away; still here → a green wash
  if (acted && performance.now() - acted.at < 1500) {
    if (!seen.has(acted.key)) ghost(acted);
    else if (acted.done) {
      const el = now.find(([k]) => k === acted.key)?.[1];
      if (el) play(el, [{ boxShadow: "inset 4px 0 0 var(--ok)", backgroundColor: "color-mix(in srgb, var(--ok) 14%, transparent)" }, { boxShadow: "inset 0 0 0 var(--ok)", backgroundColor: "transparent" }], { duration: 1400, easing: "ease-out" });
    }
    acted = null;
  } else if (acted && performance.now() - acted.at > 20000) acted = null;
}
function enterRow(el, elapsed) {
  el._enterAt = performance.now() - elapsed;
  play(el, [{ opacity: 0, transform: "translateY(-8px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: -elapsed, easing: SPRING, fill: "backwards" });
  play(el, [{ backgroundColor: "color-mix(in srgb, var(--sun) 38%, transparent)" }, { backgroundColor: "transparent" }], { duration: 1600, delay: 120 - elapsed, easing: "ease-out", fill: "backwards" });
}
function ghost(a) {
  acted = null;
  if (calm()) return;
  const g = document.createElement("div");
  g.className = `ghost ${a.done ? "ghost--ok" : "ghost--no"}`; g.setAttribute("aria-hidden", "true");
  const dy = a.y - scrollY;
  g.style.cssText = `left:${a.x}px;top:${dy}px;width:${a.w}px;height:${a.h}px`;
  g.append(a.clone);
  g.insertAdjacentHTML("beforeend", `<span class="ghost__mk"><svg viewBox="0 0 24 24"><path pathLength="1" d="${a.done ? "M5 12.5l4.5 4.5L19 7.5" : "M7 7l10 10M17 7 7 17"}"/></svg></span>`);
  document.body.append(g);
  setTimeout(() => g.remove(), 1100);
}
function rememberRow(btn) {
  const row = btn.closest(ITEMS);
  const inView = row && view()?.contains(row);
  const txt = (btn.textContent || btn.getAttribute("aria-label") || "").trim();
  if (inView) {
    const r = row.getBoundingClientRect(), clone = row.cloneNode(true);
    if (row.tagName === "TR") { // keep the cells' widths when the row floats outside its table
      const t = document.createElement("table"); t.className = "tbl"; const tb = document.createElement("tbody"); t.append(tb); tb.append(clone);
      [...row.children].forEach((td, i) => { if (clone.children[i]) clone.children[i].style.width = td.getBoundingClientRect().width + "px"; });
      t.style.width = r.width + "px";
      acted = { key: keyOf(row), clone: t, x: r.left, y: r.top + scrollY, w: r.width, h: r.height, done: !NEG.test(txt), at: performance.now() };
    } else acted = { key: keyOf(row), clone, x: r.left, y: r.top + scrollY, w: r.width, h: r.height, done: !NEG.test(txt), at: performance.now() };
  } else if (acted && btn.closest(".mdl")) { acted.at = performance.now(); if (NEG.test(txt)) acted.done = false; }
}
const NEG = /reject|decline|send back|return|delete|remove|cancel|void|report an error|not now|dismiss/i;

/* =====================================================================
   5. touch: ripple, attendance chips
   ===================================================================== */
const RIPPLE = ".btn, .icon-btn, .chip, .tab, .tabbar > *, .pop__i, .lg__role, .opt, .kid-switch button";
function ripple(e) {
  if (e.button !== 0 || calm()) return;
  const host = e.target.closest(RIPPLE);
  if (!host || host.disabled || host.closest(".docv__bar")) return;
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  const r = host.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
  const box = document.createElement("span"); box.className = "rpl"; box.setAttribute("aria-hidden", "true");
  const ink = document.createElement("i");
  ink.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  box.append(ink); host.append(box);
  setTimeout(() => box.remove(), 650);
}
function chips(e) {
  const b = e.target.closest(".mark button, [data-all]");
  if (!b || calm()) return;
  setTimeout(() => {
    const list = b.matches("[data-all]") ? $$(".mark button.on", view()).slice(0, 60) : $$("button.on", b.parentElement);
    list.forEach((x, i) => { x.classList.remove("is-pop"); void x.offsetWidth; x.style.setProperty("--pi", Math.min(i, MAX_ANIM)); x.classList.add("is-pop"); });
  }, 0);
}

/* =====================================================================
   wiring
   ===================================================================== */
/* A live (soft) re-render must not replay the page's entrance. app.js zeroes animation durations for
   two frames; when it lets go, Chrome re-activates those finished entrances and every card fades in
   again. Cancelling the finite CSS animations of the fresh nodes keeps them settled (infinite ones,
   like the Live dot, and the yellow "changed" flash keep running). */
const KEEP = /^(flash|suRing|pop|suBadge)$/;
function settle(scope) {
  if (typeof CSSAnimation === "undefined" || !scope.getAnimations) return;
  for (const a of scope.getAnimations({ subtree: true })) {
    if (!(a instanceof CSSAnimation) || KEEP.test(a.animationName)) continue;
    if (a.effect?.getTiming?.().iterations === Infinity) continue;
    a.cancel();
  }
}

function watchView() {
  const v = view(); if (!v) return;
  let queued = false;
  new MutationObserver(muts => {
    // ignore the small things this module adds itself
    if (muts.every(m => [...m.addedNodes, ...m.removedNodes].every(n => n.nodeType !== 1 || n.matches?.(".rpl, .tabs__mk, .empty__owl, .su-owl, .ghost")))) return;
    const soft = v.classList.contains("soft");
    if (soft) settle(v);
    if (pending) flip(v);        // before anything else changes the layout
    if (queued) return; queued = true;
    queueMicrotask(() => { queued = false; enhance(v, soft); });
  }).observe(v, { childList: true, subtree: true });
}

function init() {
  initLogin();
  watchApp();
  watchChrome();
  watchView();
  // a click that will change the page: remember the layout first (capture runs before the app's handlers)
  document.addEventListener("click", e => {
    const v = view(); if (!v || calm()) return;
    const btn = e.target.closest("button, a, [role=button], input[type=checkbox]");
    if (!btn) return;
    if (v.contains(btn) || btn.closest(".mdl, .pop, .pal")) {
      pending = { m: snap(v), at: performance.now(), hash: location.hash };
      rememberRow(btn);
    }
    if (btn.matches(".tab")) setTimeout(() => syncTabs(v), 0);
  }, true);
  // "Larger text" changes every width: re-measure the sliding markers
  let lastLarge = root.classList.contains("large");
  new MutationObserver(() => {
    const l = root.classList.contains("large"); if (l === lastLarge) return; lastLarge = l;
    requestAnimationFrame(() => { const v = view(); if (v) syncTabs(v); tabbarMarker(); });
  }).observe(root, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("pointerdown", ripple, { passive: true });
  document.addEventListener("click", chips);
}
init();
