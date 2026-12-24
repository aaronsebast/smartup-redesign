/* IT support department: tickets forwarded by the admins, plus a read-only view of system health. */
import * as D from "../db.js";
import { $, $$, esc, fmtDate, today, ago } from "../util.js";
import { icon, card, empty, stat, pill } from "../ui.js";
import { ticketsView, ticketRow, wireTickets } from "./ops.js";
import { views as staffViews } from "./staff.js";
import { runChecks, healthScore } from "../sentinel.js";
import { head } from "./shared.js";
import { heroize } from "../ui.js";

import { calendarView } from "./calendar.js";
import { flow } from "../board.js";

export const home = "home";
const active = () => D.ticketsForMe().filter(t => t.status !== "done");
export const nav = [
  { items: [
    { id: "home", label: "Today", icon: "home" },
    { id: "tickets", label: "IT tickets", icon: "tool", badge: () => active().length, urgent: () => active().some(t => t.priority === "urgent" || D.ticketOverdue(t)) },
    { id: "health", label: "System status", icon: "pulse" }
  ] },
  { group: "Office", items: [
    { id: "calendar", label: "Calendar", icon: "calendar" },
    { id: "messages", label: "Messages", icon: "chat", badge: () => D.myNotifications().filter(n => !n.read && n.link === "messages").length },
    { id: "salary", label: "My salary", icon: "briefcase" }
  ] }
];
export function urgent() {
  const out = D.myNotifications().filter(n => !n.read && n.level === "urgent" && !D.isUrgentNote(n)).slice(0, 2).map(n => ({ title: n.text, go: n.link }));
  const od = active().filter(D.ticketOverdue);
  if (od.length) out.push({ title: `${od.length} ticket${od.length > 1 ? "s are" : " is"} over 3 days old — escalated to admin`, text: od.map(t => t.title).join(" · "), go: "tickets" });
  return out;
}
export const views = {
  home(el, params, ctx) {
    const me = D.staff(D.me.ref);
    const a = active();
    const queue = a.filter(t => t.status === "open").sort((x, y) => ((y.priority === "urgent") - (x.priority === "urgent")) || x.forwardedAt - y.forwardedAt);
    const minex = a.filter(t => t.claimedBy === D.me.ref);
    const done = D.ticketsForMe().filter(t => t.status === "done" && t.claimedBy === D.me.ref);
    el.innerHTML = `<div class="ph"><div><h2>Hello, ${esc(me.name.split(" ")[0])}</h2><p>${fmtDate(today(), { day: true, long: true })}. ${esc(me.designation)}</p></div><div class="ph__a"><a class="btn btn--primary" href="#/tickets">${icon("tool")} All tickets</a></div></div>
    <div class="stats">${stat("Waiting for IT", queue.length, `${queue.filter(t => t.priority === "urgent").length} urgent`, queue.length ? "warn" : "ok", "inbox")}${stat("Mine in progress", minex.length, "", "info", "tool")}${stat("Escalated", a.filter(D.ticketOverdue).length, "Over 3 days", a.some(D.ticketOverdue) ? "bad" : "ok", "flag")}${stat("I fixed", done.length, "This year", "ok", "check")}</div>
    <section class="card"><header class="card__h"><h3>Requests, from report to fix</h3></header><div class="card__b">${flow([{ label: "Waiting", n: queue.length, go: "tickets", tone: "warn" }, { label: "In progress", n: a.filter(t => t.status === "progress").length, go: "tickets", tone: "info", sub: minex.length ? `${minex.length} with you` : "" }, { label: "Fixed", n: D.ticketsForMe().filter(t => t.status === "done").length, go: "tickets", tone: "ok" }])}</div></section>
    <div class="grid g2">${card(`${icon("inbox")} Pick up next`, queue.length ? `<ul class="leads">${queue.map(ticketRow).join("")}</ul>` : empty("Queue is empty.", "check"))}${card(`${icon("tool")} I'm working on`, minex.length ? `<ul class="leads">${minex.map(ticketRow).join("")}</ul>` : empty("Nothing in progress."))}</div>`;
    wireTickets(el, ctx.refresh);
  },
  tickets(el, params, ctx) { ticketsView(el, params, ctx); },
  health(el) {
    const checks = runChecks(), score = healthScore(checks);
    el.innerHTML = `${head("System status", "What the AI operations agent sees right now. Admins decide on fixes; send them a message if something technical needs attention.")}
    <div class="stats">${stat("Health score", score + "/100", `${checks.filter(c => c.level === "bad").length} critical · ${checks.filter(c => c.level === "warn").length} warnings`, score >= 85 ? "ok" : score >= 60 ? "warn" : "bad", "pulse")}${stat("Online now", D.online().length, "people using the portal", "info", "activity")}${stat("Open system alerts", D.db.incidents.filter(i => i.status === "open").length, "", "", "alert")}</div>
    ${card("Checks", `<ul class="list">${checks.map(c => `<li><span class="hdot ${c.level === "info" ? "ok" : c.level}"></span><div class="list__main"><b>${esc(c.title)}</b>${c.detail ? `<small>${esc(c.detail)}</small>` : ""}</div></li>`).join("")}</ul>`)}
    ${card("Recent system alerts", D.db.incidents.length ? `<ul class="list">${D.db.incidents.slice(0, 10).map(i => `<li><div class="list__main"><b>${esc(i.message)}</b><small>${ago(i.at)}${i.count > 1 ? ` · seen ${i.count}×` : ""}${i.fix ? " · " + esc(i.fix) : ""}</small></div>${pill(i.status, i.status === "resolved" ? "ok" : "warn")}</li>`).join("")}</ul>` : empty("No alerts."))}`;
  },
  calendar: (el, params, ctx) => calendarView(el, params, ctx),
  messages: (el, params, ctx) => staffViews.messages(el, params, ctx),
  salary: (el, params, ctx) => staffViews.salary(el, params, ctx),
  profile: (el, params, ctx) => staffViews.profile(el, params, ctx)
};

{ const h = views.home; views.home = (el, params, ctx) => {
  h(el, params, ctx);
  const a = active(), urg = a.filter(t => t.priority === "urgent").length, ai = a.filter(t => t.ai?.auto).length, late = a.filter(D.ticketOverdue).length;
  heroize(el, a.length ? `<b>${a.length} ticket${a.length === 1 ? "" : "s"}</b> open${urg ? `, <b>${urg} urgent</b>` : ""}${late ? ` · <b>${late}</b> past 3 days` : ""}. Smart Up AI sent ${ai} of them straight to you. Ask me “how to fix …” for step-by-step guides.` : "No open tickets — all fixed. Ask me “how to fix …” any time for step-by-step guides.");
}; }
