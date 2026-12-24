/* Question bank: past papers by class, exam and year. Everyone who has this page can download
   every paper; teachers and admins can also add them (db.js checks that again). */
import * as D from "../db.js";
import { $, $$, esc, fmtDate, iso } from "../util.js";
import { icon, empty, modal, formModal, field, sel, toast, confirm1, pickAndStore, openFile, saveFile, savePdf, printDoc } from "../ui.js";
import { deleteFile, ACCEPT } from "../files.js";
import { chaptersOf } from "../materials.js";
import { head } from "./shared.js";

const LV = l => { const [c, b] = l.split("|"); return `${c === "11" ? "Plus One" : c === "12" ? "Plus Two" : "Class " + c} ${b === "cbse" ? "CBSE" : "Kerala"}`; };
const level = x => `${x.cls}|${x.board}`;
const byLevel = (a, b) => a.split("|")[0] - b.split("|")[0] || a.localeCompare(b);
const levels = () => [...new Set([...D.db.batches.map(level), ...D.papers().map(level)])].sort(byLevel);
const allLevels = () => [...new Set([...levels(), ...[5, 6, 7, 8, 9, 10, 11, 12].flatMap(c => ["kerala", "cbse"].map(b => `${c}|${b}`))])].sort(byLevel);
const years = () => { const y = +D.db.settings.year.start.slice(0, 4); return Array.from({ length: 15 }, (_, i) => `${y - i}–${String(y - i + 1).slice(2)}`); };
const subjectsOf = l => [...new Set([...D.db.batches.filter(b => !l || level(b) === l).flatMap(b => Object.keys(b.subjects)), ...D.papers().filter(p => !l || level(p) === l).map(p => p.subject)])].sort();
const fileName = (p, key) => `${LV(level(p))} - ${p.subject}${p.part ? " " + p.part : ""} - ${D.PAPER_EXAMS[p.exam]} ${p.year}${key ? " - answers" : ""}`;

/* ---------------- samples: marked as samples on the page and on the paper itself ---------------- */
function sampleDoc(p) {
  const b = D.db.batches.find(x => level(x) === level(p) && x.subjects[p.subject]), ch = b ? chaptersOf(b, p.subject).map(c => c.name) : [];
  const n = ch.length || 1, from = { onam: 0, christmas: Math.floor(n / 3), model: 0, final: 0 }[p.exam] || 0, pick = i => ch[(from + i) % n] || p.subject;
  const q = (i, t, m) => `<tr><td style="width:34px">${i}.</td><td>${t}</td><td class="r" style="width:60px">${m}</td></tr>`;
  const rows = [0, 1, 2, 3, 4].map(i => q(i + 1, `Write two main points from “${esc(pick(i))}”.`, 2)).join(""), mid = [0, 1, 2, 3].map(i => q(i + 6, `Explain one idea from “${esc(pick(i + 1))}” with an example.`, 5)).join(""), long = [0, 1].map(i => q(i + 10, `Answer in detail, with a diagram or working where it helps: “${esc(pick(i + 2))}”.`, 10)).join("");
  return `<p><b>Sample paper.</b> This is only here to show how the question bank works. A teacher or admin replaces it by uploading the real question paper.</p>
    <div class="grid"><div><b>${esc(p.subject)}</b><div class="muted">${esc(D.paperClass(p))}</div></div><div class="muted">${esc(D.PAPER_EXAMS[p.exam])} ${esc(p.year)}<br>50 marks, 1 hour 30 minutes</div></div>
    <table><tr><th></th><th>Short answers</th><th class="r">Marks</th></tr>${rows}<tr><th></th><th>Explain</th><th></th></tr>${mid}<tr><th></th><th>Long answers</th><th></th></tr>${long}</table>`;
}
const view = (p, key) => (p.sample ? printDoc(fileName(p), sampleDoc(p)) : openFile((key ? p.key : p.file).id, fileName(p, key)));
async function save(p, btn, key) {
  btn.disabled = true;
  try {
    if (p.sample) await savePdf(fileName(p), sampleDoc(p));
    else if (!(await saveFile((key ? p.key : p.file).id, fileName(p, key)))) return;
    btn.classList.add("is-got"); setTimeout(() => btn.classList.remove("is-got"), 1600);
  } catch (e) { console.warn(e); toast("That file could not be downloaded. Please try again.", "err"); } finally { btn.disabled = false; }
}
/** One paper on its own, opened from search. */
export function paperSheet(id, after) {
  const p = D.papers().find(x => x.id === id); if (!p) return toast("That paper is no longer in the question bank.", "err");
  modal({ title: D.paperName(p), kicker: D.paperClass(p), body: `<p>${p.sample ? "This is a sample paper, not a real one." : `Added by ${esc(D.nameOf(p.by))} on ${fmtDate(iso(new Date(p.at)))}.`}</p>`,
    foot: `${D.canEditPaper(p) ? `<button class="btn btn--ghost btn--lefty" data-ed>${icon("edit")} Edit</button>` : ""}<button class="btn btn--ghost" data-v>${icon("eye")} Open</button>${p.key ? `<button class="btn btn--ghost" data-k>${icon("check")} Answers</button>` : ""}<button class="btn btn--primary" data-d>${icon("download")} Download</button>`,
    onMount(m, close) { $("[data-v]", m).onclick = () => view(p); $("[data-d]", m).onclick = e => save(p, e.currentTarget); $("[data-k]", m) && ($("[data-k]", m).onclick = e => save(p, e.currentTarget, true)); $("[data-ed]", m) && ($("[data-ed]", m).onclick = () => { close(); paperModal(p, after); }); } });
}

