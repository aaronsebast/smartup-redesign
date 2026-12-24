/* The admin's dashboard, in the order they like it: hide, show and move its parts.
   Kept per admin on this device. */
import * as D from "../db.js";
import { $, $$, esc } from "../util.js";
import { icon, modal } from "../ui.js";

const PARTS = [["stats", "Key figures"], ["board", "Today's classes"], ["needs", "Needs you, and what is happening now"], ["flow", "Enquiries, from first call to admission"], ["teams", "Smart Up AI and teams"]];
const KEY = () => `su-home-${D.me.ref}`;
function layout() {
  let l = null; try { l = JSON.parse(localStorage.getItem(KEY()) || "null"); } catch { /* default */ }
  const ok = Array.isArray(l) ? l.filter(x => PARTS.some(p => p[0] === x?.id)) : [];
  return [...ok, ...PARTS.filter(p => !ok.some(x => x.id === p[0])).map(p => ({ id: p[0], on: true }))];
}
const save = l => { try { localStorage.setItem(KEY(), JSON.stringify(l)); } catch { /* storage full */ } };
/** The dashboard is drawn in its usual order; this puts the parts where the admin wants them. */
export function arrange(el) {
  const kids = [...el.children].filter(x => !x.matches(".ph")), by = {};
  PARTS.forEach((p, i) => (by[p[0]] = kids[i]));
  layout().forEach(x => { const n = by[x.id]; if (!n) return; n.hidden = !x.on; el.append(n); });
}
export function homeModal(after) {
  let l = layout();
  modal({
    title: "Arrange your dashboard", body: `<ul class="hsec"></ul><p class="muted small" style="margin-top:12px">Widgets have their own switches: use the settings button on the time and weather widget.</p>`,
    foot: `<button class="btn btn--ghost" data-reset>Usual order</button><button class="btn btn--primary" data-close>Done</button>`,
    onMount(m) {
      const ul = $(".hsec", m);
      const draw = focus => {
        ul.innerHTML = l.map((x, i) => `<li data-id="${x.id}"><label><input type="checkbox" ${x.on ? "checked" : ""}><span>${esc(PARTS.find(p => p[0] === x.id)[1])}</span></label><button type="button" class="icon-btn" data-up="${i}" ${i ? "" : "disabled"} aria-label="Move up"><span style="display:grid;rotate:-90deg">${icon("chevron")}</span></button><button type="button" class="icon-btn" data-dn="${i}" ${i < l.length - 1 ? "" : "disabled"} aria-label="Move down"><span style="display:grid;rotate:90deg">${icon("chevron")}</span></button></li>`).join("");
        $$("input", ul).forEach((c, i) => c.onchange = () => { l[i].on = c.checked; save(l); after(); });
        const move = (i, n) => { const [x] = l.splice(i, 1); l.splice(i + n, 0, x); save(l); draw(x.id); after(); };
        $$("[data-up]", ul).forEach(b => b.onclick = () => move(+b.dataset.up, -1)); $$("[data-dn]", ul).forEach(b => b.onclick = () => move(+b.dataset.dn, 1));
        if (focus) $(`[data-id="${focus}"] button:not(:disabled)`, ul)?.focus();
      };
      draw(); $("[data-reset]", m).onclick = () => { l = PARTS.map(p => ({ id: p[0], on: true })); save(l); draw(); after(); };
    }
  });
}
