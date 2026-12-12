/* Approvals — the only steps that still need a human:
   admins approve new admissions (and payslips / year end elsewhere); Finance approves fee payments and staff invoices. */
import * as D from "../db.js";
import { $$, esc, fmtDate, ago, money, fmtStamp } from "../util.js";
import { icon, card, empty, tabs, table, wireTables, formModal, field, toast, confirm2, pill } from "../ui.js";
import { head } from "./shared.js";
import { countChapters } from "../materials.js";

/* ---------------- approvals with double confirmation ---------------- */
export function approvalSummary(a) {
  if (a.type === "payment" || a.type === "invoice") {
    const i = D.db.invoices.find(x => x.id === a.ref), s = D.student(i.studentId);
    return `<dl class="kv"><dt>Invoice</dt><dd class="mono">${esc(i.no)}</dd><dt>Student</dt><dd>${esc(s.name)} · ${esc(D.batch(s.batchId).short)}</dd><dt>Parent</dt><dd>${esc(D.parent(s.parentId)?.name)}</dd><dt>For</dt><dd>${esc(i.title)}</dd><dt>Amount</dt><dd><b>${money(i.total)}</b></dd>${a.type === "payment" ? `<dt>Mode</dt><dd>${esc(i.payment.mode)}</dd><dt>Reference</dt><dd class="mono">${esc(i.payment.ref)}</dd><dt>Received on</dt><dd>${fmtDate(i.payment.date)}</dd>` : `<dt>Due</dt><dd>${fmtDate(i.due)}</dd>`}<dt>Recorded by</dt><dd>${esc(D.nameOf(a.by))} · ${fmtStamp(a.at)}</dd></dl>`;
  }
  const s = D.student(a.ref), p = D.parent(s?.parentId), B = D.batch(s?.batchId);
  return `<dl class="kv"><dt>Student</dt><dd>${esc(s.name)}</dd><dt>Class</dt><dd>${esc(B.name)}</dd><dt>Joining</dt><dd>${fmtDate(s.joined)}</dd><dt>School</dt><dd>${esc(s.school || "—")}</dd><dt>Parent</dt><dd>${esc(p?.name)} · ${esc(p?.phone)}</dd><dt>Materials</dt><dd>${countChapters(B)} chapters auto-assigned</dd><dt>Created by</dt><dd>${esc(D.nameOf(a.by))} · ${fmtStamp(a.at)}</dd></dl>`;
}
export async function approve(a, after) {
  const label = { payment: "Approve payment", invoice: "Issue invoice", account: "Activate accounts" }[a.type];
  const ok = await confirm2({
    title: label, kicker: "Final approval · step 2 of 2 is required",
    summary: approvalSummary(a),
    step2: `<b>${a.type === "payment" ? "This marks the invoice as PAID and issues a receipt to the parent." : a.type === "invoice" ? "The invoice will be sent to the parent." : "The student and parent dashboards go live immediately."}</b>`,
    check: a.type === "payment" ? "I have matched this amount and reference with the bank statement / cash register." : a.type === "invoice" ? "The amount and items are correct." : "I have verified the student's and parent's details.",
    okLabel: label
  });
  if (!ok) return;
  try { D.decide(a.id, true); toast("Approved."); after?.(); } catch (e) { toast(e.message, "err"); }
}
export function reject(a, after) {
  formModal({
    title: "Reject request", kicker: a.type, submitLabel: "Reject", note: "The staff member is told why, so they can correct and resubmit.",
    fields: `${approvalSummary(a)}${field("Reason", `<input name="note" required maxlength="160" placeholder="e.g. Reference not found in bank statement">`)}`,
    submit(d) { if (!d.note.trim()) throw new Error("Give a reason."); D.decide(a.id, false, d.note.trim()); toast("Rejected — staff notified."); after?.(); }
  });
}
export function apRow(a) {
  const i = a.type !== "account" ? D.db.invoices.find(x => x.id === a.ref) : null;
  const s = i ? D.student(i.studentId) : D.student(a.ref);
  const age = Date.now() - a.at;
  return `<li><span class="stat__i" style="${a.type === "payment" ? "background:var(--ok-50);color:var(--ok)" : a.type === "account" ? "background:var(--info-50);color:var(--info)" : ""}">${icon(a.type === "payment" ? "receipt" : a.type === "account" ? "user" : "file")}</span>
    <div class="list__main"><b>${{ payment: "Payment", invoice: "New invoice", account: "New admission" }[a.type]} · ${esc(s?.name || "")}${i ? ` · ${money(i.total)}` : ""}</b><small>${i ? esc(i.no) + " · " : esc(D.batch(s?.batchId)?.short || "") + " · "}by ${esc(D.nameOf(a.by))} · ${ago(a.at)}${age > 864e5 ? ` ${pill("Over 24 h", "warn")}` : ""}</small></div>
    <div class="list__end"><button class="btn btn--ghost btn--sm" data-rej="${a.id}">Reject</button><button class="btn btn--primary btn--sm" data-apr="${a.id}">${icon("check")} Review & approve</button></div></li>`;
}
export function wireAp(el, after) {
  $$("[data-apr]", el).forEach(b => b.onclick = () => approve(D.db.approvals.find(a => a.id === b.dataset.apr), after));
  $$("[data-rej]", el).forEach(b => b.onclick = () => reject(D.db.approvals.find(a => a.id === b.dataset.rej), after));
}


