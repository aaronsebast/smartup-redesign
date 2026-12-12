/* Admin · AI autopilot — what Smart Up AI did on its own, how accurate it is, and the few things
   that still need a human (error reports, requests it wasn't sure about, enquiries it kept back). */
import * as D from "../db.js";
import { $, $$, esc, ago } from "../util.js";
import { icon, card, empty, pill, toast, confirm1 } from "../ui.js";
import { head } from "./shared.js";
import { openTicket, openLead, forwardModal, tempChip } from "./ops.js";
import { classify, explain, teamShort } from "../brain.js";

const TEAM_IC = { it: "tool", finance: "rupee", marketing: "megaphone" };
const week = 7 * 864e5;
export const aiTickets = () => D.db.tickets.filter(t => t.ai?.auto);
export const aiLeads = () => D.db.leads.filter(l => l.sharedBy === "ai" || (l.ai && !l.ai.customer));
export const returned = () => D.db.tickets.filter(t => t.status === "returned");
export const unsure = () => D.threadsForMe().filter(t => t.kind === "staff-admin" && t.status !== "resolved" && !t.ticketId);
export const keptLeads = () => D.db.leads.filter(l => !l.shared && l.status !== "completed" && (l.returned || (l.ai && !l.ai.customer)));
export const decisions = () => returned().length + unsure().length + keptLeads().length;

export function accuracy() {
  const t = aiTickets(); if (!t.length) return 100;
  const wrong = t.filter(x => x.status === "returned" || x.history.some(h => /Re-routed/.test(h.action))).length;
  return Math.round(((t.length - wrong) / t.length) * 100);
}

/** One line per AI action, newest first. */
export function feed(n = 8) {
  const items = [
    ...aiTickets().map(t => ({ at: t.forwardedAt, kind: "ticket", id: t.id, dept: t.ai.dept, title: t.title, sub: `${D.nameOf(t.reporter)} · ${Math.round(t.ai.confidence * 100)}% sure`, st: t.status })),
    ...D.db.leads.filter(l => l.sharedBy === "ai").map(l => ({ at: l.sharedAt, kind: "lead", id: l.id, dept: "marketing", title: `Enquiry: ${l.name}`, sub: `${l.interest || ""} · ${l.ai?.temp || ""} lead`, st: l.returned ? "returned" : l.status === "completed" ? "done" : "open" }))
  ].sort((a, b) => b.at - a.at).slice(0, n);
  if (!items.length) return empty("Smart Up AI hasn't routed anything yet.", "spark");
  return `<ul class="feed">${items.map((x, i) => `<li style="--d:${i * 50}ms"><span class="feed__i feed__i--${x.dept}">${icon(TEAM_IC[x.dept] || "spark")}</span><div class="feed__m"><b>${esc(x.title)}</b><small>→ ${esc(teamShort(x.dept))} · ${esc(x.sub)} · ${ago(x.at)}</small></div>${x.st === "returned" ? pill("Error reported", "urgent") : x.st === "done" ? pill("Done", "ok") : x.st === "progress" ? pill("In progress", "info") : pill("With team", "")}<button class="btn btn--ghost btn--sm" data-${x.kind}="${x.id}">Open</button></li>`).join("")}</ul>`;
}

export function wireFeed(el, after) {
  $$("[data-ticket]", el).forEach(b => b.onclick = () => openTicket(b.dataset.ticket, after));
  $$("[data-lead]", el).forEach(b => b.onclick = () => openLead(b.dataset.lead, after));
  $$("[data-unsure]", el).forEach(b => b.onclick = () => {
    const t = D.db.threads.find(x => x.id === b.dataset.unsure), detail = t.msgs.filter(m => m.from.role !== "admin").map(m => m.text).join("\n\n"), c = classify(t.subject, detail);
    forwardModal({ dept: b.dataset.d || (["it", "finance", "marketing"].includes(c.dept) ? c.dept : "it"), ai: c, threadId: t.id, title: c.title || t.subject, detail, priority: t.priority }, after);
  });
}