/* ---------------- add or change a paper ---------------- */
export function paperModal(p, after = () => {}, preset = {}) {
  const r = p || { exam: "onam", year: years()[1], ...preset }, l0 = p ? level(p) : preset.level || levels()[0], ys = [...new Set([...years(), ...(p ? [p.year] : [])])];
  const drop = (name, label, need) => `<div class="fld"><span class="fld__l">${label}</span><div class="drop">${icon("upload")}<span>Choose a PDF, or a clear photo</span><input type="file" name="${name}" accept="${ACCEPT}" aria-label="${label}" ${need ? "required" : ""}></div></div>`;
  formModal({
    title: p ? "Edit question paper" : "Add a question paper", submitLabel: p ? "Save changes" : "Add paper", wide: true,
    note: p?.sample ? "This is a sample. Choose the real paper below and it takes the sample's place." : "",
    fields: `<div class="row">${field("Class", sel("level", allLevels().map(l => [l, LV(l)]), l0))}${field("Subject", `<input name="subject" list="qpS" maxlength="60" autocomplete="off" required value="${esc(r.subject || "")}"><datalist id="qpS"></datalist>`)}</div>
      <div class="row">${field("Exam", sel("exam", Object.entries(D.PAPER_EXAMS), r.exam))}${field("Year", sel("year", ys, r.year))}${field("Part (optional)", `<input name="part" maxlength="40" placeholder="Paper 2, Set B" value="${esc(r.part || "")}">`)}</div>
      <div class="row">${drop("file", p ? (p.sample ? "Question paper" : "New question paper (only if it changes)") : "Question paper", !p)}${drop("key", p?.key ? "New answers (only if they change)" : "Answers (optional)")}</div>
      ${p?.key ? `<label class="chk"><input type="checkbox" name="dropKey"><span>Remove the answers</span></label>` : ""}${p ? "" : `<label class="chk"><input type="checkbox" name="tell"><span>Tell students and parents of this class</span></label>`}`,
    onMount(m, close) {
      const L = $("[name=level]", m), list = () => { $("#qpS", m).innerHTML = subjectsOf(L.value).map(s => `<option value="${esc(s)}"></option>`).join(""); }; L.onchange = list; list();
      if (p) { $(".mdl__foot", m).insertAdjacentHTML("afterbegin", `<button type="button" class="btn btn--ghost btn--lefty" style="color:var(--bad)" data-del>${icon("trash")} Delete</button>`);
        $("[data-del]", m).onclick = async () => { if (!(await confirm1("Delete this question paper?", `<b>${esc(D.paperName(p))}</b> is removed for everyone. This can't be undone.`, "Delete", true))) return; try { D.deletePaper(p.id); [p.file, p.key].forEach(f => f?.id && deleteFile(f.id)); toast("Question paper deleted."); close(); after(); } catch (e) { toast(e.message, "err"); } }; }
    },
    async submit(d, m) {
      const [cls, board] = d.level.split("|"), v = { cls, board, subject: d.subject, exam: d.exam, year: d.year, part: d.part };
      D.checkPaper(v, p?.id); // say what is wrong before storing anything
      const q = $("[name=file]", m), k = $("[name=key]", m), got = [];
      try {
        if (q.files[0] || !p) got.push(v.file = await pickAndStore(q));
        if (k.files[0]) got.push(v.key = await pickAndStore(k));
        if (p) { D.updatePaper(p.id, { ...v, dropKey: !!d.dropKey && !v.key }); if (v.file && p.file) deleteFile(p.file.id); if ((v.key || d.dropKey) && p.key) deleteFile(p.key.id); }
        else D.addPaper({ ...v, tell: !!d.tell });
      } catch (e) { got.forEach(f => deleteFile(f.id)); throw e; }
      toast(p ? "Question paper changed." : d.tell ? "Added. The class has been told." : "Added to the question bank."); after(v);
    }
  });
}

