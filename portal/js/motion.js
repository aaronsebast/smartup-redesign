/* Small, purposeful motion: numbers that count to their value, values that flash when they
   change live, and a marker that slides to the page you open. Off when the person prefers calm. */
import { $, $$ } from "./util.js";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
const NUM = /^(\s*[−-]?₹?\s*)([\d,]+)(\.\d+)?([^\d].*)?$/s;
const SEL = ".stat__v, .ptile > b, [data-live], .ring__c b";
const keyOf = el => el.dataset.live || (el.closest(".stat")?.querySelector(".stat__l")?.textContent) || "";

function run(el, from, ms) {
  if (el.children.length) return;
  const text = el.textContent, m = text.match(NUM);
  if (!m) return;
  const to = +(m[2].replace(/,/g, "") + (m[3] || "")), dec = m[3] ? m[3].length - 1 : 0, comma = m[2].includes(",");
  if (!isFinite(to) || to === from || to < 3) return;
  const t0 = performance.now(), id = (el._n = (el._n || 0) + 1);
  tick(now => {
    if (el._n !== id || !el.isConnected) return false;
    const k = Math.min(1, Math.max(0, (now - t0) / ms)), e = 1 - Math.pow(1 - k, 4), v = from + (to - from) * e;
    el.textContent = k === 1 ? text : m[1] + (comma ? Math.round(v).toLocaleString("en-IN") : v.toFixed(dec)) + (m[4] || "");
    return k < 1;
  });
}
/* one shared animation frame for every counter on the page */
const jobs = new Set(); let frame = 0;
function loop(now) { frame = 0; jobs.forEach(j => { if (!j(now)) jobs.delete(j); }); if (jobs.size) frame = requestAnimationFrame(loop); }
function tick(fn) { jobs.add(fn); if (!frame) frame = requestAnimationFrame(loop); }
/** Count the figures that are on screen; the rest count when they scroll in (see anim.js). */
export function countUp(root) { if (!calm()) $$(SEL, root).filter(el => el.getBoundingClientRect().top < innerHeight).slice(0, 24).forEach(el => run(el, 0, 700)); }

/** Before a live update: remember what each figure said. */
export function snapshot(root) { const m = new Map(); $$(SEL, root).forEach(el => { const k = keyOf(el); if (k) m.set(k, el.textContent); }); return m; }
/** After it: roll from the old number to the new one and flash the change once. */
export function showChanges(root, before) {
  $$(SEL, root).forEach(el => {
    const k = keyOf(el), old = before.get(k);
    if (!k || old === undefined || old === el.textContent) return;
    const box = el.closest(".stat, .kpi, .flow__s, .ptile") || el;
    box.classList.remove("flash"); void box.offsetWidth; box.classList.add("flash");
    const m = old.match(NUM);
    if (m && !calm()) run(el, +(m[2].replace(/,/g, "") + (m[3] || "")), 600);
  });
}
/** The marker beside the open page in the menu. */
export function slideMarker(nav) {
  const on = $(".nav__a.on", nav); let mk = $(".nav__mk", nav);
  if (!mk) { mk = document.createElement("i"); mk.className = "nav__mk"; nav.prepend(mk); }
  const shown = on && on.offsetParent;
  mk.style.opacity = shown ? 1 : 0;
  if (shown) { mk.style.transform = `translateY(${on.offsetTop}px)`; mk.style.height = on.offsetHeight + "px"; }
}
/** One soft burst of paper for a finished job (approvals, all caught up). */
export function celebrate(x = innerWidth / 2, y = innerHeight / 3) {
  if (calm()) return;
  const box = document.createElement("div"); box.className = "confetti"; box.style.left = x + "px"; box.style.top = y + "px";
  const c = ["#5b2ca5", "#f2e40b", "#a77ff0", "#187a4e", "#fff"];
  for (let i = 0; i < 18; i++) { const s = document.createElement("i"), a = Math.random() * Math.PI * 2, r = 50 + Math.random() * 90; s.style.cssText = `--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r - 50}px;--r:${Math.random() * 540 - 270}deg;background:${c[i % 5]}`; box.append(s); }
  document.body.append(box); setTimeout(() => box.remove(), 1100);
}
