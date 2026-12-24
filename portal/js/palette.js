/* Search everything (Ctrl K): people, classes, exams, invoices, enquiries, tickets, pages and
   actions. It searches only what the signed-in person is already allowed to open. */
import * as D from "./db.js";
import { $, $$, esc, fmtDate, today, money, debounce } from "./util.js";
import { icon, avatarImg } from "./ui.js";
import { actionsFor } from "./actions.js";

const RKEY = () => `su-recent-${D.me?.role}-${D.me?.ref}`;
const recents = () => { try { return JSON.parse(localStorage.getItem(RKEY()) || "[]"); } catch { return []; } };
export function remember(id, label) {
  if (!D.me || !id || D.me.actor) return;
  try { localStorage.setItem(RKEY(), JSON.stringify([{ id, label }, ...recents().filter(r => r.id !== id)].slice(0, 5))); } catch { /* full storage never blocks work */ }
}

function build(nav, go, refresh) {
  const role = D.me.role, dept = D.deptOf(), out = [];
  const add = (group, label, sub, ic, run, extra = {}) => out.push({ group, label, sub, ic, run, key: `${label} ${sub} ${extra.more || ""}`.toLowerCase(), ...extra });
  const seen = new Set();
  nav.forEach(g => g.items.forEach(i => { seen.add(i.id); add("Pages", i.label, g.group || "", i.icon, () => go(i.id)); }));
  add("Pages", "My profile", "Password, display, sign-ins", "user", () => go("profile"));
  actionsFor(go, refresh).forEach(a => add("Do something", a.label, a.hint || "", a.icon, a.run));
  const admin = role === "admin", teacher = role === "staff" && dept === "teaching";
  if (admin || teacher) D.myStudents().filter(s => s.status === "active").forEach(s => add("Students", s.name, `${D.batch(s.batchId)?.short}, ${s.admNo}`, "", () => go("student", { id: s.id }), { person: { name: s.name }, more: D.parent(s.parentId)?.name || "" }));
  if (admin) {
    const open = (r, id) => async () => (await import("./views/admin.js")).openPerson(r, id, refresh);
    D.db.parents.filter(p => p.status === "active").forEach(p => add("Parents", p.name, `Parent of ${p.studentIds.map(id => D.student(id)?.name.split(" ")[0]).join(", ")}, ${p.phone}`, "", open("parent", p.id), { person: { name: p.name } }));
    D.db.staff.forEach(s => add("Staff", s.name, `${s.designation}${s.subjects.length ? ", " + s.subjects.join(", ") : ""}`, "", open("staff", s.id), { person: s }));
    D.db.batches.forEach(b => add("Classes", b.name, `${b.room}, ${D.db.students.filter(s => s.batchId === b.id && s.status === "active").length} students`, "calendar", () => go("classes", { b: b.id }), { more: b.short }));
  }
  if (teacher) D.myBatchIds().map(D.batch).forEach(b => add("Classes", b.name, b.room, "calendar", () => go("attendance", { b: b.id }), { more: b.short }));
  if (role !== "staff" || teacher) D.examsFor(D.myBatchIds()).filter(e => e.date >= today() || e.status === "published").reverse().forEach(e => add("Exams", `${e.subject}, ${e.title}`, `${D.batch(e.batchId).short}, ${fmtDate(e.date)}`, "clipboard", () => go(admin || teacher ? "exams" : "results", { b: e.batchId })));
  const inv = admin || dept === "finance" ? D.db.invoices : role === "parent" ? D.invoicesFor(D.myStudents().map(s => s.id)) : [];
  inv.filter(i => i.status !== "void").forEach(i => add("Invoices", i.no, `${D.student(i.studentId)?.name}, ${money(i.total)}, ${i.status}`, "receipt", () => admin ? go("finance", { tab: "all", q: i.no }) : go("fees", { q: i.no })));
  if (admin || dept === "marketing") D.leadsForMe().forEach(l => add("Enquiries", l.name, `${l.interest || ""}, ${l.phone}`, "phone", async () => (await import("./views/ops.js")).openLead(l.id, refresh)));
  if (admin || (role === "staff" && !teacher)) D.ticketsForMe().forEach(t => add("Requests", t.title, `${D.REQ_DEPTS[D.tdept(t)]}, ${D.TICKET_STATUS[t.status]}`, "tool", async () => (await import("./views/ops.js")).openTicket(t.id, refresh)));
  if (role === "parent" || role === "student" || teacher) D.db.materials.filter(m => D.myBatchIds().includes(m.batchId)).forEach(m => add("Notes", m.title, `${m.subject}${m.chapter ? ", " + m.chapter : ""}`, "book", () => go("materials")));
  D.papers().forEach(p => add("Question papers", D.paperName(p), D.paperClass(p), "file", async () => (await import("./views/papers.js")).paperSheet(p.id, refresh), { more: "question bank previous year" }));
  return out;
}
/** Best matches first: starts with, then a word starts with, then contains; every typed word must match. */
function rank(list, q) {
  const w = q.toLowerCase().split(/\s+/).filter(Boolean);
  return list.map(x => {
    const l = x.label.toLowerCase(); let n = 0;
    for (const t of w) { if (l.startsWith(t)) n += 5; else if (l.includes(" " + t)) n += 4; else if (l.includes(t)) n += 2; else if (x.key.includes(t)) n += 1; else return null; }
    return { x, n };
  }).filter(Boolean).sort((a, b) => b.n - a.n).map(r => r.x);
}
const mark = (t, q) => { let h = esc(t); q.split(/\s+/).filter(x => x.length > 1).forEach(w => { h = h.replace(new RegExp(`(${esc(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?![^<]*>)`, "ig"), "<mark>$1</mark>"); }); return h; };

