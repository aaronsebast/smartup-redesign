/* =====================================================================
   Smart Up home page: the bookshelf, course board, chapter story,
   portal screens, questions, and the enquiry form with live progress.
   ===================================================================== */
(function () {
  "use strict";
  const { $, $$, esc, reduce, count, name, cls, booksOf, courses, BOARD, STREAM } = window.SU, SU = window.SU, D = window.SU_SYLLABUS;
  const key = c => [c.c, c.b, c.s].filter(Boolean).join("-");
  const option = c => `${cls(c.c)} · ${BOARD[c.b]}${c.s ? " · " + STREAM[c.s] : ""}`; // the portal files enquiries under these names
  const colour = k => D.COLORS[k.sub] || "#5b2ca5";
  const short = k => k.t.replace(/\s*[:(].*$/, "");
  const total = c => booksOf(c).reduce((n, k) => n + count(k), 0);

  /* ---------- bookshelf ---------- */
  const shelf = $("#shelf"), clip = $(".shelf__clip"), owl = $(".shelf__owl"), now = $(".shelf__now");
  const saved = SU.read("su-class") || {}; // stored by this page, but still checked before use
  const pick = { c: [7, 8, 9, 10, 11, 12].includes(saved.c) ? saved.c : 10, b: saved.b === "cbse" ? "cbse" : "kerala", s: ["sci", "com", "hum"].includes(saved.s) ? saved.s : "sci" };
  const cur = () => ({ c: pick.c, b: pick.b, s: pick.c > 10 ? pick.s : undefined });
  const LEAN = [-1.4, 1.1, -.7, 1.6, -1, .8];
  function fill() {
    const c = cur(), books = booksOf(c), w = books.length > 4 ? 66 : books.length > 3 ? 78 : 92, phone = innerWidth < 681;
    clip.innerHTML = books.map((k, i) => `<button type="button" class="spine" data-i="${i}" aria-label="${esc(k.t)}, ${count(k)} chapters. Open" style="--c:${colour(k)};--h:${225 + Math.min(count(k), 20) * 5}px;--w:${phone ? Math.min(w, Math.floor((clip.clientWidth - 24) / books.length)) : w}px;--t:${LEAN[i]}deg;--d:${i * .07}s;--d2:${i * .025}s"><i>${k.b === "kerala" && k.st === "ok" ? "SCERT" : "NCERT"}</i><b>${esc(short(k))}</b><em>${count(k)}</em></button>`).join("");
    now.firstChild.textContent = name(c) + ", " + BOARD[c.b];
    now.lastChild.textContent = `${books.length} books, ${total(c)} chapters`;
    $("#shAsk").dataset.ask = option(c);
    shelf.classList.remove("is-out", "is-set"); shelf.classList.add("is-in");
    perch();
    clearTimeout(fill.t); fill.t = setTimeout(() => { shelf.classList.remove("is-in"); shelf.classList.add("is-set"); }, 750 + books.length * 70);
  }
  function perch() { // the owl sits on the shortest book
    const sp = $$(".spine", clip); if (!sp.length) return;
    const s = sp.reduce((a, b) => (b.offsetHeight < a.offsetHeight ? b : a));
    owl.style.transform = `translate(${s.offsetLeft + s.offsetWidth / 2 - owl.offsetWidth / 2}px, ${-s.offsetHeight + 7}px)`;
  }
  function choose(ch) {
    Object.assign(pick, ch); SU.save("su-class", pick);
    $$("#shClass button").forEach(b => { const on = +b.value === pick.c; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on); });
    $("#shBoard").set(pick.b); $("#shStream").set(pick.s); $("#shStreams").classList.toggle("is-on", pick.c > 10);
    clearTimeout(choose.t);
    if (reduce || !clip.children.length) return fill();
    shelf.classList.remove("is-in", "is-set"); shelf.classList.add("is-out");
    owl.style.transform = owl.style.transform.replace(/, .*\)/, `, ${-owl.parentNode.offsetHeight * .86}px)`); // it hops up while the books change
    choose.t = setTimeout(fill, 340);
  }
  SU.seg($("#shBoard"), b => choose({ b })); SU.seg($("#shStream"), s => choose({ s }));
  $("#shClass").addEventListener("click", e => { const b = e.target.closest("button"); if (b) choose({ c: +b.value }); });
  clip.addEventListener("click", e => { const b = e.target.closest(".spine"); if (b) openCourse(key(cur()), +b.dataset.i); });
  $("#shOpen").addEventListener("click", () => openCourse(key(cur())));
  let rw = innerWidth; addEventListener("resize", () => { if (innerWidth !== rw) { rw = innerWidth; fill(); } });

  /* ---------- course board ---------- */
  $("#board").innerHTML = [7, 8, 9, 10, 11, 12].map(c => `<tr><th scope="row">${cls(c)}</th>${["kerala", "cbse"].map(b => `<td>${courses.filter(x => x.c === c && x.b === b).map(x => {
    const bk = booksOf(x);
    return `<button type="button" class="crs" data-course="${key(x)}" aria-label="${name(x)}, ${BOARD[b]}: ${bk.length} subjects, ${total(x)} chapters"><span class="mini" aria-hidden="true">${bk.map(k => `<i style="--h:${40 + Math.min(count(k), 20) * 3};--c:${colour(k)}"></i>`).join("")}</span><span class="crs__t"><b>${x.s ? STREAM[x.s] : bk.length + " subjects"}</b><span>${x.s ? bk.length + " subjects, " : ""}${total(x)} chapters</span></span><svg class="crs__go" width="18" height="18" aria-hidden="true"><use href="#i-arrow"/></svg></button>`;
  }).join("")}</td>`).join("")}</tr>`).join("");
  const once = (els, fn, m) => { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { fn(e.target); io.unobserve(e.target); } }), { rootMargin: m || "0px 0px -12%" }); els.forEach(e => io.observe(e)); };
  once($$("#board tr"), tr => tr.classList.add("is-in"));
  $("#board").addEventListener("click", e => { const b = e.target.closest("[data-course]"); if (b) openCourse(b.dataset.course); });

  /* ---------- course details ---------- */
  const dlg = $("#crsd"), show = SU.dialog(dlg, () => history.replaceState(null, "", location.pathname + location.hash));
  let open = null;
  function book(i) {
    const k = booksOf(open)[i], st = D.STATUS[k.st] || {}; let n = 0;
    $$("#crsdS button").forEach((b, j) => { b.classList.toggle("is-on", j === i); b.setAttribute("aria-selected", j === i); b.tabIndex = j === i ? 0 : -1; if (j === i) b.scrollIntoView({ block: "nearest", inline: "nearest" }); });
    $("#crsdC").innerHTML = `<span class="tagl${st.cls ? " tagl--" + st.cls : ""}">${esc(k.pub.replace(" · ", ", "))}</span>` + k.parts.map(([p, ch]) => (k.parts.length > 1 ? `<h3>${esc(p)}</h3>` : "") + `<ol>${ch.map(c => `<li style="--i:${n}"><b>${++n}</b><span>${esc(c)}</span></li>`).join("")}</ol>`).join("");
    $("#crsdC").scrollTop = 0;
  }
  function openCourse(id, i = 0) {
    open = courses.find(c => key(c) === id); if (!open) return;
    const bk = booksOf(open);
    $("#crsdT").textContent = name(open); $("#crsdP").textContent = `${BOARD[open.b]}, ${bk.length} subjects, ${total(open)} chapters`;
    $("#crsdS").innerHTML = bk.map((k, j) => `<button type="button" role="tab" data-i="${j}" style="--c:${colour(k)}"><i></i><span>${esc(short(k))}<small>${count(k)} chapters</small></span></button>`).join("");
    $("#crsdAsk").dataset.ask = option(open); $("#crsdX").href = `syllabus.html?board=${open.b}&class=${open.c}${open.s ? "&stream=" + open.s : ""}`;
    show(); book(i); history.replaceState(null, "", "?course=" + id);
  }
  SU.openCourse = openCourse;
  $("#crsdS").addEventListener("click", e => { const b = e.target.closest("button"); if (b) book(+b.dataset.i); });
  $("#crsdS").addEventListener("keydown", e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = booksOf(open).length, i = (+$("#crsdS .is-on").dataset.i + d + n) % n; book(i); $$("#crsdS button")[i].focus(); });
  $("#crsdShare").addEventListener("click", () => SU.share(`${name(open)}, ${BOARD[open.b]} at Smart Up`, location.href));
  const want = new URLSearchParams(location.search).get("course"), asked = new URLSearchParams(location.search).get("ask");
  if (want) setTimeout(openCourse, 300, want);

  /* "Ask about this class" fills in the form */
  const sel = $("#interest");
  sel.innerHTML += ["kerala", "cbse"].map(b => `<optgroup label="${BOARD[b]}">${courses.filter(c => c.b === b).map(c => `<option value="${option(c)}">${name(c)}, ${BOARD[b]}</option>`).join("")}</optgroup>`).join("");
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-ask]"); if (!a) return;
    if (dlg.open) dlg.close();
    sel.value = a.dataset.ask; restart(); setTimeout(() => $("#name").focus({ preventScroll: true }), 800);
  });
  if (asked && courses.some(c => key(c) === asked)) sel.value = option(courses.find(c => key(c) === asked));

  /* ---------- one chapter, step by step ---------- */
  const steps = $$("#steps .step"), scenes = $$(".sc"); let at = 0;
  function step(i) {
    if (i === at) return; at = i;
    steps.forEach((s, j) => { s.classList.toggle("is-on", j === i); s.classList.toggle("is-past", j < i); }); scenes.forEach((s, j) => s.classList.toggle("is-on", j === i));
    $("#stageT").textContent = steps[i].dataset.t;
  }
  let io;
  function watch() {
    io && io.disconnect(); const phone = innerWidth < 941;
    io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) step(steps.indexOf(e.target)); }), { rootMargin: phone ? "-68% 0px -31%" : "-49% 0px -50%" });
    steps.forEach(s => io.observe(s));
  }
  watch(); matchMedia("(max-width:940px)").addEventListener("change", watch);

  /* ---------- portal screens: turns by itself until someone chooses ---------- */
  const roles = $$("#roles .role");
  let timer;
  function role(i) {
    roles.forEach((r, j) => { r.classList.toggle("is-on", j === i); $("button", r).setAttribute("aria-expanded", j === i); });
    $$("#shot img").forEach(m => m.classList.toggle("is-on", m.dataset.for === $("button", roles[i]).dataset.shot));
  }
  roles.forEach((r, i) => $("button", r).addEventListener("click", () => { clearInterval(timer); timer = -1; role(i); }));
  $("#roles").addEventListener("focusin", () => { clearInterval(timer); timer = -1; });
  if (!reduce && innerWidth > 1080) new IntersectionObserver(([e]) => { if (timer === -1) return; clearInterval(timer); if (e.isIntersecting) timer = setInterval(() => role((roles.findIndex(r => r.classList.contains("is-on")) + 1) % roles.length), 5200); }, { threshold: .4 }).observe($("#roles"));

  /* ---------- questions ---------- */
  $$(".qa").forEach(q => $("button", q).addEventListener("click", e => { const v = q.classList.toggle("is-open"); e.currentTarget.setAttribute("aria-expanded", v); }));

  /* ---------- enquiry ---------- */
  const form = $("#enquiry"), body = $("#formBody"), done = $("#formDone");
  $(".more-toggle").addEventListener("click", e => { const v = $("#more").classList.toggle("is-open"); e.currentTarget.setAttribute("aria-expanded", v); if (v) $("#question").focus(); });
  const digits = v => v.replace(/[\s().-]/g, "");
  const rules = { name: v => /^[\p{L}\p{M} .'-]{2,80}$/u.test(v), phone: v => /^(\+\d{11,15}|0?[6-9]\d{9})$/.test(digits(v)), email: v => !v || (v.length <= 120 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(v)) };
  const check = id => { const ok = rules[id]($("#" + id).value.trim()); $("#f-" + id).classList.toggle("is-err", !ok); $("#" + id).setAttribute("aria-invalid", !ok); return ok; };
  Object.keys(rules).forEach(id => { $("#" + id).addEventListener("blur", e => { if (e.target.value.trim()) check(id); }); $("#" + id).addEventListener("input", () => { if ($("#f-" + id).classList.contains("is-err")) check(id); }); });
  $("#consent").addEventListener("change", e => $("#f-consent").classList.toggle("is-err", !e.target.checked));
  /* spam guards for a static page: a hidden field people never fill, a minimum time on the form, and at most
     3 enquiries per 10 minutes from this browser. The server version must also rate-limit by IP. */
  const LIMIT = 3, WINDOW = 10 * 60e3, MIN_MS = 3000, wait = $("#formWait");
  let opened = 0; form.addEventListener("focusin", () => { opened ||= Date.now(); });
  const recent = () => (SU.read("su-enquiry-times") || []).filter(t => typeof t === "number" && Date.now() - t < WINDOW);
  const say = m => { wait.textContent = m; wait.hidden = !m; };
  form.addEventListener("submit", e => {
    e.preventDefault(); say("");
    const bad = Object.keys(rules).filter(id => !check(id)), yes = $("#consent").checked;
    $("#f-consent").classList.toggle("is-err", !yes);
    if (bad.length || !yes) return $("#" + (bad[0] || "consent")).focus();
    if ($("#website").value) return form.reset(); // only a bot fills the hidden field: drop it quietly
    if (!opened || Date.now() - opened < MIN_MS) { opened ||= Date.now(); return say("That was quick. Please check your details, then press Send again."); }
    const times = recent();
    if (times.length >= LIMIT) return say(`You have sent ${LIMIT} enquiries in the last few minutes. Please try again in ${Math.ceil((WINDOW - (Date.now() - times[0])) / 60e3)} min, or call +91 88919 10919.`);
    SU.save("su-enquiry-times", times.concat(Date.now()));
    const v = (id, n) => $("#" + id).value.trim().replace(/\s+/g, " ").slice(0, n), when = $("[name=when]:checked").value;
    const interest = [...sel.options].some(o => o.value === sel.value) ? sel.value : "Help me choose";
    const lead = { id: "ld_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), source: "Website enquiry form", name: v("name", 80), phone: digits(v("phone", 18)), email: v("email", 120), interest, question: [$("#question").value.trim().slice(0, 900), when !== "Any time" ? `Best time to call: ${when.toLowerCase()}.` : ""].filter(Boolean).join(" "), studentName: v("sname", 40), consent: "parent or guardian, or adult student" };
    // same-browser hand-off to the portal; with the server this becomes one POST
    const box = SU.read("su-leads-inbox") || []; box.push(lead); SU.save("su-leads-inbox", box.slice(-200));
    if ("BroadcastChannel" in window) { const bc = new BroadcastChannel("smartup-portal"); bc.postMessage({ type: "lead" }); setTimeout(() => bc.close(), 400); }
    SU.save("su-my-enquiry", { id: lead.id, at: lead.at, phone: lead.phone, interest: lead.interest });
    stage = 0; progress(); $("h3", done).focus({ preventScroll: true });
    const o = $(".form__owl .su-owl"); if (o) o.classList.add("is-hop");
    form.scrollIntoView({ block: "nearest" });
  });
  let stage = 0;
  function progress() { // follows the enquiry as the office works on it
    const mine = SU.read("su-my-enquiry"); if (!mine || typeof mine.interest !== "string" || !(Date.now() - mine.at < 30 * 864e5)) return;
    const l = (((SU.read("su-portal-db-v7") || {}).leads) || []).find(x => x.id === mine.id) || {};
    const h = l.history || [], called = h.find(x => /call/i.test(x.action)), t = a => new Date(a).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    const n = l.status === "completed" ? 4 : l.calls || called ? 3 : l.status === "review" || l.claimedBy || l.shared ? 2 : 1;
    const rows = [["Enquiry received", t(mine.at)], ["With our course team", "Someone is looking at your class and board"], ["We have called you", "Missed it? Call +91 88919 10919"], ["All answered", "Send another any time"]];
    body.hidden = true; done.hidden = false;
    $("#doneT").textContent = `${mine.interest === "Help me choose" ? "Help choosing a course" : mine.interest.replace(/ · /g, ", ")}. We will call ${mine.phone}.`;
    $("#track").innerHTML = rows.map(([a, b], i) => `<li class="${i < n ? "is-done" : ""}${i === n - 1 && n > stage ? " is-new" : ""}"><b>${a}</b>${i < n ? b : ""}</li>`).join("");
    if (stage && n > stage) SU.toast(rows[n - 1][0] + "."); stage = n;
  }
  function restart() { body.hidden = false; done.hidden = true; }
  $("#again").addEventListener("click", () => { form.reset(); restart(); opened = 0; try { localStorage.removeItem("su-my-enquiry"); } catch (e) { /* ignore */ } $("#name").focus(); });
  SU.onOffice = () => { if (!done.hidden) progress(); };
  progress();

  choose({});
  document.fonts && document.fonts.ready.then(perch);
})();
