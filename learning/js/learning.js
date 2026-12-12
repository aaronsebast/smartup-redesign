/* Smart Up Learning — motion, courses and the enquiry hand-off to the Smart Up portal. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  var G = !reduce && window.gsap ? window.gsap : null;
  if (G && window.ScrollTrigger) G.registerPlugin(window.ScrollTrigger);

  function toast(t) { var el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove("on"); }, 3200); }

  /* ---------------- courses (from the Smart Up course list) ---------------- */
  var COURSES = {
    kerala: [
      { no: "7", t: "Class 7", tag: "Kerala State", d: "Strong basics in every subject, taught from the revised SCERT textbooks.", s: ["Maths", "Basic Science", "Social Science", "English"] },
      { no: "8", t: "Class 8", tag: "Kerala State", d: "Build habits and concepts for high school, chapter by chapter.", s: ["Maths", "Basic Science", "Social Science", "English"] },
      { no: "9", t: "Class 9", tag: "Kerala State", d: "Deeper concepts and regular tests to prepare for the SSLC year.", s: ["Maths", "Physics", "Chemistry", "Biology", "Social Science"] },
      { no: "10", t: "Class 10 · SSLC", tag: "Board year", d: "Full syllabus, model exams and revision for the SSLC board exam.", s: ["Maths", "Physics", "Chemistry", "Biology", "Social Science"] },
      { no: "11", t: "Plus One", tag: "Higher secondary", d: "A strong start to higher secondary in your chosen stream.", s: ["Science", "Commerce", "Humanities"] },
      { no: "12", t: "Plus Two", tag: "Board year", d: "Board-year focus with full-syllabus tests in every stream.", s: ["Science", "Commerce", "Humanities"] }
    ],
    cbse: [
      { no: "7", t: "Class 7", tag: "CBSE", d: "Clear foundations from the latest NCERT books.", s: ["Maths", "Science", "Social Science", "English"] },
      { no: "8", t: "Class 8", tag: "CBSE", d: "Concepts and practice that make Class 9 easier.", s: ["Maths", "Science", "Social Science", "English"] },
      { no: "9", t: "Class 9", tag: "CBSE", d: "Regular tests and analysis ahead of the board year.", s: ["Maths", "Science", "Social Science", "English"] },
      { no: "10", t: "Class 10", tag: "Board year", d: "Full syllabus, sample papers and revision for the CBSE board exam.", s: ["Maths", "Science", "Social Science", "English"] },
      { no: "11", t: "Class 11", tag: "Senior secondary", d: "Start senior secondary strong in your chosen stream.", s: ["Science", "Commerce", "Humanities"] },
      { no: "12", t: "Class 12", tag: "Board year", d: "Board-year focus with full-syllabus tests in every stream.", s: ["Science", "Commerce", "Humanities"] }
    ]
  };
  var board = "kerala";
  function drawCourses(animate) {
    var list = $("#courseList");
    list.innerHTML = COURSES[board].map(function (c) {
      return '<article class="course"><span class="course__no" aria-hidden="true">' + c.no + '</span><span class="course__tag">' + c.tag + '</span><h3>' + c.t + '</h3><p>' + c.d + '</p><div class="course__chips">' + c.s.map(function (x) { return "<span>" + x + "</span>"; }).join("") + '</div><a class="course__go" href="#enquire" data-cls="' + clsName(c) + '" data-board="' + (board === "kerala" ? "Kerala State" : "CBSE") + '">Ask about ' + c.t.split(" ·")[0] + ' <svg width="16" height="16"><use href="#i-arrow"/></svg></a></article>';
    }).join("");
    $$(".course", list).forEach(tilt);
    $$(".course__go", list).forEach(function (a) { a.addEventListener("click", function () { $("#eClass").value = a.dataset.cls; $("#eBoard").value = a.dataset.board; }); });
    if (animate && G) G.from($$(".course", list), { y: 30, opacity: 0, rotateX: -12, duration: .7, stagger: .06, ease: "power3.out" });
  }
  function clsName(c) { return c.no === "11" ? "Plus One" : c.no === "12" ? "Plus Two" : "Class " + c.no; }
  function seg() {
    var s = $(".seg"), pill = $(".seg__pill"), on = $('.seg [aria-selected="true"]');
    pill.style.width = on.offsetWidth + "px"; pill.style.transform = "translateX(" + (on.offsetLeft - 5) + "px)";
    $$(".seg button").forEach(function (b) {
      b.onclick = function () {
        if (b.dataset.board === board) return;
        board = b.dataset.board;
        $$(".seg button").forEach(function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); });
        pill.style.width = b.offsetWidth + "px"; pill.style.transform = "translateX(" + (b.offsetLeft - 5) + "px)";
        drawCourses(true);
      };
    });
    addEventListener("resize", function () { var o = $('.seg [aria-selected="true"]'); pill.style.width = o.offsetWidth + "px"; pill.style.transform = "translateX(" + (o.offsetLeft - 5) + "px)"; });
  }

  /* ---------------- small interactions ---------------- */
  function tilt(el) {
    if (!fine || reduce) return;
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      el.style.transform = "rotateY(" + (x * 10).toFixed(2) + "deg) rotateX(" + (-y * 10).toFixed(2) + "deg) translateZ(0)";
    });
    el.addEventListener("pointerleave", function () { el.style.transition = "transform .6s cubic-bezier(.2,.8,.2,1), box-shadow .4s"; el.style.transform = ""; setTimeout(function () { el.style.transition = ""; }, 600); });
  }
  function spotlight() {
    $$(".card, .btn").forEach(function (el) {
      el.addEventListener("pointermove", function (e) { var r = el.getBoundingClientRect(); el.style.setProperty("--mx", (e.clientX - r.left) + "px"); el.style.setProperty("--my", (e.clientY - r.top) + "px"); });
    });
  }
  function magnetic() {
    if (!fine || reduce) return;
    $$("[data-magnetic]").forEach(function (el) {
      el.addEventListener("pointermove", function (e) { var r = el.getBoundingClientRect(); el.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * .18).toFixed(1) + "px," + ((e.clientY - r.top - r.height / 2) * .28).toFixed(1) + "px)"; });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }
  function glow() {
    var g = $(".cursor-glow"); if (!fine || reduce) { g.remove(); return; }
    var x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
    addEventListener("pointermove", function (e) { x = e.clientX; y = e.clientY; }, { passive: true });
    (function loop() { cx += (x - cx) * .12; cy += (y - cy) * .12; g.style.transform = "translate(" + (cx - 210) + "px," + (cy - 210) + "px)"; requestAnimationFrame(loop); })();
  }
  function heroParallax() {
    if (!fine || reduce) return;
    var art = $(".hero__art"), orb = $(".orb"), fl = $$(".float");
    $(".hero").addEventListener("pointermove", function (e) {
      var x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      orb.style.transform = "translate(" + (x * 18) + "px," + (y * 14) + "px)";
      fl.forEach(function (f, i) { f.style.translate = (x * (i ? -34 : 30)) + "px " + (y * (i ? -24 : 26)) + "px"; });
    });
  }

  /* ---------------- text splitting + reveals ---------------- */
  function split() {
    $$(".split").forEach(function (h) {
      var out = "";
      [].slice.call(h.childNodes).forEach(function (n) {
        if (n.nodeType === 3) out += n.textContent.split(/(\s+)/).map(function (w) { return /^\s+$/.test(w) || !w ? w : '<span class="w"><span>' + w + "</span></span>"; }).join("");
        else out += '<span class="w"><span>' + n.outerHTML + "</span></span>";
      });
      h.innerHTML = out;
    });
  }
  function reveals() {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var sibs = $$("[data-r]", e.target.parentNode).filter(function (x) { return !x.classList.contains("is-in"); });
        var i = Math.max(0, sibs.indexOf(e.target));
        e.target.style.transitionDelay = Math.min(i, 6) * 70 + "ms";
        e.target.classList.add("is-in"); io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: .12 });
    $$("[data-r]").forEach(function (el) { io.observe(el); });
    if (G) {
      $$(".split").forEach(function (h) {
        G.from($$(".w > span", h), { yPercent: 110, duration: 1, stagger: .05, ease: "expo.out", scrollTrigger: { trigger: h, start: "top 85%" } });
      });
    }
  }
  function counters() {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; io.unobserve(e.target);
        var el = e.target, to = +el.dataset.count, t0 = performance.now(), d = 1400;
        if (reduce) return;
        (function step(t) { var k = Math.min(1, (t - t0) / d), v = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * v); if (k < 1) requestAnimationFrame(step); })(t0);
      });
    }, { threshold: .6 });
    $$("[data-count]").forEach(function (el) { io.observe(el); });
  }
  function dash() {
    var d = $(".dash"); if (!d) return;
    new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { d.classList.add("is-on"); o.disconnect(); } }, { threshold: .35 }).observe(d);
  }
  function flowLine() {
    var p = $(".flow__line path"); if (!p) return;
    if (G && window.ScrollTrigger) G.to(p, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: ".flow__track", start: "top 75%", end: "bottom 60%", scrub: .6 } });
    else p.style.strokeDashoffset = 0;
  }

  /* ---------------- nav, progress, drawer ---------------- */
  function nav() {
    var n = $("#nav"), bar = $(".progress"), cta = $(".mcta"), last = 0;
    function on() {
      var y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
      n.classList.toggle("is-scrolled", y > 20);
      n.classList.toggle("is-hidden", y > 400 && y > last && !document.body.classList.contains("menu-open"));
      last = y;
      bar.style.transform = "scaleX(" + (h > 0 ? y / h : 0) + ")";
      var enq = $("#enquire").getBoundingClientRect();
      cta.classList.toggle("is-on", y > innerHeight * .7 && !(enq.top < innerHeight && enq.bottom > 0));
    }
    addEventListener("scroll", on, { passive: true }); on();
    var links = $$(".nav__links a");
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id); }); }); }, { rootMargin: "-45% 0px -50% 0px" });
    ["why", "courses", "flow", "parents", "faq"].forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
    var btn = $(".nav__menu"), dr = $("#drawer");
    function close() { dr.hidden = true; document.body.classList.remove("menu-open"); btn.setAttribute("aria-expanded", "false"); btn.innerHTML = '<svg width="22" height="22"><use href="#i-menu"/></svg>'; if (window.__lenis) window.__lenis.start(); }
    btn.addEventListener("click", function () {
      if (!dr.hidden) return close();
      dr.hidden = false; document.body.classList.add("menu-open"); btn.setAttribute("aria-expanded", "true"); btn.innerHTML = '<svg width="22" height="22"><use href="#i-x"/></svg>';
      if (window.__lenis) window.__lenis.stop();
      if (G) G.from($$("#drawer a"), { x: 30, opacity: 0, duration: .5, stagger: .04, ease: "power3.out" });
    });
    $$("#drawer a").forEach(function (a) { a.addEventListener("click", close); });
    addEventListener("keydown", function (e) { if (e.key === "Escape" && !dr.hidden) close(); });
  }
  function smooth() {
    if (reduce || !fine || !window.Lenis) return;
    var l = new window.Lenis({ lerp: .1, smoothWheel: true });
    window.__lenis = l;
    if (G && window.ScrollTrigger) { l.on("scroll", window.ScrollTrigger.update); G.ticker.add(function (t) { l.raf(t * 1000); }); G.ticker.lagSmoothing(0); }
    else (function raf(t) { l.raf(t); requestAnimationFrame(raf); })(0);
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener("click", function (e) { var id = a.getAttribute("href"); if (id.length < 2) return; var t = document.querySelector(id); if (!t) return; e.preventDefault(); l.scrollTo(t, { offset: -90, duration: 1.3 }); history.replaceState(null, "", id); });
    });
  }

  /* ---------------- boot: the owl wakes up ---------------- */
  function boot(done) {
    var b = $(".boot");
    var seen = false; try { seen = sessionStorage.getItem("sul-boot") === "1"; sessionStorage.setItem("sul-boot", "1"); } catch (e) { /* private mode */ }
    if (reduce || seen) { b.classList.add("is-skip"); done(); return; }
    var owl = $(".boot__owl"); owl.setAttribute("data-owl-sleep", "");
    document.documentElement.style.overflow = "hidden";
    setTimeout(function () { owl.removeAttribute("data-owl-sleep"); }, 650);
    setTimeout(function () { b.classList.add("is-done"); document.documentElement.style.overflow = ""; done(); }, 1500);
    setTimeout(function () { b.remove(); }, 2700);
  }
  function heroIntro() {
    if (!G) return;
    var tl = G.timeline({ defaults: { ease: "expo.out" } });
    tl.from(".hero__t .ln > span", { yPercent: 115, duration: 1.3, stagger: .1 })
      .from(".hero [data-in]", { y: 26, opacity: 0, duration: 1, stagger: .08 }, "-=1")
      .from(".orb", { scale: .7, opacity: 0, duration: 1.4, ease: "back.out(1.4)" }, "-=1.2")
      .from(".float", { scale: .6, opacity: 0, duration: .8, stagger: .15, ease: "back.out(2)" }, "-=.8")
      .from(".nav__bar", { y: -30, opacity: 0, duration: .9 }, 0);
  }

  /* ---------------- enquiry → Smart Up portal (marketing) ---------------- */
  function form() {
    var f = $("#enqForm");
    function bad(id, on) { $(id).closest(".fld").classList.toggle("is-err", on); }
    ["#eName", "#ePhone"].forEach(function (id) { $(id).addEventListener("input", function () { bad(id, false); }); });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = $("#eName").value.trim(), phone = $("#ePhone").value.trim(), digits = phone.replace(/\D/g, "");
      var okN = name.length >= 2, okP = digits.length >= 10 && digits.length <= 13;
      bad("#eName", !okN); bad("#ePhone", !okP);
      var err = $("#eErr");
      if (!okN || !okP) { err.hidden = true; ($(okN ? "#ePhone" : "#eName")).focus(); return; }
      if (!$("#eOk").checked) { err.textContent = "Please tick the box so we can contact you."; err.hidden = false; return; }
      err.hidden = true;
      var cls = $("#eClass").value, brd = $("#eBoard").value;
      var lead = {
        id: "ld_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), source: "Smart Up Learning website",
        name: name.slice(0, 80), phone: phone.replace(/[^\d+]/g, ""), email: "",
        interest: [cls, brd].filter(Boolean).join(" · ") || "Help me choose", question: $("#eMsg").value.trim().slice(0, 800),
        studentName: "", dob: "", school: ""
      };
      try {
        var box = JSON.parse(localStorage.getItem("su-leads-inbox") || "[]");
        box.push(lead); localStorage.setItem("su-leads-inbox", JSON.stringify(box.slice(-200)));
        if ("BroadcastChannel" in window) { var bc = new BroadcastChannel("smartup-portal"); bc.postMessage({ type: "lead" }); bc.close(); }
      } catch (ex) { /* storage blocked: the thank-you still shows */ }
      $("#eDone").textContent = "Thanks, " + name.split(" ")[0] + "! Your request has reached the Smart Up team. We’ll call you on " + phone + " soon.";
      f.classList.add("is-sent");
      var owl = $(".form__owl svg"); if (owl) { owl.classList.remove("is-hop"); void owl.getBoundingClientRect(); owl.classList.add("is-hop"); }
      toast("Sent to the Smart Up team.");
    });
    $("#eAgain").addEventListener("click", function () { f.reset(); f.classList.remove("is-sent"); $("#eName").focus(); });
    $$('[data-interest]').forEach(function (a) { a.addEventListener("click", function () { $("#eClass").value = ""; $("#eBoard").value = ""; }); });
  }

  function start() {
    $("#yr").textContent = new Date().getFullYear();
    split(); drawCourses(false); seg(); spotlight(); magnetic(); glow(); heroParallax(); nav(); smooth(); form(); counters(); dash();
    boot(function () { heroIntro(); reveals(); flowLine(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
