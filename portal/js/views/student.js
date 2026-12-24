/* Student portal — own classes, notes, exams and help. No fee or payment information. */
import { papersView } from "./papers.js";
import * as D from "../db.js";
import { $, $$, esc, fmtDate, fmtTime, today, addDays, monthStart, ago, pct, grade, fmtStamp } from "../util.js";
import { icon, card, empty, pill, status, stat, tabs, ring, formModal, field, sel, toast, avatarImg } from "../ui.js";
import { progressView, reviewsView, addStrip } from "./progress.js";
import { heroize } from "../ui.js";
import { head, sessRow, scheduleView, attendanceView, resultsView, materialsView, noticeList, profileView, teachersOf, myRank } from "./shared.js";

import { dayBoard, boardDay, wireBoard } from "../board.js";
import { calendarView } from "./calendar.js";

export const home = "home";
const me = () => D.student(D.me.ref);

export const nav = [
  { items: [
    { id: "home", label: "My day", icon: "home" },
    { id: "calendar", label: "Calendar", icon: "calendar" },
    { id: "schedule", label: "Class schedule", icon: "clock", badge: () => D.sessions({ batchIds: [me().batchId] }, today(), addDays(today(), 7)).filter(s => s.changed && D.sessionStatus(s) !== "done").length },
    { id: "materials", label: "Notes & materials", icon: "book" },
    { id: "papers", label: "Question bank", icon: "file" },
    { id: "progress", label: "My progress (AI)", icon: "trend" },
    { id: "reviews", label: "Teacher reviews", icon: "chat", badge: () => D.reviewsFor(D.me.ref).filter(r => !r.seen).length },
    { id: "results", label: "Exams & results", icon: "chart", badge: () => D.examsFor([me().batchId]).filter(e => e.status === "upcoming" && e.date >= today() && e.date <= addDays(today(), 7)).length }
  ] },
  { group: "Me", items: [
    { id: "attendance", label: "My attendance", icon: "checks" },
    { id: "feedback", label: "Class feedback", icon: "star", badge: () => D.feedbackPending().length },
    { id: "help", label: "Ask a teacher", icon: "help", badge: () => D.db.assist.filter(a => a.studentId === D.me.ref && a.status === "answered").length },
    { id: "notices", label: "Notices", icon: "bell" }
  ] }
];

export function urgent() {
  const out = D.noticesForMe().filter(n => n.level === "urgent" && n.by.role !== "admin").map(n => ({ title: n.title, text: n.body, go: "notices" }));
  D.myNotifications().filter(n => !n.read && n.level === "urgent" && !D.isUrgentNote(n)).slice(0, 2).forEach(n => out.push({ title: n.text, go: n.link }));
  return out;
}

