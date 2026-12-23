/* One calendar for everyone: classes, exams, holidays, events and fee dates, filtered to what
   the signed-in person may see. The admin adds events and holidays by choosing a day. */
import * as D from "../db.js";
import { $, $$, esc, fmtDate, fmtMonth, fmtTime, today, addDays, monthStart, monthEnd, addMonths, dow, money } from "../util.js";
import { icon, formModal, field, sel, toast, confirm1, empty } from "../ui.js";
import { head, sessRow } from "./shared.js";

const LAYERS = [["class", "Classes"], ["exam", "Exams"], ["event", "Events"], ["holiday", "Holidays"], ["fee", "Fee dates"]];
export function eventModal(e = {}, after) {
  formModal({
    title: e.id ? "Change event" : "Add to the calendar", submitLabel: e.id ? "Save changes" : "Add to calendar",
    fields: `${e.id ? "" : field("What is it?", sel("type", [["event", "Event or meeting"], ["holiday", "Holiday (no classes that day)"]], e.type || "event"))}
      ${field("Name", `<input name="title" required maxlength="80" value="${esc(e.title || "")}" placeholder="Parent and teacher meeting">`)}
      <div class="row">${field("Date", `<input type="date" name="date" required value="${e.date || today()}">`)}<div data-ev>${field("Time (optional)", `<input type="time" name="time" value="${e.time || ""}">`)}</div></div>
      <div data-ev class="form">${field("Who is it for?", sel("for", Object.entries(D.EVENT_FOR), e.for || "all"))}${field("Details (optional)", `<textarea name="note" maxlength="300">${esc(e.note || "")}</textarea>`)}</div>
      <label class="chk"><input type="checkbox" name="tell" checked><span>Notify the people it is for</span></label>`,
    onMount(m) { const t = $("[name=type]", m); if (t) { const s = () => $$("[data-ev]", m).forEach(x => x.hidden = t.value === "holiday"); t.onchange = s; s(); } },
    submit(d) { if (d.type === "holiday") D.setHoliday(d.date, d.title, !!d.tell); else D.saveEvent({ ...d, id: e.id, tell: !!d.tell }); toast(e.id ? "Event changed." : "Added to the calendar."); after?.(); }
  });
}
function gather(from, to) {
  const role = D.me.role, teacher = role === "staff" && D.deptOf() === "teaching", out = {};
  const put = (d, k, x) => ((out[d] ||= { class: [], exam: [], event: [], holiday: [], fee: [] })[k].push(x));
  if (role !== "staff" || teacher) {
    D.sessions(teacher ? { staffId: D.me.ref } : { batchIds: D.myBatchIds() }, from, to).filter(s => !s.holiday).forEach(s => put(s.date, "class", s));
    D.examsFor(D.myBatchIds()).filter(e => e.date >= from && e.date <= to).forEach(e => put(e.date, "exam", e));
  }
  D.eventsForMe(from, to).forEach(e => put(e.date, "event", e));
  Object.entries(D.db.settings.holidays).filter(([d]) => d >= from && d <= to).forEach(([d, n]) => put(d, "holiday", n));
  const inv = role === "parent" ? D.invoicesFor(D.myStudents().map(s => s.id)) : role === "admin" || D.deptOf() === "finance" ? D.db.invoices : [];
  inv.filter(i => i.status === "unpaid" && i.due >= from && i.due <= to).forEach(i => put(i.due, "fee", i));
  return out;
}
export function calendarView(el, params, ctx) {
  let month = monthStart(params.d || today()), day = params.d || today();
  const isAdmin = D.me.role === "admin", many = isAdmin || (D.me.role === "staff" && D.deptOf() === "teaching") || D.myBatchIds().length > 1;
  const KEY = "su-cal-off"; let off = []; try { off = JSON.parse(sessionStorage.getItem(KEY) || "[]"); } catch { /* ignore */ } if (!Array.isArray(off)) off = [];
  const render = dir => {
    const first = addDays(month, -((dow(month) + 6) % 7)), last = monthEnd(month), end = addDays(last, (7 - dow(last)) % 7);
    const data = gather(first, end), has = LAYERS.filter(([k]) => Object.values(data).some(x => x[k].length));
    const vis = k => !off.includes(k);
    let cells = "", i = 0;
    for (let d = first; d <= end; d = addDays(d, 1)) {
      const x = data[d], items = [];
      if (x) {
        if (vis("holiday")) x.holiday.forEach(n => items.push(["holiday", n]));
        if (vis("event")) x.event.forEach(e => items.push(["event", e.title]));
        if (vis("exam")) { const e = x.exam; if (e.length) items.push(["exam", many && e.length > 1 ? `${e.length} exams` : `${e[0].subject} exam`]); }
        if (vis("class") && x.class.length) many ? items.push(["class", `${x.class.filter(s => !s.cancelled).length} classes`]) : x.class.forEach(s => items.push(["class", `${fmtTime(s.start).replace(":00", "")} ${s.subject}`]));
        if (vis("fee") && x.fee.length) items.push(["fee", D.me.role === "parent" ? "Fee due" : `${x.fee.length} fees due`]);
      }
      cells += `<button type="button" class="cm__d ${d.slice(0, 7) !== month.slice(0, 7) ? "is-out" : ""} ${d === today() ? "is-today" : ""} ${d === day ? "is-on" : ""} ${x?.holiday.length ? "is-hol" : ""}" data-d="${d}" style="--d:${(i++ % 7) * 18 + Math.floor(i / 7) * 14}ms" aria-label="${fmtDate(d, { day: true, long: true })}${items.length ? ": " + esc(items.map(t => t[1]).join(", ")) : ""}"><b>${+d.slice(8)}</b>${items.slice(0, 3).map(([k, t]) => `<span class="cm__e cm__e--${k}">${esc(t)}</span>`).join("")}${items.length > 3 ? `<small>${items.length - 3} more</small>` : ""}<i>${items.slice(0, 4).map(([k]) => `<u class="cm__e--${k}"></u>`).join("")}</i></button>`;
    }
    el.innerHTML = `${head("Calendar", "Classes, exams, events and holidays in one place", isAdmin ? `<button class="btn btn--primary" data-add>${icon("plus")} Add event or holiday</button>` : "")}
    <div class="cm"><section class="card cm__m"><header class="cm__h"><div class="btns"><button class="icon-btn" data-m="-1" aria-label="Previous month">${icon("back")}</button><h3 aria-live="polite">${fmtMonth(month)}</h3><button class="icon-btn" data-m="1" aria-label="Next month">${icon("chevron")}</button><button class="btn btn--ghost btn--sm" data-now>Today</button></div>
      <div class="chips">${has.map(([k, l]) => `<button type="button" class="chip cm__f cm__e--${k} ${vis(k) ? "is-on" : ""}" data-l="${k}" aria-pressed="${vis(k)}">${l}</button>`).join("")}</div></header>
      <div class="cm__w">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(x => `<span>${x}</span>`).join("")}</div><div class="cm__g ${dir ? (dir > 0 ? "from-r" : "from-l") : ""}">${cells}</div></section>
      <section class="card cm__a"><header class="card__h"><h3>${day === today() ? "Today" : fmtDate(day, { day: true, long: true, noYear: true })}</h3>${isAdmin ? `<button class="btn btn--soft btn--sm" data-addday>${icon("plus")} Add</button>` : ""}</header><div class="card__b">${agenda(data[day], isAdmin, many)}</div></section></div>`;
    $$("[data-d]", el).forEach(b => b.onclick = () => { day = b.dataset.d; const m = monthStart(day), was = month; month = m; render(m === was ? 0 : m > was ? 1 : -1); $(`[data-d="${day}"]`, el)?.focus({ preventScroll: true }); });
    $$("[data-m]", el).forEach(b => b.onclick = () => { const n = +b.dataset.m; month = addMonths(month, n); day = month === monthStart(today()) ? today() : month; render(n); $(`[data-m="${n}"]`, el).focus(); });
    $("[data-now]", el).onclick = () => { const d = monthStart(today()); const n = d === month ? 0 : d > month ? 1 : -1; month = d; day = today(); render(n); };
    $$("[data-l]", el).forEach(b => b.onclick = () => { const k = b.dataset.l; off = off.includes(k) ? off.filter(x => x !== k) : [...off, k]; sessionStorage.setItem(KEY, JSON.stringify(off)); render(0); });
    $("[data-add]", el) && ($("[data-add]", el).onclick = () => eventModal({ date: day }, () => render(0)));
    $("[data-addday]", el) && ($("[data-addday]", el).onclick = () => eventModal({ date: day }, () => render(0)));
    $$("[data-ee]", el).forEach(b => b.onclick = () => eventModal(D.db.events.find(e => e.id === b.dataset.ee), () => render(0)));
    $$("[data-ed]", el).forEach(b => b.onclick = async () => { if (await confirm1("Remove this event?", "It disappears from everyone's calendar.", "Remove event", true)) { D.deleteEvent(b.dataset.ed); toast("Event removed."); render(0); } });
    $$("[data-hd]", el).forEach(b => b.onclick = async () => { if (await confirm1("Remove this holiday?", "Classes will run on this day and everyone is told.", "Remove holiday", true)) { D.removeHoliday(b.dataset.hd); toast("Holiday removed."); render(0); } });
    $(".cm__g", el).onkeydown = e => { const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; const c = e.target.closest("[data-d]"); if (n && c) { e.preventDefault(); $(`[data-d="${addDays(c.dataset.d, n)}"]`, el)?.focus(); } };
  };
  const agenda = (x, admin, showBatch) => {
    if (!x) return empty("Nothing on this day.", "calendar");
    const li = (ic, t, s, end = "") => `<li><span class="stat__i">${icon(ic)}</span><div class="list__main"><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ""}</div>${end}</li>`;
    const top = [
      ...x.holiday.map(n => li("sun", n, "Holiday, no classes", admin ? `<button class="icon-btn" data-hd="${day}" aria-label="Remove holiday">${icon("trash")}</button>` : "")),
      ...x.event.map(e => li("flag", e.title, [e.time && fmtTime(e.time), e.note, admin && D.EVENT_FOR[e.for]].filter(Boolean).join(". "), admin ? `<button class="icon-btn" data-ee="${e.id}" aria-label="Change event">${icon("edit")}</button><button class="icon-btn" data-ed="${e.id}" aria-label="Remove event">${icon("trash")}</button>` : "")),
      ...x.exam.map(e => li("clipboard", `${e.subject}, ${e.title}`, `${showBatch ? D.batch(e.batchId).short + ", " : ""}${fmtTime(e.start)}, ${e.max} marks`)),
      ...x.fee.slice(0, 8).map(i => li("wallet", `${money(i.total)} due`, `${D.student(i.studentId)?.name}, ${i.title}`)),
      ...(x.fee.length > 8 ? [`<li class="muted small">and ${x.fee.length - 8} more invoices</li>`] : [])
    ];
    return `${top.length ? `<ul class="list" style="margin-bottom:14px">${top.join("")}</ul>` : ""}${x.class.map(s => sessRow(s, { showBatch, showTeacher: D.me.role !== "staff", join: true })).join("")}` || empty("Nothing on this day.", "calendar");
  };
  render(0);
  ctx.own(() => render(0)); // live updates keep the month and day you are looking at
}
