/* Marketing department: call the enquiries the admin shares, record every outcome. */
import * as D from "../db.js";
import { heroize as _hero } from "../ui.js";
import { $, $$, esc, fmtDate, today, ago, addDays } from "../util.js";
import { icon, card, empty, stat, avatarImg, hbars } from "../ui.js";
import { leadsView, leadRow, wireLeads, ticketsView } from "./ops.js";
import { views as staffViews } from "./staff.js";

import { calendarView } from "./calendar.js";
import { flow } from "../board.js";

export const home = "home";
const pool = () => D.leadsForMe();
const mine = () => pool().filter(l => l.claimedBy === D.me.ref && l.status !== "completed");
const fresh = () => pool().filter(l => !l.claimedBy && l.status !== "completed");

export const nav = [
  { items: [
    { id: "home", label: "My day", icon: "home" },
    { id: "leads", label: "Enquiries to call", icon: "phone", badge: () => fresh().length + mine().filter(D.leadOverdue).length, urgent: () => pool().some(D.leadOverdue) },
    { id: "requests", label: "Team requests", icon: "inbox", badge: () => D.ticketsForMe().filter(t => t.status !== "done").length, urgent: () => D.ticketsForMe().some(t => t.status !== "done" && (t.priority === "urgent" || D.ticketOverdue(t))) },
  ] },
  { group: "Office", items: [
    { id: "calendar", label: "Calendar", icon: "calendar" },
    { id: "messages", label: "Messages", icon: "chat", badge: () => D.myNotifications().filter(n => !n.read && n.link === "messages").length },
    { id: "salary", label: "My salary", icon: "briefcase" }
  ] }
];
export function urgent() {
  const out = D.myNotifications().filter(n => !n.read && n.level === "urgent" && !D.isUrgentNote(n)).slice(0, 2).map(n => ({ title: n.text, go: n.link }));
  const od = pool().filter(l => D.leadOverdue(l) && (!l.claimedBy || l.claimedBy === D.me.ref));
  if (od.length) out.push({ title: `${od.length} enquir${od.length === 1 ? "y is" : "ies are"} pending for more than 3 days`, text: "Admins can see this. Call them today.", go: "leads?status=urgent" });
  return out;
}
export const views = {
  home(el, params, ctx) {
    const me = D.staff(D.me.ref);
    const all = pool();
    const wk = Date.now() - 7 * 864e5;
    const callsBy = id => all.reduce((a, l) => a + l.history.filter(h => h.by.role === "staff" && h.by.ref === id && h.action === "Called" && h.at > wk).length, 0);
    const team = D.db.staff.filter(s => s.dept === "marketing").map(s => ({ s, calls: callsBy(s.id), done: all.filter(l => l.completedBy?.ref === s.id && l.completedAt > wk).length })).sort((a, b) => b.calls - a.calls);
    const myCallsToday = all.reduce((a, l) => a + l.history.filter(h => h.by.ref === D.me.ref && h.action === "Called" && new Date(h.at).toDateString() === new Date().toDateString()).length, 0);
    const next = fresh().sort((a, b) => (D.leadOverdue(b) - D.leadOverdue(a)) || a.at - b.at).slice(0, 6);
    const follow = mine().sort((a, b) => (D.leadOverdue(b) - D.leadOverdue(a)) || a.lastAt - b.lastAt).slice(0, 8);
    el.innerHTML = `<div class="ph"><div><h2>Hello, ${esc(me.name.split(" ")[0])}</h2><p>${fmtDate(today(), { day: true, long: true })}. ${esc(me.designation)}</p></div><div class="ph__a"><a class="btn btn--primary" href="#/leads">${icon("phone")} All enquiries</a></div></div>
    <div class="stats">${stat("Calls today", myCallsToday, "Logged by you", "brand", "phone")}${stat("My open enquiries", mine().length, `${mine().filter(l => l.status === "review").length} under review`, "info", "user")}${stat("New in the pool", fresh().length, "Nobody has picked these up", fresh().length ? "warn" : "ok", "inbox")}${stat("Urgent", all.filter(D.leadOverdue).length, "Pending 3+ days", all.some(D.leadOverdue) ? "bad" : "ok", "flag")}</div>
    <section class="card"><header class="card__h"><h3>Enquiries, from first call to admission</h3><a class="link small" href="#/leads">All enquiries</a></header><div class="card__b">${flow([{ label: "Nobody has called yet", n: fresh().length, go: "leads", tone: "warn" }, { label: "Being called", n: all.filter(l => l.claimedBy && l.status === "pending").length, go: "leads", tone: "info", sub: mine().length ? `${mine().length} with you` : "" }, { label: "Under review", n: all.filter(l => l.status === "review").length, go: "leads", tone: "brand" }, { label: "Completed", n: all.filter(l => l.status === "completed").length, go: "leads", tone: "ok" }])}</div></section>
    <div class="grid g-main"><div class="grid" style="align-content:start">
      ${card(`${icon("phone")} Call next`, next.length ? `<ul class="leads">${next.map(leadRow).join("")}</ul>` : empty("No new enquiries waiting. Nice work!", "check"), { sub: "Oldest first — urgent ones on top" })}
      ${card(`${icon("refresh")} My follow-ups`, follow.length ? `<ul class="leads">${follow.map(leadRow).join("")}</ul>` : empty("Nothing to follow up."))}
    </div><div class="grid" style="align-content:start">
      ${card(`${icon("users")} Team this week`, `<ul class="list">${team.map(t => `<li>${avatarImg(t.s, 34)}<div class="list__main"><b>${esc(t.s.name)}${t.s.id === D.me.ref ? " (you)" : ""}</b><small>${t.calls} call${t.calls === 1 ? "" : "s"} · ${t.done} completed</small></div></li>`).join("")}</ul>`)}
    </div></div>`;
    wireLeads(el, ctx.refresh);
  },
  leads(el, params, ctx) { leadsView(el, params, ctx); },
  requests: (el, params, ctx) => ticketsView(el, params, ctx),
  calendar: (el, params, ctx) => calendarView(el, params, ctx),
  messages: (el, params, ctx) => staffViews.messages(el, params, ctx),
  salary: (el, params, ctx) => staffViews.salary(el, params, ctx),
  profile: (el, params, ctx) => staffViews.profile(el, params, ctx)
};

{ const h = views.home; views.home = (el, params, ctx) => {
  h(el, params, ctx);
  const L = D.leadsForMe().filter(l => l.status !== "completed"), hot = L.filter(l => l.ai?.temp === "hot" && !l.claimedBy).length, pool = L.filter(l => !l.claimedBy).length, mine = L.filter(l => l.claimedBy === D.me.ref).length;
  const rq = D.ticketsForMe().filter(t => !["done", "returned"].includes(t.status)).length;
  _hero(el, `${hot ? `<b>${hot} hot lead${hot === 1 ? "" : "s"}</b> to call first · ` : ""}${pool} in the team pool · ${mine} with you${rq ? ` · ${rq} team request${rq === 1 ? "" : "s"}` : ""}. New website enquiries arrive here automatically, scored by Smart Up AI.`);
}; }
