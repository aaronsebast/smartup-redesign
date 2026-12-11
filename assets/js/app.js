/* ============================================================
   Smart Up — Redesign Concept · interactions & animation
   Vanilla JS, no dependencies. Respects reduced-motion.
   ============================================================ */
(function () {
  "use strict";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* ---------- Theme ---------- */
  const root = document.documentElement;
  const saved = (function(){ try { return localStorage.getItem("su-theme"); } catch(e){ return null; } })();
  if (saved) root.setAttribute("data-theme", saved);
  const themeToggle = $("#themeToggle");
  if (themeToggle) themeToggle.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("su-theme", next); } catch(e){}
  });

  /* ---------- Header + scroll progress ---------- */
  const header = $("#siteHeader");
  const progress = $("#scrollProgress");
  const onScroll = () => {
    const y = window.scrollY || 0;
    if (header) header.classList.toggle("is-scrolled", y > 8);
    if (progress) {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = "scaleX(" + (h > 0 ? y / h : 0) + ")";
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile drawer ---------- */
  const drawer = $("#drawer"), menuBtn = $("#menuBtn");
  const toggleDrawer = (open) => drawer && drawer.classList.toggle("is-open", open);
  if (menuBtn) menuBtn.addEventListener("click", () => toggleDrawer(true));
  if (drawer) drawer.addEventListener("click", (e) => {
    if (e.target === drawer || e.target.tagName === "A") toggleDrawer(false);
  });

  /* ---------- Reveal on scroll ---------- */
  const revealEls = $$("[data-reveal], [data-reveal-stagger]");
  if (reduced || !("IntersectionObserver" in window)) {
    revealEls.forEach(el => el.classList.add("is-in"));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        if (el.hasAttribute("data-reveal-stagger")) {
          $$(":scope > *", el).forEach((child, i) => {
            child.style.transitionDelay = (i * 80) + "ms";
          });
        }
        el.classList.add("is-in");
        io.unobserve(el);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    revealEls.forEach(el => io.observe(el));
  }

  /* ---------- Count-up stats ---------- */
  const counters = $$("[data-count]");
  const runCount = (el) => {
    const target = parseFloat(el.getAttribute("data-count"));
    const prefix = el.getAttribute("data-prefix") || "";
    const suffix = el.getAttribute("data-suffix") || "";
    if (reduced) { el.textContent = prefix + target + suffix; return; }
    const dur = 1200; const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = prefix + Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if ("IntersectionObserver" in window) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { runCount(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.6 });
    counters.forEach(c => cio.observe(c));
  } else counters.forEach(runCount);

  /* ---------- Courses data (mirrors the live site's catalogue) ---------- */
  const SUBJECTS = {
    junior: "Contact Smart Up to confirm subjects, batch timings and fees.",
  };
  const courses = [];
  const boards = [
    { key: "kerala", label: "Kerala State", cls: "tag--kerala" },
    { key: "cbse", label: "CBSE", cls: "tag--cbse" },
  ];
  const levels = [
    { f: "7", name: "Class 7" }, { f: "8", name: "Class 8" },
    { f: "9", name: "Class 9" }, { f: "10", name: "Class 10" },
  ];
  levels.forEach(l => boards.forEach(b => courses.push({
    filter: l.f, level: l.name, board: b.label, boardCls: b.cls,
    desc: `${l.name} tuition for learners following the ${b.label} syllabus. Contact Smart Up to confirm subjects, batch timings and fees.`,
  })));
  const streams = ["Science", "Commerce", "Humanities"];
  [["plusone", "Plus One"], ["plustwo", "Plus Two"]].forEach(([f, name]) =>
    boards.forEach(b => streams.forEach(s => courses.push({
      filter: f, level: name, board: `${b.label} · ${s}`, boardCls: b.cls, stream: s,
      desc: `${name} ${s} for learners following the ${b.label} syllabus. Contact Smart Up to confirm subjects, batch timings and fees.`,
    })))
  );

  const grid = $("#courseGrid");
  let activeFilter = "all";
  let expanded = false;
  const COLLAPSED = 6;

  const arrow = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  function render() {
    if (!grid) return;
    const list = courses.filter(c => activeFilter === "all" || c.filter === activeFilter);
    const shown = (activeFilter === "all" && !expanded) ? list.slice(0, COLLAPSED) : list;
    grid.innerHTML = shown.map((c, i) => `
      <article class="course" data-tilt>
        <div class="course__num">Explore / ${String(i + 1).padStart(2, "0")}</div>
        <div class="course__tags"><span class="tag ${c.boardCls}">${c.board}</span></div>
        <h3>${c.level}</h3>
        <p>${c.desc}</p>
        <div class="course__foot">
          <span class="lessons">Ask about subjects &amp; batches</span>
          <a class="course__link" href="#contact">View details ${arrow}</a>
        </div>
      </article>`).join("");
    // re-init tilt + reveal for freshly added cards
    initTilt(grid);
    $$(".course", grid).forEach((el, i) => {
      el.style.opacity = 0; el.style.transform = "translateY(20px)";
      requestAnimationFrame(() => {
        el.style.transition = "opacity .5s var(--ease-out), transform .5s var(--ease-out)";
        el.style.transitionDelay = (i * 45) + "ms";
        el.style.opacity = 1; el.style.transform = "none";
      });
    });
    const more = $("#showMore");
    if (more) more.style.display = (activeFilter === "all" && list.length > COLLAPSED && !expanded) ? "inline-flex" : "none";
  }

  $$("#courseFilter .chip").forEach(chip => chip.addEventListener("click", () => {
    $$("#courseFilter .chip").forEach(c => c.classList.remove("is-active"));
    chip.classList.add("is-active");
    activeFilter = chip.getAttribute("data-filter");
    expanded = false;
    render();
  }));
  const showMore = $("#showMore");
  if (showMore) showMore.addEventListener("click", () => { expanded = true; render(); });
  render();

  /* ---------- Pointer-tracked glow + subtle tilt ---------- */
  function initTilt(scope) {
    if (reduced) return;
    $$("[data-tilt]", scope || document).forEach(el => {
      if (el._tilt) return; el._tilt = true;
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", (px * 100) + "%");
        el.style.setProperty("--my", (py * 100) + "%");
        if (el.classList.contains("course") || el.classList.contains("hero__card") || el.classList.contains("mini-portal")) {
          const rx = (0.5 - py) * 6, ry = (px - 0.5) * 6;
          el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
        }
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }
  initTilt(document);

  /* ---------- Headline word reveal ---------- */
  const splitEl = $("[data-split]");
  if (splitEl && !reduced) {
    const html = splitEl.innerHTML;
    // wrap top-level text words while keeping the .accent span
    const tmp = document.createElement("div"); tmp.innerHTML = html;
    const frag = document.createDocumentFragment();
    let idx = 0;
    const wrapText = (text, target) => {
      text.split(/(\s+)/).forEach(tok => {
        if (/^\s+$/.test(tok)) { target.appendChild(document.createTextNode(tok)); return; }
        if (!tok) return;
        const span = document.createElement("span");
        span.textContent = tok;
        span.style.display = "inline-block";
        span.style.opacity = 0; span.style.transform = "translateY(0.5em)";
        span.style.transition = "opacity .5s var(--ease-out), transform .5s var(--ease-out)";
        span.style.transitionDelay = (idx++ * 55) + "ms";
        target.appendChild(span);
        requestAnimationFrame(() => requestAnimationFrame(() => { span.style.opacity = 1; span.style.transform = "none"; }));
      });
    };
    Array.from(tmp.childNodes).forEach(node => {
      if (node.nodeType === 3) wrapText(node.textContent, frag);
      else if (node.nodeType === 1 && node.classList.contains("accent")) {
        const outer = document.createElement("span"); outer.className = "accent"; outer.style.display="inline";
        wrapText(node.textContent, outer);
        frag.appendChild(outer);
      } else frag.appendChild(node.cloneNode(true));
    });
    splitEl.innerHTML = ""; splitEl.appendChild(frag);
  }

  /* ---------- Enquiry form (demo only) ---------- */
  const form = $("#enquiryForm");
  if (form) form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.querySelector('[name="name"]');
    if (!name.value.trim()) { name.focus(); name.style.borderColor = "var(--color-danger)"; return; }
    form.classList.add("is-sent");
    form.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  });

  /* ---------- Duplicate trust marquee for seamless loop ---------- */
  const track = $("#trustTrack");
  if (track && !reduced) track.innerHTML += track.innerHTML;

  /* ---------- Smooth anchor + close drawer ---------- */
  $$('a[href^="#"]').forEach(a => a.addEventListener("click", (e) => {
    const id = a.getAttribute("href");
    if (id.length > 1) {
      const t = document.querySelector(id);
      if (t) { e.preventDefault(); t.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); toggleDrawer(false); }
    }
  }));
})();
