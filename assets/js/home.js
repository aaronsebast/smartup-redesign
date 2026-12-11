/* =====================================================================
   Smart Up — home page: hero intro + 3D parallax, counters, course finder,
   syllabus teaser, pinned horizontal cards, journey line, enquiry form.
   ===================================================================== */
(function () {
  "use strict";
  const SU = window.SU, $ = SU.$, $$ = SU.$$;
  const reduce = SU.reduce, G = SU.hasGSAP && window.ScrollTrigger;
  const DATA = window.SU_SYLLABUS || { books: [], STATUS: {}, COLORS: {} };

  /* ---------------- course catalogue (from smartupedu.in) ---------------- */
  const BOARD = { kerala: "Kerala State", cbse: "CBSE" };
  const STREAM = { sci: "Science", com: "Commerce", hum: "Humanities" };
  const courses = [];
  let n = 1;
  [7, 8, 9, 10].forEach(c => ["kerala", "cbse"].forEach(b => courses.push({ id: n++, c, b })));
  // 09–14: Plus One (Kerala Sci/Com/Hum, then CBSE), 15–20: Plus Two
  [11, 12].forEach(c => ["kerala", "cbse"].forEach(b => ["sci", "com", "hum"].forEach(s => courses.push({ id: n++, c, b, s }))));
  courses.forEach(x => {
    x.uuid = "7c001a55-0000-4000-8000-" + String(x.id).padStart(12, "0");
    x.label = x.c <= 10 ? "Class " + x.c : (x.c === 11 ? "Plus One" : "Plus Two");
    x.desc = x.c <= 10
      ? `Class ${x.c} tuition for learners following the ${BOARD[x.b]} syllabus. Contact Smart Up to confirm subjects, batch timings and fees.`
      : `${x.label} (Class ${x.c}) ${STREAM[x.s]} tuition for learners following the ${BOARD[x.b]} syllabus. Contact Smart Up to confirm subject combinations, batch timings and fees.`;
    x.option = x.c <= 10 ? `${x.label} · ${BOARD[x.b]}` : `${x.label} · ${BOARD[x.b]} · ${STREAM[x.s]}`;
    const books = DATA.books.filter(k => k.b === x.b && k.c === x.c && (!x.s || k.s === x.s));
    x.subjects = books.map(k => k.sub);
    x.chapters = books.reduce((a, k) => a + k.parts.reduce((s, p) => s + p[1].length, 0), 0);
  });

  /* ---------------- segmented control pill ---------------- */
  function placePill(seg) {
    const pill = $(".seg__pill", seg), on = $("button.is-on", seg);
    if (!pill || !on) return;
    pill.style.width = on.offsetWidth + "px";
    pill.style.transform = `translateX(${on.offsetLeft - 5}px)`;
  }
  function bindSeg(seg, cb) {
    $$("button", seg).forEach(b => b.addEventListener("click", () => {
      $$("button", seg).forEach(x => { x.classList.toggle("is-on", x === b); x.setAttribute("aria-checked", x === b ? "true" : "false"); });
      placePill(seg); cb(b);
    }));
    placePill(seg);
    window.addEventListener("resize", () => placePill(seg));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placePill(seg));
  }

  /* ---------------- course finder ---------------- */
  const state = { board: "all", cls: "all" };
  const grid = $("#courseCards"), countEl = $("#finderCount");
  const arrow = '<svg width="16" height="16"><use href="#i-arrow"/></svg>';
  function renderCourses(animate) {
    const list = courses.filter(x =>
      (state.board === "all" || x.b === state.board) &&
      (state.cls === "all" || (state.cls === "7-10" ? x.c <= 10 : String(x.c) === state.cls)));
    grid.innerHTML = list.map(x => `
      <article class="ccard" data-id="${x.uuid}">
        <div class="ccard__top"><span class="ccard__no">${String(x.id).padStart(2, "0")} / 20</span><span class="tag tag--${x.b}">${BOARD[x.b]}</span></div>
        <h3>${x.label}${x.s ? ` <em>${STREAM[x.s]}</em>` : ""}</h3>
        <p>${x.desc}</p>
        <div class="ccard__subj">${x.subjects.map(s => `<span>${s}</span>`).join("")}</div>
        <div class="ccard__foot">
          <a href="syllabus.html?board=${x.b}&class=${x.c}${x.s ? "&stream=" + x.s : ""}" class="ccard__syl">${x.chapters} chapters · syllabus</a>
          <a href="#contact" data-enquire="${x.option}">Enquire ${arrow}</a>
        </div>
      </article>`).join("");
    countEl.textContent = `Showing ${list.length} course${list.length === 1 ? "" : "s"}`;
    SU.tilt(".ccard", 6, grid);
    if (animate && SU.hasGSAP && !reduce) gsap.from($$(".ccard", grid), { y: 30, opacity: 0, duration: 0.7, ease: "expo.out", stagger: 0.04, clearProps: "all" });
  }
  function setClass(v) {
    state.cls = v;
    $$("#classChips .chip-btn").forEach(b => { const on = b.dataset.class === v; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    renderCourses(true);
  }
  function setBoard(v) {
    state.board = v;
    const seg = $("#boardSeg");
    $$("button", seg).forEach(x => { const on = x.dataset.board === v; x.classList.toggle("is-on", on); x.setAttribute("aria-checked", on ? "true" : "false"); });
    placePill(seg); renderCourses(true);
  }
  if (grid) {
    renderCourses(false);
    bindSeg($("#boardSeg"), b => { state.board = b.dataset.board; renderCourses(true); });
    $$("#classChips .chip-btn").forEach(b => b.addEventListener("click", () => setClass(b.dataset.class)));
    $$("[data-filter-class]").forEach(a => a.addEventListener("click", () => { setBoard("all"); setClass(a.dataset.filterClass); }));
    $$("[data-filter-board]").forEach(a => a.addEventListener("click", () => { setClass("all"); setBoard(a.dataset.filterBoard); }));
  }

  /* enquire → prefill the form */
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-enquire]"); if (!a) return;
    const sel = $("#interest");
    if (sel) { sel.value = a.dataset.enquire; setTimeout(() => $("#name") && $("#name").focus({ preventScroll: true }), 900); SU.toast("“" + a.dataset.enquire + "” selected in the enquiry form"); }
  });

  /* ---------------- syllabus teaser ---------------- */
  const syl = { board: "kerala", cls: 10, idx: 0 };
  const tabs = $("#sylTabs"), list = $("#sylList"), meta = $("#sylMeta");
  function sylBooks() {
    // for Plus One/Two show the Science stream first, then the rest (dedupe by title)
    const seen = new Set();
    return DATA.books.filter(k => k.b === syl.board && k.c === syl.cls).filter(k => { if (seen.has(k.t)) return false; seen.add(k.t); return true; });
  }
  function renderSyl(animate) {
    if (!tabs) return;
    const books = sylBooks();
    if (syl.idx >= books.length) syl.idx = 0;
    tabs.innerHTML = books.map((k, i) => `<button type="button" role="tab" aria-selected="${i === syl.idx}" class="${i === syl.idx ? "is-on" : ""}" data-i="${i}">${k.t.replace(" (Botany & Zoology)", "")}</button>`).join("");
    const k = books[syl.idx];
    if (!k) { list.innerHTML = ""; meta.innerHTML = ""; return; }
    const st = DATA.STATUS[k.st] || {};
    meta.innerHTML = `<span class="badge ${st.cls === "ok" ? "badge--ok" : st.cls === "new" ? "" : "badge--chk"}">${st.label || ""}</span><span>${k.pub}</span>`;
    let i = 0;
    list.innerHTML = k.parts.map(([label, chs]) => (k.parts.length > 1 ? `<li class="part">${label}</li>` : "") + chs.map(c => `<li><b>${String(++i).padStart(2, "0")}</b><span>${c}</span></li>`).join("")).join("");
    list.scrollTop = 0;
    if (animate && SU.hasGSAP && !reduce) gsap.from($$("li", list), { x: -16, opacity: 0, duration: 0.5, ease: "power3.out", stagger: 0.025, clearProps: "all" });
  }
  if (tabs) {
    renderSyl(false);
    bindSeg($("#sylBoard"), b => { syl.board = b.dataset.board; syl.idx = 0; renderSyl(true); });
    $("#sylClass").addEventListener("change", e => { syl.cls = +e.target.value; syl.idx = 0; renderSyl(true); });
    tabs.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; syl.idx = +b.dataset.i; renderSyl(true); });
    tabs.addEventListener("keydown", e => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const n = $$("button", tabs).length; syl.idx = (syl.idx + (e.key === "ArrowRight" ? 1 : n - 1)) % n; renderSyl(true); $$("button", tabs)[syl.idx].focus();
    });
  }

  /* ---------------- counters ---------------- */
  const total = DATA.books.reduce((a, k) => a + k.parts.reduce((s, p) => s + p[1].length, 0), 0);
  const statCh = $("#statChapters");
  if (statCh) { statCh.dataset.count = total; statCh.innerHTML = total + "<small>+</small>"; }
  function runCounters() {
    $$("[data-count]").forEach(el => {
      const to = +el.dataset.count, suffix = el.id === "statChapters" ? "<small>+</small>" : "";
      if (reduce || !SU.hasGSAP) { el.innerHTML = to + suffix; return; }
      const o = { v: 0 };
      ScrollTrigger.create({ trigger: el, start: "top 90%", once: true, onEnter: () => gsap.to(o, { v: to, duration: 1.8, ease: "power3.out", onUpdate: () => (el.innerHTML = Math.round(o.v) + suffix) }) });
    });
  }

  /* ---------------- portal + approach card tilt ---------------- */
  SU.tilt(".pcard", 10);

  /* ---------------- enquiry form ---------------- */
  const form = $("#enquiry");
  if (form) {
    const toggle = $(".more-toggle", form), more = $("#moreFields");
    toggle.addEventListener("click", () => {
      const open = !more.classList.contains("is-open");
      more.classList.toggle("is-open", open); toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    const setErr = (id, bad) => { const f = $(id); if (f) f.classList.toggle("is-err", bad); return bad; };
    const phoneOK = v => { const d = v.replace(/[\s()-]/g, ""); return /^(\+?\d{10,15})$/.test(d); };
    const emailOK = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    form.addEventListener("submit", e => {
      e.preventDefault();
      const name = $("#name").value.trim(), phone = $("#phone").value.trim(), email = $("#email").value.trim();
      let bad = false;
      bad = setErr("#f-name", name.length < 2) || bad;
      bad = setErr("#f-phone", !phoneOK(phone)) || bad;
      bad = setErr("#f-email", !!email && !emailOK(email)) || bad;
      const hint = $("#contactHint");
      const noContact = !phone;
      hint.style.color = noContact ? "var(--danger)" : ""; hint.style.fontWeight = noContact ? "600" : "";
      bad = noContact || bad;
      const consent = $("#consent").checked;
      $("#f-consent").style.color = consent ? "" : "var(--danger)";
      bad = !consent || bad;
      if (bad) { const first = $(".is-err input", form) || (noContact ? $("#phone") : !consent ? $("#consent") : null); first && first.focus(); return; }
      // hand the enquiry to the Smart Up portal (demo: same-device inbox; production: POST to the server)
      const lead = {
        id: "ld_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), source: "Website enquiry form",
        name, phone: phone.replace(/[^\d+]/g, ""), email, interest: $("#interest").value, question: $("#question").value.trim().slice(0, 1000),
        studentName: $("#sname").value.trim(), dob: $("#dob").value, school: $("#school").value.trim()
      };
      try {
        const box = JSON.parse(localStorage.getItem("su-leads-inbox") || "[]");
        box.push(lead); localStorage.setItem("su-leads-inbox", JSON.stringify(box.slice(-200)));
        if ("BroadcastChannel" in window) { const bc = new BroadcastChannel("smartup-portal"); bc.postMessage({ type: "lead" }); bc.close(); }
      } catch (err) { /* storage unavailable: the thank-you message still shows */ }
      const ok = $("#formOkText"); if (ok) ok.textContent = `Your enquiry has reached the Smart Up team. We'll call you on ${phone} soon.`;
      form.classList.add("is-sent");
      SU.toast("Enquiry sent to the Smart Up team.");
    });
    ["#name", "#phone", "#email"].forEach(id => $(id).addEventListener("input", e => e.target.closest(".field").classList.remove("is-err")));
    $("#formAgain").addEventListener("click", () => { form.reset(); form.classList.remove("is-sent"); });
  }
  const priv = $("#privacyLink");
  if (priv) priv.addEventListener("click", e => { e.preventDefault(); SU.toast("This site sets no tracking cookies. Only your theme choice is saved on this device."); });

  /* ---------------- motion ---------------- */
  function heroIntro() {
    if (reduce || !SU.hasGSAP) return;
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    tl.from(".hero h1 .line > span", { yPercent: 115, duration: 1.3, stagger: 0.09 })
      .from("[data-hero]", { y: 30, opacity: 0, duration: 1.1, stagger: 0.08 }, "-=1.0")
      .from("[data-hero-art] .frame", { rotateY: -24, rotateX: 8, y: 60, opacity: 0, duration: 1.6 }, "-=1.3")
      .from(".chip", { scale: 0.6, opacity: 0, duration: 0.9, stagger: 0.12, ease: "back.out(1.7)" }, "-=1.0")
      .from(".hdr__bar", { y: -30, opacity: 0, duration: 1 }, 0);
  }

  function heroParallax() {
    const hero = $(".hero"), frame = $("#frame"), img = $(".frame__card img");
    if (!hero || !frame || reduce) return;
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      let tx = 0, ty = 0, cx = 0, cy = 0;
      hero.addEventListener("pointermove", e => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; });
      hero.addEventListener("pointerleave", () => { tx = ty = 0; });
      (function loop() {
        cx += (tx - cx) * 0.07; cy += (ty - cy) * 0.07;
        frame.style.transform = `rotateY(${cx * 14}deg) rotateX(${-cy * 10}deg)`;
        if (img) img.style.translate = `${-cx * 18}px ${-cy * 18}px`;
        $$(".chip", frame).forEach((c, i) => (c.style.translate = `${cx * (24 + i * 10)}px ${cy * (20 + i * 8)}px`));
        requestAnimationFrame(loop);
      })();
    }
    if (G) {
      gsap.to(".frame__card img", { yPercent: 8, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
      gsap.to(".hero__copy", { y: -80, opacity: 0.2, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
      gsap.to(".hero__art", { y: 60, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
    }
  }

  function scrollScenes() {
    if (!G || reduce) return;
    const mm = gsap.matchMedia();
    // pinned horizontal scroll for the approach cards (desktop/tablet)
    mm.add("(min-width: 900px)", () => {
      const track = $("#hscroll"); if (!track) return;
      const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
      const tween = gsap.to(track, {
        x: () => -dist(), ease: "none",
        scrollTrigger: { trigger: ".hscroll-wrap", start: "center center", end: () => "+=" + dist(), pin: "#approach", pinSpacing: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1 }
      });
      $$(".acard", track).forEach(card => {
        gsap.from(card, { rotateY: 18, z: -80, opacity: 0.4, transformPerspective: 900, ease: "none",
          scrollTrigger: { trigger: card, containerAnimation: tween, start: "left 100%", end: "left 55%", scrub: true } });
      });
    });
    // journey progress line
    const line = $(".journey__line i");
    if (line) gsap.to(line, { scaleY: 1, ease: "none", scrollTrigger: { trigger: "#journeyList", start: "top 70%", end: "bottom 60%", scrub: true } });
    // footer outline word slide
    gsap.from(".ftr__big", { xPercent: -12, ease: "none", scrollTrigger: { trigger: ".ftr", start: "top bottom", end: "bottom bottom", scrub: true } });
    // marquee speed reacts to scroll velocity
    const track = $(".marquee__track");
    // Only on mouse/trackpad: ease the playback rate (keeps the current position — no jumps).
    // On phones the strip runs at a constant speed on the compositor, so it never shivers while scrolling.
    const anim = track && track.getAnimations ? track.getAnimations()[0] : null;
    if (anim && matchMedia("(hover: hover) and (pointer: fine)").matches) {
      let target = 1, rate = 1;
      ScrollTrigger.create({ onUpdate: self => { target = Math.min(2.5, 1 + Math.abs(self.getVelocity()) / 1800); } });
      gsap.ticker.add(() => { target += (1 - target) * 0.04; const r = rate + (target - rate) * 0.08; if (Math.abs(r - rate) > 0.002) { rate = r; anim.playbackRate = rate; } });
    }
  }

  SU.ready.then(() => {
    heroIntro(); heroParallax(); scrollScenes(); runCounters();
    SU.magnetic();
    $$(".seg").forEach(placePill);
    if (G) ScrollTrigger.refresh();
    if (location.hash && document.getElementById(location.hash.slice(1))) setTimeout(() => SU.scrollTo(location.hash), 300);
  });
})();