/* ---------------- the page ---------------- */
let F = null, who = "";
export function papersView(el, params, ctx) {
  const mine = D.myBatchIds().map(D.batch).filter(Boolean).map(level);
  if (who !== D.me.sid) { who = D.me.sid; F = { level: mine[0] || levels()[0], exam: "", subject: "", year: "" }; }
  if (params.level && levels().includes(params.level)) F = { ...F, level: params.level };
  const can = D.canAddPapers();
  const tile = p => `<article class="qp qp--${p.exam}"><div class="qp__t"><b>${esc(p.subject)}</b><span>${esc(D.PAPER_EXAMS[p.exam])}${p.part ? `, ${esc(p.part)}` : ""}</span><small>${p.sample ? "Sample paper" : `Added by ${esc(D.nameOf(p.by))}`}</small></div>
    <div class="qp__a"><button type="button" class="btn btn--soft btn--sm" data-d="${esc(p.id)}">${icon("download")} Download</button><button type="button" class="icon-btn" data-v="${esc(p.id)}" aria-label="Open ${esc(D.paperName(p))}" title="Open">${icon("eye")}</button>${D.canEditPaper(p) ? `<button type="button" class="icon-btn" data-e="${esc(p.id)}" aria-label="Edit ${esc(D.paperName(p))}" title="Edit">${icon("edit")}</button>` : ""}</div>${p.key ? `<button type="button" class="link small qp__k" data-k="${esc(p.id)}">Download answers</button>` : ""}</article>`;
  const draw = () => {
    if (!levels().includes(F.level)) F.level = levels()[0];
    const here = D.papers().filter(p => level(p) === F.level), subs = [...new Set(here.map(p => p.subject))].sort(), ys = [...new Set(here.map(p => p.year))].sort().reverse(), ord = Object.keys(D.PAPER_EXAMS);
    if (F.subject && !subs.includes(F.subject)) F.subject = ""; if (F.year && !ys.includes(F.year)) F.year = "";
    const L = here.filter(p => (!F.exam || p.exam === F.exam) && (!F.subject || p.subject === F.subject) && (!F.year || p.year === F.year)), samples = D.papers().filter(p => p.sample).length;
    const on = F.exam || F.subject || F.year;
    el.innerHTML = `${head("Question bank", "Question papers from past years. Choose a class, then download any paper.", can ? `<button class="btn btn--primary" data-add>${icon("upload")} Add a question paper</button>` : "")}
      ${samples && D.me.role === "admin" ? `<div class="note qpn">${icon("file")}<span>${samples} sample papers are here to show how this works.</span><button type="button" class="btn btn--ghost btn--sm" data-clr>Remove the samples</button></div>` : ""}
      <div class="qpl" role="group" aria-label="Class">${levels().map(l => `<button type="button" class="chip ${l === F.level ? "is-on" : ""}" data-l="${l}" aria-pressed="${l === F.level}">${esc(LV(l))}${mine.includes(l) && D.me.role !== "admin" ? `<small>${D.me.role === "student" ? "Your class" : D.me.role === "parent" ? "Your child" : "You teach"}</small>` : ""}</button>`).join("")}</div>
      <div class="qpf"><div class="seg" role="group" aria-label="Exam"><button type="button" data-x="" class="${F.exam ? "" : "on"}" aria-pressed="${!F.exam}">All exams</button>${Object.entries(D.PAPER_EXAMS).map(([k, n]) => `<button type="button" data-x="${k}" class="${F.exam === k ? "on" : ""}" aria-pressed="${F.exam === k}">${esc(n.replace(" exam", ""))}</button>`).join("")}</div>
        <label>${sel("s", [["", "All subjects"], ...subs], F.subject, 'aria-label="Subject"')}</label><label>${sel("y", [["", "All years"], ...ys], F.year, 'aria-label="Year"')}</label>${on ? `<button type="button" class="btn btn--ghost btn--sm" data-rs>${icon("x")} Clear</button>` : ""}</div>
      ${L.length ? [...new Set(L.map(p => p.year))].sort().reverse().map(y => { const P = L.filter(p => p.year === y).sort((a, b) => ord.indexOf(a.exam) - ord.indexOf(b.exam) || a.subject.localeCompare(b.subject)); return `<section class="qpy"><h3>${esc(y)}<small>${P.length} paper${P.length === 1 ? "" : "s"}</small></h3><div class="qpg">${P.map(tile).join("")}</div></section>`; }).join("")
        : `<div class="card"><div class="card__b">${empty(on ? "No papers match. Clear the filters to see everything for this class." : can ? "No papers for this class yet. Add the first one." : "No papers for this class yet. Your teachers will add them here.", "file")}</div></div>`}`;
    const P = b => D.papers().find(p => p.id === b);
    $$("[data-l]", el).forEach(b => b.onclick = () => { const x = $(".qpl", el).scrollLeft; F = { level: b.dataset.l, exam: F.exam, subject: "", year: "" }; draw(); $(".qpl", el).scrollLeft = x; });
    $$("[data-x]", el).forEach(b => b.onclick = () => { F.exam = b.dataset.x; draw(); });
    $("[name=s]", el).onchange = e => { F.subject = e.target.value; draw(); }; $("[name=y]", el).onchange = e => { F.year = e.target.value; draw(); };
    $("[data-rs]", el) && ($("[data-rs]", el).onclick = () => { F = { level: F.level, exam: "", subject: "", year: "" }; draw(); });
    $$("[data-d]", el).forEach(b => b.onclick = () => save(P(b.dataset.d), b)); $$("[data-k]", el).forEach(b => b.onclick = () => save(P(b.dataset.k), b, true));
    $$("[data-v]", el).forEach(b => b.onclick = () => view(P(b.dataset.v)));
    const done = v => { if (v) F = { level: level(v), exam: "", subject: "", year: "" }; draw(); };
    $$("[data-e]", el).forEach(b => b.onclick = () => paperModal(P(b.dataset.e), done));
    $("[data-add]", el) && ($("[data-add]", el).onclick = () => paperModal(null, done, { level: F.level, subject: F.subject, ...(F.exam && { exam: F.exam }), ...(F.year && { year: F.year }) }));
    $("[data-clr]", el) && ($("[data-clr]", el).onclick = async () => { if (await confirm1("Remove the sample papers?", "Papers that teachers and admins uploaded stay.", "Remove samples", true)) { D.removeSamplePapers(); toast("Samples removed."); draw(); } });
  };
  draw(); { const l = $(".qpl", el), c = $(".is-on", l); if (c) l.scrollLeft = c.offsetLeft - l.offsetLeft - 14; } // phones: start at your own class
  ctx.own(() => { const x = $(".qpl", el)?.scrollLeft || 0; draw(); $(".qpl", el).scrollLeft = x; });
}
