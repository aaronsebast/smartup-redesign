/* Finance department: profit & loss, running costs, payroll and fee collection.
   Finance never sees attendance or marks — only money. */
import * as D from "../db.js";
import { $, $$, esc, fmtDate, fmtMonth, today, ago, money, monthKey, addMonths } from "../util.js";
import { icon, card, empty, stat, pill, table, wireTables, formModal, field, sel, toast, confirm1, hbars } from "../ui.js";
import { plView, payrollPrepare, ticketsView } from "./ops.js";
import { views as staffViews } from "./staff.js";
import { head } from "./shared.js";
import { approvalsView } from "./approve.js";
import { heroize } from "../ui.js";

import { calendarView } from "./calendar.js";
import { broadcastView } from "./broadcast.js";

export const home = "home";
const drafts = () => D.db.payslips.filter(p => ["draft", "rejected"].includes(p.status));
export const nav = [
  { items: [
    { id: "home", label: "Profit & loss", icon: "chart" },
    { id: "approvals", label: "Fee approvals", icon: "shield", badge: () => D.approvalsForMe().filter(a => a.status === "pending").length, urgent: () => D.approvalsForMe().some(a => a.status === "pending") },
    { id: "payroll", label: "Payroll", icon: "briefcase", badge: () => drafts().length, urgent: () => drafts().some(p => p.status === "rejected") },
    { id: "expenses", label: "Income & expenses", icon: "wallet" },
    { id: "fees", label: "Fee collection", icon: "receipt" },
    { id: "requests", label: "Team requests", icon: "inbox", badge: () => D.ticketsForMe().filter(t => t.status !== "done").length, urgent: () => D.ticketsForMe().some(t => t.status !== "done" && (t.priority === "urgent" || D.ticketOverdue(t))) },
  ] },
  { group: "Office", items: [
    { id: "calendar", label: "Calendar", icon: "calendar" },
    { id: "send", label: "Remind parents", icon: "send" },
    { id: "messages", label: "Messages", icon: "chat", badge: () => D.myNotifications().filter(n => !n.read && n.link === "messages").length },
    { id: "salary", label: "My salary", icon: "user" }
  ] }
];
export function urgent() {
  const out = D.myNotifications().filter(n => !n.read && n.level === "urgent" && !D.isUrgentNote(n)).slice(0, 2).map(n => ({ title: n.text, go: n.link }));
  const back = D.db.payslips.filter(p => p.status === "rejected");
  if (back.length) out.push({ title: `${back.length} payslip${back.length > 1 ? "s were" : " was"} sent back by the admin`, text: back.map(p => `${D.staff(p.staffId)?.name}: ${p.rejectNote}`).join(" · "), go: "payroll" });
  return out;
}
export const views = {
  home(el) {
    const m = monthKey(today());
    const slips = D.payslipsFor(m);
    const cta = !slips.length ? `<a class="btn btn--primary" href="#/payroll">${icon("briefcase")} Prepare ${fmtMonth(today()).split(" ")[0]} payroll</a>` : `<a class="btn btn--ghost" href="#/payroll">${icon("briefcase")} Payroll</a>`;
    plView(el, { title: "Profit & loss", actions: `<button class="btn btn--ghost" data-exp>${icon("plus")} Expense</button>${cta}` });
    $("[data-exp]", el).onclick = () => expenseModal(() => views.home(el));
  },
  calendar(el, params, ctx) { calendarView(el, params, ctx); },
  send(el, params, ctx) { return broadcastView(el, params, ctx); },
  payroll(el, params, ctx) { payrollPrepare(el, params, ctx); },
  approvals(el, params, ctx) { approvalsView(el, params, ctx); },
  expenses(el, params, ctx) {
    const month = params.m || "";
    const months = [...new Set(D.db.expenses.map(e => monthKey(e.date)))].sort().reverse();
    const list = D.db.expenses.filter(e => !month || monthKey(e.date) === month).sort((a, b) => b.date.localeCompare(a.date));
    const outs = list.filter(e => e.kind !== "income"), ins = list.filter(e => e.kind === "income");
    const total = outs.reduce((a, e) => a + e.amount, 0), totalIn = ins.reduce((a, e) => a + e.amount, 0);
    const cats = {}; outs.forEach(e => (cats[e.category] = (cats[e.category] || 0) + e.amount));
    el.innerHTML = `${head("Income & expenses", "Running costs (rent, bills, marketing…) and income that doesn't come through portal invoices. Salaries and approved fee payments are added automatically.", `<label class="fld" style="margin:0">${sel("m", [["", "Whole year"], ...months.map(x => [x, fmtMonth(x + "-01")])], month)}</label><button class="btn btn--ghost" data-add-in>${icon("plus")} Add income</button><button class="btn btn--primary" data-add>${icon("plus")} Add expense</button>`)}
    <div class="stats">${stat("Running costs · " + (month ? fmtMonth(month + "-01") : "this year"), money(total), `${outs.length} entries`, "warn", "wallet")}${stat("Other income", money(totalIn), `${ins.length} entries`, "ok", "rupee")}${stat("Biggest cost", Object.keys(cats).length ? Object.entries(cats).sort((a, b) => b[1] - a[1])[0][0] : "—", Object.keys(cats).length ? money(Object.entries(cats).sort((a, b) => b[1] - a[1])[0][1]) : "", "", "chart")}</div>
    <div class="grid g-main">${card("Entries", table([
      { l: "Date", r: e => `<span class="nowrap">${fmtDate(e.date, { noYear: true })}</span>` }, { l: "Category", r: e => `<b>${esc(e.category)}</b>${e.kind === "income" ? ` <span class="pill pill--ok">Income</span>` : ""}` }, { l: "Note", r: e => esc(e.note || "") }, { l: "Amount", cls: "r", r: e => `<b class="nowrap"${e.kind === "income" ? ` style="color:var(--ok)"` : ""}>${e.kind === "income" ? "+" : ""}${money(e.amount)}</b>` }, { l: "By", r: e => esc(D.staff(e.by)?.name || D.admin(e.by)?.name || "") },
      { l: "", r: e => `<button class="btn btn--ghost btn--sm" data-del="${e.id}" aria-label="Delete">${icon("trash")}</button>` }
    ], list, { searchable: true, csv: "expenses" }))}${card("By category", hbars(Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([c, v]) => ({ label: c, value: (v / (total || 1)) * 100, note: money(v), tone: "warn" }))))}</div>`;
    $("[name=m]", el).onchange = e => ctx.go("expenses", e.target.value ? { m: e.target.value } : undefined);
    $("[data-add]", el).onclick = () => expenseModal(ctx.refresh);
    $("[data-add-in]", el).onclick = () => expenseModal(ctx.refresh, "income");
    $$("[data-del]", el).forEach(b => b.onclick = async () => { if (await confirm1("Delete this entry?", "It will be removed from the profit & loss statement.", "Delete", true)) { D.deleteExpense(b.dataset.del); toast("Deleted."); ctx.refresh(); } });
    wireTables(el);
  },
  fees(el) {
    const t = today();
    const inv = D.db.invoices;
    const byClass = D.db.batches.map(b => {
      const l = inv.filter(i => D.student(i.studentId)?.batchId === b.id);
      return { b, billed: l.reduce((a, i) => a + i.total, 0), paid: l.filter(i => i.status === "paid").reduce((a, i) => a + i.total, 0), due: l.filter(i => i.status !== "paid" && i.status !== "void").reduce((a, i) => a + i.total, 0) };
    });
    const overdue = inv.filter(i => i.status === "unpaid" && i.due < t).sort((a, b) => a.due.localeCompare(b.due));
    const months = []; for (let m = D.db.settings.year.start; m <= t; m = addMonths(m, 1)) months.push(monthKey(m));
    el.innerHTML = `${head("Fee collection", "Approved fee payments by class and month. Payments are recorded by staff against invoices and become final only after Finance approves them (Fee approvals).")}
    <div class="stats">${stat("Collected this year", money(inv.filter(i => i.status === "paid").reduce((a, i) => a + i.total, 0)), "", "ok", "rupee")}${stat("Awaiting approval", money(inv.filter(i => i.status === "pending").reduce((a, i) => a + i.total, 0)), `${inv.filter(i => i.status === "pending").length} payments`, "info", "shield")}${stat("Overdue", money(overdue.reduce((a, i) => a + i.total, 0)), `${overdue.length} invoices`, overdue.length ? "bad" : "ok", "alert")}</div>
    <div class="grid g2">${card("By class", table([{ l: "Class", r: r => `<b>${esc(r.b.short)}</b>` }, { l: "Billed", cls: "r", r: r => money(r.billed) }, { l: "Collected", cls: "r", r: r => money(r.paid) }, { l: "Due", cls: "r", r: r => money(r.due) }, { l: "Rate", cls: "r", r: r => (r.billed ? Math.round((r.paid / r.billed) * 100) : 0) + "%" }], byClass, { dense: true, csv: "fees-by-class" }))}
    ${card("Collected by month", hbars(months.map(m => { const v = inv.filter(i => i.status === "paid" && i.payment && monthKey(i.payment.date) === m).reduce((a, i) => a + i.total, 0); return { label: fmtMonth(m + "-01").slice(0, 3), value: v, max: Math.max(1, ...months.map(mm => inv.filter(i => i.status === "paid" && i.payment && monthKey(i.payment.date) === mm).reduce((a, i) => a + i.total, 0))), note: money(v), tone: "ok" }; })))}</div>
    ${card("Overdue invoices", table([{ l: "Invoice", r: i => `<span class="mono">${esc(i.no)}</span>` }, { l: "Student", r: i => esc(D.student(i.studentId)?.name) }, { l: "Class", r: i => esc(D.batch(D.student(i.studentId)?.batchId)?.short) }, { l: "Amount", cls: "r", r: i => money(i.total) }, { l: "Due", r: i => `${fmtDate(i.due, { noYear: true })} <small class="muted">(${Math.round((new Date(t) - new Date(i.due)) / 864e5)} days)</small>` }], overdue, { csv: "overdue", empty: "No overdue invoices." }))}`;
    wireTables(el);
  },
  requests: (el, params, ctx) => ticketsView(el, params, ctx),
  messages: (el, params, ctx) => staffViews.messages(el, params, ctx),
  salary: (el, params, ctx) => staffViews.salary(el, params, ctx),
  profile: (el, params, ctx) => staffViews.profile(el, params, ctx)
};
export function expenseModal(after, kind = "expense") {
  const inc = kind === "income";
  formModal({
    title: inc ? "Add income" : "Add an expense", submitLabel: "Save",
    fields: `<input type="hidden" name="kind" value="${kind}"><div class="row">${field("Category", sel("category", inc ? D.INCOME_CATS : D.EXPENSE_CATS))}${field("Amount (₹)", `<input type="number" name="amount" min="1" required>`)}${field("Date", `<input type="date" name="date" value="${today()}" max="${today()}" required>`)}</div>${field("Note", `<input name="note" maxlength="200" placeholder="${inc ? "e.g. Cash register — week 2" : "e.g. KSEB bill for November"}">`)}`,
    submit(d) { D.addExpense(d); toast(inc ? "Income saved." : "Expense saved."); after?.(); }
  });
}

{ const h = views.home; views.home = (el, params, ctx) => {
  h(el, params, ctx);
  const ap = D.approvalsForMe().filter(a => a.status === "pending").length, rq = D.ticketsForMe().filter(t => !["done", "returned"].includes(t.status)).length, dr = drafts().length;
  heroize(el, `${ap ? `<b>${ap} fee approval${ap === 1 ? "" : "s"}</b> waiting for you` : "No fee approvals waiting"}${rq ? ` · <b>${rq}</b> finance request${rq === 1 ? "" : "s"} (sent by Smart Up AI or the admin)` : ""}${dr ? ` · ${dr} payslip draft${dr === 1 ? "" : "s"}` : ""}. Ask me to explain any payslip line.`);
}; }
