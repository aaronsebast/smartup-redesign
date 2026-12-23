/* =====================================================================
   Smart Up website: shared behaviour for every public page.
   Header, phone menu, theme, search, reveals, toast, and the live link
   to the portal (office announcement, "continue to your portal").
   No libraries.
   ===================================================================== */
(function () {
  "use strict";
  const doc = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SU = (window.SU = { $, $$, esc, reduce });
  const read = (k, s = localStorage) => { try { return JSON.parse(s.getItem(k)); } catch (e) { return null; } };
  const save = (k, v) => { try { localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  Object.assign(SU, { read, save });

  /* ---------- course names, shared by every page ---------- */
  const D = window.SU_SYLLABUS || { books: [], STATUS: {}, COLORS: {} };
  SU.BOARD = { kerala: "Kerala State", cbse: "CBSE" };
  SU.STREAM = { sci: "Science", com: "Commerce", hum: "Humanities" };
  SU.cls = c => (c <= 10 ? "Class " + c : c === 11 ? "Plus One" : "Plus Two");
  SU.count = b => b.parts.reduce((n, p) => n + p[1].length, 0);
  SU.name = c => SU.cls(c.c) + (c.s ? " " + SU.STREAM[c.s] : "");
  SU.booksOf = c => D.books.filter(k => k.b === c.b && k.c === c.c && (!c.s || k.s === c.s));
  SU.courses = [7, 8, 9, 10].flatMap(c => ["kerala", "cbse"].map(b => ({ c, b }))).concat([11, 12].flatMap(c => ["kerala", "cbse"].flatMap(b => ["sci", "com", "hum"].map(s => ({ c, b, s })))));

  /* ---------- theme ---------- */
  function theme(t) {
    t === "dark" ? doc.setAttribute("data-theme", "dark") : doc.removeAttribute("data-theme");
    $$(".theme").forEach(b => b.setAttribute("aria-pressed", t === "dark"));
  }
  let saved = null; try { saved = localStorage.getItem("su-theme"); } catch (e) { /* ignore */ }
  theme(saved);
  $$(".theme").forEach(b => b.addEventListener("click", () => { const t = doc.hasAttribute("data-theme") ? "light" : "dark"; theme(t); save("su-theme", t); }));

  /* ---------- toast ---------- */
  SU.toast = (msg, ms = 3600) => {
    let t = $(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t); void t.offsetWidth; }
    t.innerHTML = '<svg width="20" height="20"><use href="#i-check"/></svg><span></span>'; t.lastChild.textContent = msg;
    t.classList.add("is-on"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("is-on"), ms);
  };

  /* ---------- sliding choice (one of two or three) ---------- */
  SU.seg = (seg, cb) => {
    const pill = $(".seg__pill", seg), all = $$("button", seg);
    const place = () => { const on = $("button.is-on", seg); if (on && on.offsetWidth) { pill.style.width = on.offsetWidth + "px"; pill.style.transform = `translateX(${on.offsetLeft}px)`; } };
    seg.set = v => { all.forEach(b => { const on = b.value === v; b.classList.toggle("is-on", on); b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1; }); place(); };
    all.forEach((b, i) => {
      b.addEventListener("click", () => { seg.set(b.value); cb(b.value); });
      b.addEventListener("keydown", e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); const n = all[(i + d + all.length) % all.length]; n.focus(); n.click(); } });
    });
    new ResizeObserver(place).observe(seg);
    document.fonts && document.fonts.ready.then(place);
    return seg;
  };

  /* ---------- header ---------- */
  const hdr = $(".hdr"), mcta = $(".mcta"), ask = $("#contact");
  let lastY = scrollY;
  function onScroll() {
    const y = scrollY, dark = $(".night");
    hdr.classList.toggle("is-solid", y > dark.offsetHeight - 90);
    if (Math.abs(y - lastY) > 6) { hdr.classList.toggle("is-hidden", y > lastY && y > 400 && !$(".nav__drop.is-open")); lastY = y; }
    if (mcta) mcta.classList.toggle("is-on", y > innerHeight * .8 && !(ask && ask.getBoundingClientRect().top < innerHeight * .7));
  }
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  // underline the section you are reading
  const links = $$('.nav > a[href^="#"]');
  if (links.length) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle("is-here", a.getAttribute("href") === "#" + e.target.id)); }), { rootMargin: "-45% 0px -50%" });
    $$("main > section[id]").forEach(s => io.observe(s));
  }
  $$(".nav__drop").forEach(d => {
    const b = $("button", d); let t;
    const open = v => { d.classList.toggle("is-open", v); b.setAttribute("aria-expanded", v); };
    b.addEventListener("click", e => open(e.detail && matchMedia("(hover: hover)").matches ? true : !d.classList.contains("is-open"))); // a mouse has already opened it by hovering
    d.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { clearTimeout(t); open(true); } });
    d.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") t = setTimeout(open, 200, false); });
    d.addEventListener("keydown", e => { if (e.key === "Escape") { open(false); b.focus(); } });
    d.addEventListener("focusout", e => { if (!d.contains(e.relatedTarget)) open(false); });
  });

  /* ---------- phone menu ---------- */
  const dr = $(".drawer"), mb = $(".menu-btn");
  function drawer(v) {
    dr.classList.toggle("is-open", v); mb.setAttribute("aria-expanded", v); document.body.style.overflow = v ? "hidden" : "";
    v ? $("button", dr).focus() : mb.focus({ preventScroll: true });
  }
  mb.addEventListener("click", () => drawer(true));
  $$("[data-close]", dr).forEach(b => b.addEventListener("click", () => drawer(false)));
  $$("a", dr).forEach(a => a.addEventListener("click", () => drawer(false)));
  dr.addEventListener("keydown", e => {
    if (e.key === "Escape") return drawer(false);
    if (e.key !== "Tab") return;
    const f = $$("a,button", dr), i = f.indexOf(document.activeElement);
    if (e.shiftKey ? i === 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
  });

  /* ---------- arrive as you scroll ---------- */
  const rio = new IntersectionObserver(es => {
    es.filter(e => e.isIntersecting).forEach((e, i) => { e.target.style.setProperty("--rd", i * .07 + "s"); e.target.classList.add("is-in"); rio.unobserve(e.target); });
  }, { rootMargin: "0px 0px -8%" });
  $$("[data-r]").forEach(e => rio.observe(e));

  /* ---------- windows ---------- */
  SU.dialog = (d, close) => {
    const shut = () => d.close();
    d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-shut]")) shut(); });
    d.addEventListener("close", () => { document.body.style.overflow = ""; close && close(); });
    return () => { if (!d.open) { d.showModal(); document.body.style.overflow = "hidden"; } };
  };

  SU.share = async (title, url) => {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title, url }); } catch (e) { /* closed */ } return; }
    try { await navigator.clipboard.writeText(url); SU.toast("Link copied. Paste it in a message to share."); } catch (e) { prompt("Copy this link", url); }
  };

  /* ---------- search: every course, chapter and page ---------- */
  const sd = document.createElement("dialog"); sd.className = "srch"; sd.setAttribute("aria-label", "Search");
  sd.innerHTML = `<div class="srch__i"><svg width="22" height="22"><use href="#i-search"/></svg><input type="search" placeholder="Try trigonometry, Class 10 or fees" aria-label="Search courses and chapters" autocomplete="off" maxlength="60"><button class="ib" data-shut aria-label="Close search"><svg width="22" height="22"><use href="#i-x"/></svg></button></div><div class="srch__l"></div>`;
  document.body.append(sd);
  const openS = SU.dialog(sd), si = $("input", sd), sl = $(".srch__l", sd);
  const home = $("#courses") ? "" : "index.html";
  const PAGES = [["Get course guidance", "Ask about fees, timings and seats", home + "#contact", "contact enquiry fee fees price cost timing seat call phone admission join enrol"], ["All courses", "Classes 7 to 12, two boards", home + "#courses", "course class tuition"], ["How a chapter is taught", "Live class to parent update", home + "#approach", "how live recording test doubt teach"], ["Parent portal", "Attendance, results and fees", "portal/?role=parent", "sign in login parent attendance results"], ["Student portal", "Classes, notes and exams", "portal/?role=student", "sign in login student notes"], ["Staff portal", "Registers, marks and materials", "portal/?role=staff", "sign in login teacher staff admin"], ["Syllabus explorer", "Every textbook, chapter by chapter", "syllabus.html", "syllabus textbook chapters scert ncert"], ["Common questions", "Boards, tests, doubts, sign-in", home + "#faqs", "faq help question"]];
  const chapters = [];
  const seen = new Set();
  D.books.forEach(k => { let n = 0; k.parts.forEach(p => p[1].forEach(ch => { n++; const key = k.b + k.c + k.t + ch; if (!seen.has(key)) { seen.add(key); chapters.push({ ch, n, k, low: ch.toLowerCase() }); } })); });
  const hl = (t, q) => { const i = t.toLowerCase().indexOf(q); return i < 0 || !q ? esc(t) : esc(t.slice(0, i)) + "<mark>" + esc(t.slice(i, i + q.length)) + "</mark>" + esc(t.slice(i + q.length)); };
  const row = (href, a, b, c) => `<a href="${href}"${c ? ` style="--c:${c}"` : ""}><i></i><span>${a}<small>${b}</small></span></a>`;
  const curl = c => `${home}?course=${[c.c, c.b, c.s].filter(Boolean).join("-")}#courses`;
  function results() {
    const q = si.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
    let h = "";
    const pages = PAGES.filter(p => !q || words.every(w => (p[0] + " " + p[3]).toLowerCase().includes(w)));
    if (!q) h = "<p>Go to</p>" + pages.map(p => row(p[2], p[0], p[1])).join("");
    else {
      const cs = SU.courses.filter(c => { const t = `${SU.name(c)} class ${c.c} ${SU.BOARD[c.b]} scert ncert`.toLowerCase(); return words.every(w => t.split(" ").some(x => x.startsWith(w))); }).slice(0, 6);
      const ch = q.length > 1 ? chapters.filter(x => x.low.includes(q)).slice(0, 30) : [];
      if (cs.length) h += "<p>Courses</p>" + cs.map(c => row(curl(c), esc(SU.name(c)), SU.BOARD[c.b])).join("");
      if (pages.length) h += "<p>Pages</p>" + pages.slice(0, 4).map(p => row(p[2], hl(p[0], q), p[1])).join("");
      if (ch.length) h += `<p>Chapters</p>` + ch.map(x => row(`syllabus.html?board=${x.k.b}&class=${x.k.c}${x.k.s ? "&stream=" + x.k.s : ""}&q=${encodeURIComponent(x.ch)}`, hl(x.ch, q), `${esc(x.k.t)}, ${SU.cls(x.k.c)}, ${SU.BOARD[x.k.b]}`, D.COLORS[x.k.sub])).join("");
      if (!h) h = `<p>Nothing matches “${esc(si.value.trim())}”. Try one word, like “motion”, or <a class="link" href="${home}#contact" style="display:inline;padding:0">ask our team</a>.</p>`;
    }
    sl.innerHTML = h; sl.scrollTop = 0; const f = $("a:not(.link)", sl); f && f.classList.add("is-on");
  }
  si.addEventListener("input", results);
  sd.addEventListener("keydown", e => {
    const all = $$("a:not(.link)", sl), i = all.findIndex(a => a.classList.contains("is-on"));
    if (e.key === "Enter" && e.target === si && all[i]) { e.preventDefault(); all[i].click(); }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault(); if (!all.length) return;
    const n = (i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length;
    all.forEach((a, j) => a.classList.toggle("is-on", j === n)); all[n].scrollIntoView({ block: "nearest" });
  });
  sl.addEventListener("click", e => { const a = e.target.closest("a"); if (!a) return; const c = /\?course=([\w-]+)/.exec(a.getAttribute("href")); if (c && SU.openCourse) { e.preventDefault(); sd.close(); SU.openCourse(c[1]); } else sd.close(); });
  SU.search = () => { si.value = ""; results(); openS(); si.focus(); };
  $$("[data-search]").forEach(b => b.addEventListener("click", SU.search));
  addEventListener("keydown", e => {
    if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) { if ($("dialog[open]")) return; e.preventDefault(); SU.search(); }
  });

  /* ---------- live link to the portal ----------
     Same browser today; with the server these two reads become one public request. */
  const nb = $(".notice");
  function office() {
    const s = read("su-portal-session", sessionStorage) || read("su-portal-session");
    const on = s && s.exp > Date.now();
    $("#continue").hidden = !on; if (on) $("#continue b").textContent = "Continue as " + String(s.name).split(" ")[0];
    const b = (read("su-portal-db-v7") || {}).site, show = b && b.on && b.text && read("su-notice-hidden") !== b.at;
    if (show) $(".notice__t").textContent = b.text;
    if (show) $(".notice a").href = home + "#contact";
    nb.classList.toggle("is-on", !!show); nb.inert = !show;
    SU.onOffice && SU.onOffice();
  }
  $(".notice button").addEventListener("click", () => { save("su-notice-hidden", ((read("su-portal-db-v7") || {}).site || {}).at); office(); });
  office();
  if ("BroadcastChannel" in window) new BroadcastChannel("smartup-portal").onmessage = e => { if (e.data && e.data.type === "change") office(); };
  addEventListener("storage", e => { if (/^su-portal-(db|session)/.test(e.key || "")) office(); });
  addEventListener("pageshow", office);
  SU.office = office;

  $$("[data-year]").forEach(e => (e.textContent = new Date().getFullYear()));
  $$("[data-privacy]").forEach(b => b.addEventListener("click", () => SU.toast("No tracking cookies here. This device only remembers your theme and your own enquiry.", 6000)));
})();