const TYPE = { payment: "Payment", invoice: "Invoice", account: "Admission" };
export function approvalsView(el, params, ctx) {
  let tab = params.tab || "pending";
  const fin = D.me.role !== "admin";
  const render = () => {
    const mine = D.approvalsForMe();
    const P = mine.filter(a => a.status === "pending"), H = mine.filter(a => a.status !== "pending").sort((a, b) => (b.decidedAt || 0) - (a.decidedAt || 0));
    const groups = fin ? ["payment", "invoice"] : ["account"];
    el.innerHTML = `${head(fin ? "Fee approvals" : "New admissions", fin ? "Fee payments recorded by teachers and invoices they create come here for Finance to check. Money approvals ask you to confirm twice." : "A new student's and parent's dashboards go live only after you approve. Fee payments are now approved by Finance; payslips have their own page.")}
    <div class="apsum">${groups.map(ty => { const n = P.filter(a => a.type === ty).length; return `<div class="apsum__i ${n ? "is-on" : ""}"><span>${icon(ty === "payment" ? "receipt" : ty === "account" ? "user" : "file")}</span><b>${n}</b><small>${{ payment: "payments to check", invoice: "invoices to issue", account: "admissions to approve" }[ty]}</small></div>`; }).join("")}<div class="apsum__i"><span>${icon("check")}</span><b>${H.filter(a => a.decidedAt && Date.now() - a.decidedAt < 7 * 864e5).length}</b><small>decided this week</small></div></div>
    ${tabs([["pending", "Waiting", P.length], ["history", "Decided", H.length]], tab)}
    ${tab === "pending" ? groups.map(ty => { const l = P.filter(a => a.type === ty); return l.length ? card({ payment: "Payments recorded by staff", invoice: "Invoices created by staff", account: "New admissions (student + parent dashboards)" }[ty], `<ul class="list">${l.map(apRow).join("")}</ul>`) : ""; }).join("") || card("", empty("Nothing waiting for approval. All clear!", "check"))
      : card("", table([{ l: "Type", r: a => esc(TYPE[a.type]) }, { l: "Details", r: a => { const i = D.db.invoices.find(x => x.id === a.ref); return i ? `${esc(i.no)} · ${esc(D.student(i.studentId)?.name)} · ${money(i.total)}` : esc(D.student(a.ref)?.name || a.ref); } }, { l: "Requested by", r: a => esc(D.nameOf(a.by)) }, { l: "Decision", r: a => `${a.status === "approved" ? "✓ Approved" : "✕ Rejected"}${a.note ? " — " + esc(a.note) : ""}` }, { l: "By", r: a => esc(D.nameOf({ role: fin ? "staff" : "admin", ref: a.decidedBy }) || "") }, { l: "When", r: a => a.decidedAt ? fmtDate(new Date(a.decidedAt).toISOString().slice(0, 10)) : "" }], H, { searchable: true, csv: "approvals" }))}`;
    $$("[data-tab]", el).forEach(x => x.onclick = () => { tab = x.dataset.tab; render(); });
    wireAp(el, render); wireTables(el);
  };
  render();
}
