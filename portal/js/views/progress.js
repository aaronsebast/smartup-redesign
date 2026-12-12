/* AI progress report + teacher reviews — shared by the student and parent portals. */
import * as D from "../db.js";
import { $, $$, esc, fmtDate, ago } from "../util.js";
import { icon, card, empty, ring, line, spark, modal } from "../ui.js";
import { head, showPaper } from "./shared.js";
import { insights } from "../insights.js";

const tone = p => (p >= 75 ? "ok" : p >= 60 ? "info" : p >= 45 ? "warn" : "bad");
const arrow = t => (t >= 3 ? `<span class="tr tr--up">${icon("trend")} +${t}%</span>` : t <= -3 ? `<span class="tr tr--down">${icon("trend")} ${t}%</span>` : `<span class="tr">≈ ${t >= 0 ? "+" : ""}${t}%</span>`);

/** Small stat tile with an animated ring or number. */
const tile = (label, value, sub, cls = "") => `<div class="ptile ${cls}"><small>${label}</small><b>${value}</b><span>${sub}</span></div>`;

export function progressView(el, s, { switcher = "", ctx, route = "progress", who = "you" } = {}) {
  const I = insights(s.id);
  const mine = who === "you";
  if (!I || I.empty) { el.innerHTML = `${head("Progress report", "")}${switcher}${card("", empty("The AI report appears after the first published result.", "chart"))}`; return; }
  const revs = D.reviewsFor(s.id);
  el.innerHTML = `${head(mine ? "My progress" : `${esc(I.first)}'s progress`, "Smart Up AI reads every published result and explains it in plain words.", `<a class="btn btn--ghost" href="#/reviews${switcher ? `?child=${s.id}` : ""}">${icon("chat")} Teacher reviews${revs.filter(r => !r.seen).length ? ` <span class="badge">${revs.filter(r => !r.seen).length}</span>` : ""}</a>`)}
  ${switcher}
  <section class="phero">
    <div class="phero__ring">${ring(I.overall, "overall", tone(I.overall), 132)}</div>
    <div class="phero__t">
      <span class="phero__k">${icon("spark")} Smart Up AI summary</span>
      <p>${I.say[0].text}</p><p>${I.say[1].text}</p>
      <div class="phero__chips"><span>${icon("trend")} ${I.trend >= 0 ? "+" : ""}${I.trend}% this year</span><span>${icon("pulse")} ${esc(I.consistency)}</span>${I.rank ? `<span>${icon("star")} #${I.rank} of ${I.of}</span>` : ""}<span>${icon("target")} Next test estimate ~${I.next}%</span></div>
    </div>
  </section>
  <div class="ptiles">
    ${tile("Overall average", I.overall + "%", `${I.count} exams`, "t-" + tone(I.overall))}
    ${tile("Class average", I.classAvg + "%", I.overall >= I.classAvg ? `${I.overall - I.classAvg}% above` : `${I.classAvg - I.overall}% below`, "")}
    ${tile("Best subject", esc(I.best.subject), I.best.avg + "%", "t-ok")}
    ${tile("Focus subject", esc(I.weak.subject), I.weak.avg + "%", "t-warn")}
  </div>
  <div class="grid g-2">
    ${card(`${icon("trend")} Score trend`, `${line([{ name: mine ? "You" : I.first, points: I.monthly.map(m => ({ label: m.label, y: m.y })), tone: "brand" }, { name: "Class average", points: I.monthly.map(m => ({ label: m.label, y: m.c })), tone: "info" }], { h: 220 })}`, { sub: "Average of all exams each month" })}
    ${card(`${icon("spark")} What the AI noticed`, `<ul class="say">${I.say.slice(2).map(x => `<li class="say--${x.tone}">${x.text}</li>`).join("")}${I.up[0] ? `<li class="say--ok">Improving fastest: <b>${esc(I.up[0].subject)}</b> (+${I.up[0].trend}%).</li>` : ""}${I.down[0] ? `<li class="say--warn">Slipping: <b>${esc(I.down[0].subject)}</b> (${I.down[0].trend}%).</li>` : ""}</ul>`)}
  </div>
  ${card(`${icon("chart")} Subject by subject`, `<div class="subj">${I.subjects.map((x, i) => `<div class="subj__r" style="--d:${i * 70}ms">
      <div class="subj__n"><b>${esc(x.subject)}</b><small>${x.n} exams · last ${x.last}%</small></div>
      <div class="subj__bar" title="${esc(x.subject)}: ${x.avg}% (class ${x.cls}%)"><i class="t-${tone(x.avg)}" style="--w:${x.avg}%"></i><em style="left:${x.cls}%" title="Class average ${x.cls}%"></em></div>
      <div class="subj__v"><b>${x.avg}%</b>${arrow(x.trend)}</div>
      <div class="subj__sp">${spark(x.series, tone(x.avg))}</div></div>`).join("")}</div>
    <div class="legend"><span><i style="background:var(--brand)"></i>Average</span><span><i class="leg-line"></i>Class average</span></div>`, { sub: "Bars grow to the average; the thin line marks the class average" })}
  <div class="grid g-2">
    ${card(`${icon("book")} Chapters to revise`, chList(I.chapters.filter(c => c.p < 65).sort((a, b) => a.p - b.p).slice(0, 6), "warn") || empty("No weak chapters — well done!", "check"), { sub: "Lowest unit-test scores, by chapter" })}
    ${card(`${icon("star")} Strongest chapters`, chList(I.chapters.slice(0, 6), "ok") || empty("Chapter scores appear after unit tests.", "book"), { sub: "Best unit-test scores, by chapter" })}
  </div>
  <div class="grid g-2">
    ${card(`${icon("target")} AI study plan`, `<ol class="plan">${I.plan.map((p, i) => `<li style="--d:${i * 90}ms"><span class="plan__i">${icon(p.icon)}</span><div><b>${esc(p.title)}</b><small>${esc(p.text)}</small></div>${p.go ? `<a class="btn btn--soft btn--sm" href="#/${p.go === "messages" && mine ? "help" : p.go}${switcher ? `?child=${s.id}` : ""}">Open</a>` : ""}</li>`).join("")}</ol>`, { sub: "Updated after every result" })}
    ${card(`${icon("chat")} Latest teacher reviews`, revs.length ? `<ul class="revs">${revs.slice(0, 3).map(revRow).join("")}</ul>` : empty("Teachers' reviews of exam papers appear here.", "chat"), { action: revs.length ? `<a class="link small" href="#/reviews${switcher ? `?child=${s.id}` : ""}">All reviews</a>` : "" })}
  </div>`;
  $$("[data-rev]", el).forEach(b => b.onclick = () => openReview(b.dataset.rev, s));
}

function chList(list, t) {
  if (!list.length) return "";
  return `<ul class="chs">${list.map((c, i) => `<li style="--d:${i * 60}ms"><div><b>${esc(c.chapter)}</b><small>${esc(c.subject)} · class ${c.cls}%</small></div><div class="chs__bar"><i class="t-${t === "ok" ? tone(c.p) : tone(c.p)}" style="--w:${c.p}%"></i></div><b class="chs__v">${c.p}%</b></li>`).join("")}</ul>`;
}

function revRow(r) {
  const e = D.db.exams.find(x => x.id === r.examId); if (!e) return "";
  const p = Math.round((e.marks[r.studentId] / e.max) * 100);
  return `<li class="${r.seen ? "" : "is-new"}"><button class="revs__b" data-rev="${r.examId}"><span class="revs__p t-${tone(p)}">${p}%</span><div><b>${esc(e.subject)} · ${esc(e.title)}</b><small>${esc(D.staff(r.by)?.name || "Teacher")} · ${ago(r.at)}${r.seen ? "" : " · new"}</small><span class="revs__q">“${esc((r.suggestions || r.remarks).slice(0, 110))}${(r.suggestions || r.remarks).length > 110 ? "…" : ""}”</span></div>${icon("chevron")}</button></li>`;
}

export function openReview(examId, s) {
  const r = D.reviewOf(examId, s.id), e = D.db.exams.find(x => x.id === examId);
  if (!r || !e) return;
  D.markReviewSeen(examId, s.id);
  const m = e.marks[s.id], p = Math.round((m / e.max) * 100), canPaper = D.paperAccess(examId, s.id) === "ok";
  modal({
    title: `${e.subject} · ${e.title}`, kicker: `Teacher review · ${fmtDate(e.date)}`, wide: true,
    body: `<div class="revd">
      <div class="revd__top">${ring(p, `${m}/${e.max}`, tone(p), 96)}<div><b>${esc(D.staff(r.by)?.name || "Teacher")}</b><small class="muted">${esc(e.subject)} teacher · reviewed ${ago(r.at)}</small>${r.remarks ? `<p>${esc(r.remarks)}</p>` : ""}</div></div>
      <div class="revd__g">
        ${r.strengths ? `<div class="revd__c revd__c--ok"><span>${icon("check")} What went well</span><p>${esc(r.strengths)}</p></div>` : ""}
        ${r.improve ? `<div class="revd__c revd__c--warn"><span>${icon("target")} To improve</span><p>${esc(r.improve)}</p></div>` : ""}
        ${r.suggestions ? `<div class="revd__c revd__c--info"><span>${icon("spark")} Teacher's suggestions</span><p>${esc(r.suggestions)}</p></div>` : ""}
      </div>
      ${canPaper ? `<button class="btn btn--primary" data-sp>${icon("eye")} View answer paper</button>` : `<p class="muted small">${icon("lock")} The answer paper hasn't been shared yet.</p>`}
    </div>`,
    onMount(root) { const b = $("[data-sp]", root); if (b) b.onclick = () => showPaper(e, s); }
  });
}

export function reviewsView(el, s, { switcher = "", who = "you" } = {}) {
  const revs = D.reviewsFor(s.id);
  el.innerHTML = `${head("Teacher reviews", `${who === "you" ? "Your" : esc(s.name.split(" ")[0]) + "'s"} exam papers, with what went well, what to improve and the teacher's suggestions.`)}${switcher}
    ${revs.length ? `<div class="revgrid">${revs.map(r => { const e = D.db.exams.find(x => x.id === r.examId); if (!e) return ""; const p = Math.round((e.marks[s.id] / e.max) * 100); return `<button class="revcard ${r.seen ? "" : "is-new"}" data-rev="${r.examId}">
      <div class="revcard__h"><span class="revs__p t-${tone(p)}">${p}%</span><div><b>${esc(e.subject)}</b><small>${esc(e.title)}</small></div>${r.seen ? "" : `<span class="pill pill--info">New</span>`}</div>
      ${r.remarks ? `<p class="revcard__r">“${esc(r.remarks)}”</p>` : ""}${r.strengths ? `<p class="revcard__l revcard__l--ok">${icon("check")} ${esc(r.strengths)}</p>` : ""}${r.improve ? `<p class="revcard__l revcard__l--warn">${icon("target")} ${esc(r.improve)}</p>` : ""}
      <small class="muted">${esc(D.staff(r.by)?.name || "Teacher")} · ${ago(r.at)}${D.paperAccess(r.examId, s.id) === "ok" ? ` · ${icon("file")} answer paper` : ""}</small></button>`; }).join("")}</div>` : card("", empty("No reviews yet. When a teacher reviews an exam paper it appears here.", "chat"))}`;
  $$("[data-rev]", el).forEach(b => b.onclick = () => { openReview(b.dataset.rev, s); setTimeout(() => reviewsView(el, s, { switcher, who }), 50); });
}

/** Compact AI card for the student / parent home page. */
export function aiStrip(s, { who = "you", q = "" } = {}) {
  const I = insights(s.id);
  if (!I || I.empty) return "";
  const nNew = D.reviewsFor(s.id).filter(r => !r.seen).length;
  return `<section class="astrip">
    <div class="astrip__r">${ring(I.overall, "average", tone(I.overall), 84)}</div>
    <div class="astrip__t"><span class="phero__k">${icon("spark")} Smart Up AI</span><p>${I.say[1].text}</p><small>${I.best ? `Best: <b>${esc(I.best.subject)}</b> ${I.best.avg}%` : ""}${I.weak && I.weak !== I.best ? ` · Focus: <b>${esc(I.weak.subject)}</b> ${I.weak.avg}%` : ""}${I.rank ? ` · #${I.rank} of ${I.of}` : ""}</small></div>
    <div class="astrip__a"><a class="btn btn--primary btn--sm" href="#/progress${q}">${icon("chart")} ${who === "you" ? "My progress" : "Progress report"}</a>${nNew ? `<a class="btn btn--soft btn--sm" href="#/reviews${q}">${icon("chat")} ${nNew} new review${nNew > 1 ? "s" : ""}</a>` : ""}</div>
  </section>`;
}
export function addStrip(el, s, opts) {
  const html = aiStrip(s, opts); if (!html) return;
  const ph = el.querySelector(".ph, .hero, .dhero");
  ph ? ph.insertAdjacentHTML("afterend", html) : el.insertAdjacentHTML("afterbegin", html);
}