/** The short list of things only a human can decide. */
export function decisionList() {
  const R = returned(), U = unsure(), L = keptLeads();
  if (!R.length && !U.length && !L.length) return empty("Nothing needs your decision — the AI and the teams have it covered.", "check");
  return `<ul class="dlist">
    ${R.map(t => `<li><span class="dlist__i dlist__i--bad">${icon("flagx")}</span><div><b>${esc(t.title)}</b><small>${esc(D.REQ_DEPTS[t.returned.from] || "")} reported an error: “${esc(t.returned.reason)}”</small></div><button class="btn btn--primary btn--sm" data-ticket="${t.id}">Decide</button></li>`).join("")}
    ${U.map(t => { const c = classify(t.subject, t.msgs.map(m => m.text).join(" ")); return `<li><span class="dlist__i">${icon("chat")}</span><div><b>${esc(t.subject)}</b><small>${esc(D.nameOf(t.a))} · ${["it", "finance", "marketing"].includes(c.dept) ? `AI thinks ${esc(teamShort(c.dept))} but is only ${Math.round(c.confidence * 100)}% sure` : `needs your decision (${c.dept === "academic" ? "leave, timetable or academics" : "admin matter"})`}</small></div><a class="btn btn--ghost btn--sm" href="#/messages?t=${t.id}">Reply</a>${["it", "finance", "marketing"].includes(c.dept) ? `<button class="btn btn--primary btn--sm" data-unsure="${t.id}" data-d="${c.dept}">Send to ${esc(teamShort(c.dept))}</button>` : ""}</li>`; }).join("")}
    ${L.map(l => `<li><span class="dlist__i">${icon("phone")}</span><div><b>${esc(l.name)} ${tempChip(l)}</b><small>${l.returned ? `Marketing reported an error: “${esc(l.returned.reason)}”` : esc(l.ai?.why?.[0] || "Kept for you to decide")}</small></div><button class="btn btn--primary btn--sm" data-lead="${l.id}">Decide</button></li>`).join("")}
  </ul>`;
}

export function autopilotView(el, params, ctx) {
  const render = () => {
    const on = D.db.settings.autopilot !== false;
    const T = aiTickets(), wk = T.filter(t => Date.now() - t.forwardedAt < week);
    const byTeam = ["it", "finance", "marketing"].map(d => ({ d, n: T.filter(t => t.dept === d).length }));
    const maxN = Math.max(1, ...byTeam.map(x => x.n));
    el.innerHTML = `${head("AI autopilot", "Smart Up AI reads every staff request and website enquiry and sends it to the right team by itself. Teams press “Report an error” if it gets one wrong — those come here for you.")}
    <section class="apilot ${on ? "is-on" : ""}">
      <div class="apilot__orb" aria-hidden="true"><i></i><i></i><i></i>${icon("spark")}</div>
      <div class="apilot__t"><b>Autopilot is ${on ? "on" : "off"}</b><small>${on ? `Requests it is at least ${Math.round(D.AUTO_MIN * 100)}% sure about go straight to IT, Finance or Marketing. New enquiries go to Marketing with a score.` : "Every staff request and enquiry waits for you, with the AI's suggestion."}</small></div>
      <button class="switch ${on ? "on" : ""}" data-toggle role="switch" aria-checked="${on}" aria-label="AI autopilot"><span></span></button>
    </section>
    <div class="ptiles">
      <div class="ptile"><small>Routed this week</small><b>${wk.length + D.db.leads.filter(l => l.sharedBy === "ai" && Date.now() - l.sharedAt < week).length}</b><span>requests and enquiries</span></div>
      <div class="ptile t-${accuracy() >= 90 ? "ok" : "warn"}"><small>Accuracy</small><b>${accuracy()}%</b><span>not reported as wrong</span></div>
      <div class="ptile ${decisions() ? "t-warn" : "t-ok"}"><small>Needs you</small><b>${decisions()}</b><span>${decisions() ? "decisions waiting" : "all clear"}</span></div>
      <div class="ptile"><small>Hot leads to Marketing</small><b>${D.db.leads.filter(l => l.sharedBy === "ai" && l.ai?.temp === "hot").length}</b><span>called first</span></div>
    </div>
    <div class="grid g-main">
      <div class="grid" style="align-content:start">
        ${card(`${icon("flag")} Needs your decision`, decisionList(), { sub: "Only these need a human" })}
        ${card(`${icon("spark")} What the AI did`, feed(14))}
      </div>
      <div class="grid" style="align-content:start">
        ${card(`${icon("chart")} Sent to each team`, `<div class="tbars">${byTeam.map((x, i) => `<div class="tbars__r" style="--d:${i * 80}ms"><span>${icon(TEAM_IC[x.d])} ${esc(D.REQ_DEPTS[x.d])}</span><div class="tbars__b"><i class="tb--${x.d}" style="--w:${(x.n / maxN) * 100}%"></i></div><b>${x.n}</b></div>`).join("")}</div>`)}
        ${card(`${icon("help")} How it decides`, `<ol class="how"><li><b>Reads</b> the subject and message (English and Manglish).</li><li><b>Scores</b> it for IT, Finance, Marketing or an admin decision, and checks urgency.</li><li><b>Acts</b> only when it is sure; otherwise it waits for you with a suggestion.</li><li><b>Tracks</b> the request until the team completes it — and tells the staff member.</li><li><b>Learns</b> from every “Report an error”.</li></ol><p class="muted small">Approvals stay human: new admissions, payslips and the academic year end. Fee payments are approved by Finance.</p>`)}
      </div>
    </div>`;
    $("[data-toggle]", el).onclick = async () => {
      if (on && !(await confirm1("Turn autopilot off?", "Staff requests and enquiries will wait for you again (the AI still suggests a team).", "Turn off"))) return;
      D.setAutopilot(!on); toast(on ? "Autopilot off." : "Autopilot on."); render();
    };
    wireFeed(el, render);
  };
  render();
}