export const views = {
  papers(el, params, ctx) { papersView(el, params, ctx); },
  home(el, params, ctx) {
    const s = me(), b = D.batch(s.batchId);
    const todays = D.sessions({ batchIds: [s.batchId] }, today(), today());
    const tomorrow = D.sessions({ batchIds: [s.batchId] }, addDays(today(), 1), addDays(today(), 1));
    const exams = D.examsFor([s.batchId]).filter(e => e.status === "upcoming" && e.date >= today()).slice(0, 5);
    const pend = D.feedbackPending();
    const mAtt = D.attStats(D.attendanceOf(s.id, monthStart(today()), today()));
    const latest = D.examsFor([s.batchId]).filter(e => e.status === "published" && e.marks[s.id] !== undefined).sort((a, c) => (c.publishedAt || 0) - (a.publishedAt || 0)).slice(0, 3);
    const mats = D.db.materials.filter(m => m.batchId === s.batchId).slice(0, 4);
    const live = todays.find(x => D.sessionStatus(x) === "live");
    const nextUp = todays.find(x => D.sessionStatus(x) === "upcoming" && !x.cancelled);
    el.innerHTML = `
    <div class="hero"><div><h2>Hi ${esc(s.name.split(" ")[0])}, ${live ? "your class is live now." : nextUp ? `next up: ${esc(nextUp.subject)} at ${fmtTime(nextUp.start)}.` : todays.length ? "you're done for today." : "no classes today."}</h2><p>${esc(b.name)}. ${exams[0] ? `${esc(exams[0].subject)} exam on ${fmtDate(exams[0].date, { day: true, noYear: true })}` : "No exams scheduled"}</p></div>
      <div class="btns">${live?.mode === "online" && live.link ? `<a class="btn btn--primary" href="${esc(live.link)}" target="_blank" rel="noopener noreferrer">${icon("video")} Join ${esc(live.subject)}</a>` : ""}<button class="btn btn--ghost" data-ask>${icon("sparkles")} Ask Smart Up AI</button></div></div>
    ${dayBoard(boardDay({ batchIds: [s.batchId] }), { by: "me", who: "teacher", action: `<a class="link small" href="#/schedule">Next 30 days</a>` })}
    ${pend.length ? `<div class="card card--hl"><div class="card__b" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><span class="stat__i">${icon("star")}</span><div style="flex:1"><b>How was ${esc(pend[0].subject)}${pend.length > 1 ? ` and ${pend.length - 1} more class${pend.length > 2 ? "es" : ""}` : ""}?</b><div class="muted small">It is anonymous. Teachers see only combined ratings.</div></div><a class="btn btn--primary btn--sm" href="#/feedback">Give feedback</a></div></div>` : ""}
    <div class="grid g-main">
      <div class="grid" style="align-content:start">
        ${tomorrow.length ? card("Tomorrow", tomorrow.map(x => sessRow(x, { join: true })).join("")) : ""}
        ${card(`${icon("layers")} New from your teachers`, mats.length ? `<ul class="list">${mats.map(m => `<li><span class="stat__i">${icon("file")}</span><div class="list__main"><b>${esc(m.title)}</b><small>${esc(m.subject)}${m.chapter ? " · " + esc(m.chapter) : ""} · ${ago(m.at)}</small></div></li>`).join("")}</ul>` : empty("Nothing new yet."), { action: `<a class="link small" href="#/materials">All materials</a>` })}
      </div>
      <div class="grid" style="align-content:start">
        ${card(`${icon("clipboard")} Upcoming exams`, exams.length ? `<ul class="list">${exams.map(e => `<li><div class="when"><b>${+e.date.slice(8)}</b><small>${fmtDate(e.date, { noYear: true }).split(" ")[1]}</small></div><div class="list__main"><b>${esc(e.subject)}</b><small>${esc(e.title)} · ${fmtTime(e.start)} · ${e.max} marks</small></div></li>`).join("")}</ul>` : empty("No exams scheduled."))}
        ${card("This month", `<div style="display:flex;gap:18px;align-items:center">${ring(mAtt.counted ? mAtt.rate : 0, "attendance", mAtt.rate >= 90 ? "ok" : "warn")}<div class="small muted">${mAtt.P} present · ${mAtt.L} late · ${mAtt.A} absent</div></div>`)}
        ${card("Latest marks", latest.length ? `<ul class="list">${latest.map(e => { const k = myRank(e, s.id); return `<li><div class="list__main"><b>${esc(e.subject)}</b><small>${esc(e.title)} · ${e.marks[s.id]}/${e.max}</small></div>${pill(grade(k.pct), k.pct >= 75 ? "ok" : "")}<span class="rank ${k.rank <= 3 ? "rank--" + k.rank : ""}">${k.rank}</span></li>`; }).join("")}</ul>` : empty("No marks yet."))}
        ${card(`${icon("bell")} Notices`, noticeList(D.noticesForMe().slice(0, 3)))}
      </div>
    </div>`;
    wireBoard(el, ctx, { batchIds: [s.batchId] });
    $("[data-ask]", el).onclick = () => document.dispatchEvent(new CustomEvent("su-ask", { detail: "" }));
  },
  calendar(el, params, ctx) { calendarView(el, params, ctx); },
  schedule(el, params, ctx) { scheduleView(el, [me().batchId], { join: true, ctx }); },
  materials(el, params, ctx) { materialsView(el, D.batch(me().batchId), { title: "Notes & materials" }); },
  results(el, params, ctx) { resultsView(el, me(), {}); },
  progress(el) { progressView(el, me(), { who: "you" }); },
  reviews(el) { reviewsView(el, me(), { who: "you" }); },
  attendance(el) { attendanceView(el, me(), {}); },
  notices(el) { el.innerHTML = `${head("Notices", "Announcements for your class")}${card("", noticeList(D.noticesForMe()))}`; },

  feedback(el) {
    const render = () => {
      const pend = D.feedbackPending();
      el.innerHTML = `${head("Class feedback", "Rate each class after it ends. Feedback is anonymous — your name is never stored with it.")}
      ${pend.length ? pend.map(x => `<div class="card"><div class="card__h"><div><h3>${esc(x.subject)} · ${x.date === today() ? "Today" : fmtDate(x.date, { day: true, noYear: true })}</h3><p class="card__sub">${fmtTime(x.start)} – ${fmtTime(x.end)} · ${esc(D.staff(x.staffId)?.name)}</p></div></div><div class="card__b">
        <form class="form" data-fb="${esc(x.key)}">${["overall|Overall", "clarity|Clear explanation", "pace|Right pace"].map(r => { const [k, l] = r.split("|"); return `<div class="fld"><span class="fld__l">${l}</span><div class="rate" data-k="${k}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-n="${n}" aria-label="${n} of 5">${n}</button>`).join("")}</div></div>`; }).join("")}
        <label class="fld"><span class="fld__l">Anything else? (optional)</span><textarea name="c" maxlength="500" data-keep placeholder="What helped, what was confusing…"></textarea></label><div class="btns"><button class="btn btn--primary">Submit anonymously</button></div><p class="form__err" hidden></p></form></div></div>`).join("") : card("", empty("You're all caught up — no classes waiting for feedback.", "star"))}`;
      $$("form[data-fb]", el).forEach(f => {
        const r = {};
        $$(".rate", f).forEach(g => $$("button", g).forEach(b => b.onclick = () => { r[g.dataset.k] = +b.dataset.n; $$("button", g).forEach(x => x.classList.toggle("on", +x.dataset.n <= +b.dataset.n)); }));
        f.onsubmit = e => {
          e.preventDefault();
          const err = $(".form__err", f);
          if (!r.overall || !r.clarity || !r.pace) { err.textContent = "Please rate all three."; err.hidden = false; return; }
          try { D.submitFeedback(pend.find(x => x.key === f.dataset.fb), r, f.c.value); toast("Thanks! Feedback sent anonymously."); render(); } catch (ex) { err.textContent = ex.message; err.hidden = false; }
        };
      });
    };
    render();
  },

  help(el) {
    const s = me();
    const teachers = teachersOf([s.batchId]);
    const render = () => {
      const list = D.db.assist.filter(a => a.studentId === s.id);
      el.innerHTML = `${head("Ask a teacher", "Stuck on something? Ask your subject teacher — they'll reply here.", `<button class="btn btn--primary" data-new>${icon("plus")} New question</button>`)}
      ${list.length ? list.map(a => `<div class="card"><div class="card__h"><div><h3>${esc(a.subject)} ${status(a.status)}</h3><p class="card__sub">To ${esc(D.staff(a.staffId)?.name)} · ${fmtStamp(a.at)}</p></div></div><div class="card__b"><div class="msgs" style="max-height:none;background:none;padding:0">
        <div class="msg mine">${esc(a.text)}<small>You · ${ago(a.at)}</small></div>${a.replies.map(r => `<div class="msg ${r.from === "student" ? "mine" : ""}">${esc(r.text)}<small>${r.from === "student" ? "You" : esc(D.staff(r.ref)?.name || "Teacher")} · ${ago(r.at)}</small></div>`).join("")}</div>
        ${a.status !== "closed" ? `<form class="compose" style="padding:12px 0 0;border:0" data-rep="${a.id}"><textarea name="t" placeholder="Reply or ask a follow-up…" data-keep></textarea><button class="btn btn--primary" aria-label="Send">${icon("send")}</button><button type="button" class="btn btn--ghost" data-close-q="${a.id}">Solved</button></form>` : ""}</div></div>`).join("") : card("", empty("No questions yet. Ask anything about your lessons.", "help"))}`;
      $("[data-new]", el).onclick = () => formModal({
        title: "Ask a teacher", submitLabel: "Send question",
        fields: `${field("Teacher", sel("staffId", teachers.map(t => [t.id, `${t.name} — ${t.teaches.join(", ")}`])))}${field("Subject", sel("subject", Object.keys(D.batch(s.batchId).subjects)))}${field("Your question", `<textarea name="text" required maxlength="1500" placeholder="Explain where you're stuck — mention the chapter or question number."></textarea>`)}`,
        onMount(m) { const ts = $("[name=staffId]", m), ss = $("[name=subject]", m); const sync = () => { const t = teachers.find(x => x.id === ts.value); if (t && !t.teaches.includes(ss.value)) ss.value = t.teaches[0]; }; ts.onchange = sync; sync(); ss.onchange = () => { const t = teachers.find(x => x.teaches.includes(ss.value)); if (t) ts.value = t.id; }; },
        submit(d) { D.createAssist(d.staffId, d.subject, d.text); toast("Question sent to your teacher."); render(); }
      });
      $$("form[data-rep]", el).forEach(f => f.onsubmit = e => { e.preventDefault(); if (!f.t.value.trim()) return; D.replyAssist(f.dataset.rep, f.t.value.trim()); render(); });
      $$("[data-close-q]", el).forEach(b => b.onclick = () => { D.replyAssist(b.dataset.closeQ, "", true); toast("Marked as solved."); render(); });
    };
    render();
  },
  profile(el) { profileView(el); }
};

{ const h = views.home; views.home = (el, params, ctx) => { h(el, params, ctx); addStrip(el, me(), { who: "you" }); }; }

{ const h = views.home; views.home = (el, params, ctx) => { h(el, params, ctx); heroize(el, ""); }; }