let openEl = null;
export function openPalette({ nav, go, refresh }) {
  if (openEl) { openEl.close(); return; }
  const list = build(nav, go, refresh), prev = document.activeElement;
  const el = document.createElement("div");
  el.className = "pal"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Search the portal");
  el.innerHTML = `<div class="pal__bg"></div><div class="pal__c"><label class="pal__q">${icon("search")}<input id="palQ" autocomplete="off" spellcheck="false" placeholder="${D.me.role === "admin" ? "Search people, classes, invoices, or type what you want to do" : "Search pages, exams, notes or actions"}" role="combobox" aria-expanded="true" aria-controls="palL" aria-label="Search"><button type="button" class="icon-btn pal__x" aria-label="Close search">${icon("x")}</button></label><div class="pal__l" id="palL" role="listbox"></div><div class="pal__f"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span></div></div>`;
  document.body.append(el); document.body.classList.add("has-modal");
  requestAnimationFrame(() => el.classList.add("in"));
  const inp = $("#palQ", el), box = $("#palL", el);
  let shown = [], at = 0;
  const close = () => { openEl = null; el.classList.remove("in"); if (!$(".mdl")) document.body.classList.remove("has-modal"); setTimeout(() => el.remove(), 180); if (prev?.isConnected) prev.focus({ preventScroll: true }); };
  openEl = { close };
  const pick = i => { const x = shown[i]; if (!x) return; close(); x.run(); };
  const draw = () => {
    const q = inp.value.trim();
    let groups;
    if (!q) {
      const rec = recents().map(r => list.find(x => x.group === "Pages" && nav.some(g => g.items.some(i => i.id === r.id && i.label === x.label)))).filter(Boolean).slice(1, 5);
      groups = [["Recent", rec], ["Do something", list.filter(x => x.group === "Do something").slice(0, 6)], ["Pages", list.filter(x => x.group === "Pages" && !rec.includes(x)).slice(0, 5)]];
    } else {
      const by = new Map(); rank(list, q).slice(0, 60).forEach(x => { const l = by.get(x.group) || []; if (l.length < 6) l.push(x); by.set(x.group, l); });
      groups = [...by.entries()];
      groups.push(["Ask", [{ label: `Ask Smart Up AI: ${q}`, sub: "", ic: "sparkles", run: () => document.dispatchEvent(new CustomEvent("su-ask", { detail: q })) }]]);
    }
    shown = groups.flatMap(g => g[1]); at = Math.min(at, Math.max(0, shown.length - 1));
    let i = 0;
    box.innerHTML = groups.filter(g => g[1].length).map(([g, l]) => `<div class="pal__g">${esc(g)}</div>${l.map(x => `<button type="button" class="pal__i" role="option" id="pal${i}" data-i="${i++}">${x.person ? avatarImg(x.person, 30) : `<span class="pal__ic">${icon(x.ic || "grid")}</span>`}<span><b>${mark(x.label, q)}</b>${x.sub ? `<small>${mark(x.sub, q)}</small>` : ""}</span></button>`).join("")}`).join("");
    sel();
  };
  const sel = () => { $$(".pal__i", box).forEach(b => { const on = +b.dataset.i === at; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); if (on) { b.scrollIntoView({ block: "nearest" }); inp.setAttribute("aria-activedescendant", b.id); } }); };
  inp.oninput = debounce(() => { at = 0; draw(); }, 40);
  el.addEventListener("keydown", e => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === "ArrowDown" || (e.key === "Tab" && !e.shiftKey)) { e.preventDefault(); at = (at + 1) % (shown.length || 1); sel(); }
    else if (e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey)) { e.preventDefault(); at = (at - 1 + shown.length) % (shown.length || 1); sel(); }
    else if (e.key === "Enter") { e.preventDefault(); pick(at); }
  });
  box.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) pick(+b.dataset.i); });
  box.addEventListener("pointermove", e => { const b = e.target.closest("[data-i]"); if (b && +b.dataset.i !== at) { at = +b.dataset.i; sel(); } });
  $(".pal__bg", el).onclick = close;
  $(".pal__x", el).onclick = e => { e.preventDefault(); close(); };
  draw(); inp.focus();
}
