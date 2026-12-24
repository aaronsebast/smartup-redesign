/* Notifications: a panel that slides in from the side, grouped by day, live while it is open. */
import * as D from "./db.js";
import { $, $$, esc, ago, fmtStamp, today, iso, addDays, fmtDate } from "./util.js";
import { icon, modal, pill } from "./ui.js";

const KIND = [[/^messages/, "chat"], [/^(fees|approvals|finance|expenses)/, "wallet"], [/^(results|exams|reviews|progress)/, "clipboard"], [/^(schedule|calendar|classes)/, "calendar"], [/^(attendance)/, "checks"], [/^(materials|papers)/, "book"], [/^(enquiries|leads)/, "phone"], [/^(tickets|requests)/, "tool"], [/^(payroll|salary)/, "briefcase"], [/^(help|feedback)/, "help"], [/^autopilot/, "spark"]];
const kindIcon = n => n.bc ? "send" : n.level === "urgent" ? "flag" : (KIND.find(([r]) => r.test(n.link || "")) || [0, "bell"])[1];
let el = null, filter = "all";

export function readMessage(id) {
  const b = D.broadcast(id); if (!b) return;
  modal({ title: b.title, kicker: `${D.nameOf(b.by)}, ${fmtStamp(b.sentAt || b.at)}`, body: `${b.level === "urgent" ? pill("Urgent", "urgent") : ""}<div class="letter">${esc(b.text)}</div>`, foot: `<button class="btn btn--primary" data-close>Done</button>` });
}
export function drawInbox() {
  if (!el) return;
  const all = D.myNotifications(), list = all.filter(n => filter === "all" || (filter === "unread" ? !n.read : n.level === "urgent")).slice(0, 80);
  const unread = all.filter(n => !n.read).length, t = today(), y = addDays(t, -1);
  const day = n => { const d = iso(new Date(n.at)); return d === t ? "Today" : d === y ? "Yesterday" : fmtDate(d, { day: true, noYear: true }); };
  let last = "";
  $(".ibx__sub", el).textContent = unread ? `${unread} unread` : "You have read everything";
  $$("[data-f]", el).forEach(b => b.classList.toggle("on", b.dataset.f === filter));
  $("[data-all]", el).disabled = !unread;
  $(".ibx__b", el).innerHTML = list.length ? list.map((n, i) => { const g = day(n), h = g !== last ? `<h4>${esc(g)}</h4>` : ""; last = g; return `${h}<button type="button" class="ibx__i ${n.read ? "" : "is-new"} ${n.level === "urgent" ? "is-urgent" : ""}" data-n="${n.id}" style="--d:${Math.min(i, 10) * 25}ms"><span class="ibx__ic">${icon(kindIcon(n))}</span><span><b>${esc(n.text)}</b><small>${ago(n.at)}</small></span></button>`; }).join("") : `<div class="empty">${icon("check")}<p>${filter === "all" ? "Nothing yet. New updates appear here the moment they happen." : "Nothing here."}</p></div>`;
}
export function closeInbox() { if (!el) return; const x = el; el = null; x.classList.remove("in"); document.removeEventListener("keydown", esck); setTimeout(() => x.remove(), 260); $("#bellBtn")?.focus({ preventScroll: true }); }
const esck = e => { if (e.key === "Escape" && !$(".mdl")) closeInbox(); };
export function openInbox(go) {
  if (el) { closeInbox(); return; }
  filter = "all";
  el = document.createElement("div"); el.className = "ibx"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Notifications");
  el.innerHTML = `<div class="ibx__bg"></div><aside class="ibx__p"><header><div><h3>Notifications</h3><p class="ibx__sub"></p></div><button class="icon-btn" data-x aria-label="Close">${icon("x")}</button></header>
    <div class="ibx__t"><div class="seg" role="group" aria-label="Filter"><button data-f="all">All</button><button data-f="unread">Unread</button><button data-f="urgent">Urgent</button></div><button class="link small" data-all id="readAll">Mark all as read</button></div><div class="ibx__b"></div></aside>`;
  document.body.append(el); drawInbox();
  requestAnimationFrame(() => el?.classList.add("in"));
  $(".ibx__bg", el).onclick = closeInbox; $("[data-x]", el).onclick = closeInbox;
  $$("[data-f]", el).forEach(b => b.onclick = () => { filter = b.dataset.f; drawInbox(); });
  $("[data-all]", el).onclick = () => D.markRead(true);
  $(".ibx__b", el).onclick = e => {
    const b = e.target.closest("[data-n]"); if (!b) return;
    const n = D.myNotifications().find(x => x.id === b.dataset.n); if (!n) return;
    D.markRead(false, n.id);
    if (n.bc) { readMessage(n.bc); return; }
    closeInbox(); const [id, qs] = String(n.link || "home").split("?"); go(id, qs ? Object.fromEntries(new URLSearchParams(qs)) : undefined);
  };
  document.addEventListener("keydown", esck);
  $("[data-x]", el).focus();
}
