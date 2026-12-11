/* =====================================================================
   Smart Up — syllabus explorer (board / class / stream / search).
   State is kept in the URL so a link opens the same view.
   ===================================================================== */
(function () {
  "use strict";
  const SU = window.SU, $ = SU.$, $$ = SU.$$;
  const D = window.SU_SYLLABUS;
  if (!D) return;
  const BOARD = { kerala: "Kerala SCERT", cbse: "CBSE · NCERT" };
  const STREAM = { sci: "Science", com: "Commerce", hum: "Humanities" };
  const clsName = c => (c <= 10 ? "Class " + c : c === 11 ? "Plus One (Class 11)" : "Plus Two (Class 12)");
  const count = k => k.parts.reduce((s, p) => s + p[1].length, 0);
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

  const qs = new URLSearchParams(location.search);
  const st = {
    board: qs.get("board") === "cbse" ? "cbse" : "kerala",
    cls: [7, 8, 9, 10, 11, 12].includes(+qs.get("class")) ? +qs.get("class") : 10,
    stream: ["sci", "com", "hum"].includes(qs.get("stream")) ? qs.get("stream") : "all",
    q: (qs.get("q") || "").slice(0, 60)
  };

  $("#kBooks").textContent = D.books.length;
  $("#kChapters").textContent = D.books.reduce((a, k) => a + count(k), 0);

  const grid = $("#sxGrid");
  let allOpen = false;

  function sync() {
    const p = new URLSearchParams();
    p.set("board", st.board); p.set("class", st.cls);
    if (st.cls >= 11 && st.stream !== "all") p.set("stream", st.stream);
    if (st.q) p.set("q", st.q);
    history.replaceState(null, "", "?" + p.toString());
  }

  function hl(text, re) { return re ? esc(text).replace(re, m => `<mark>${m}</mark>`) : esc(text); }

  function bookHTML(k, re, open, showWhere) {
    const s = D.STATUS[k.st] || { label: "", cls: "" };
    const color = D.COLORS[k.sub] || "#5f2ea8";
    let i = 0;
    const items = k.parts.map(([label, chs]) => {
      const lis = chs.map(c => { i++; if (re && !new RegExp(re.source, "i").test(c) && !k._titleHit) return ""; return `<li><b>${String(i).padStart(2, "0")}</b><span>${hl(c, re)}</span></li>`; }).join("");
      return lis ? (k.parts.length > 1 ? `<li class="part">${esc(label)}</li>` : "") + lis : "";
    }).join("");
    const initials = k.sub.replace(/[^A-Za-z ]/g, "").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase() || "SU";
    const where = showWhere ? `${BOARD[k.b]} · ${clsName(k.c)}${k.s ? " · " + STREAM[k.s] : ""}` : (k.s ? STREAM[k.s] + " · " : "") + esc(k.pub);
    return `<article class="book${open ? " is-open" : ""}" data-r="fade">
      <button type="button" class="book__head" aria-expanded="${open}">
        <span class="book__ic" style="background:${color}">${initials}</span>
        <span class="book__t"><b>${esc(k.t)}</b><span>${where}</span></span>
        <span class="book__count">${count(k)} ch</span>
        <svg class="book__chev" width="18" height="18" aria-hidden="true"><use href="#i-chev"/></svg>
      </button>
      <div class="book__body"><div>
        <div class="book__meta"><span class="bmeta${s.cls ? " bmeta--" + s.cls : ""}">${s.label}</span>${showWhere ? `<span class="bmeta">${esc(k.pub)}</span>` : ""}</div>
        <ol>${items}</ol>
      </div></div>
    </article>`;
  }

  function render() {
    const q = st.q.trim();
    let books, title, eyebrow, re = null;
    if (q.length >= 2) {
      re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      const reT = new RegExp(re.source, "i");
      D.books.forEach(k => { k._titleHit = reT.test(k.t) || reT.test(k.sub); });
      books = D.books.filter(k => k._titleHit || k.parts.some(p => p[1].some(c => reT.test(c))));
      // de-duplicate identical NCERT books shared across streams
      const seen = new Set();
      books = books.filter(k => { const key = k.b + k.c + k.t; if (seen.has(key)) return false; seen.add(key); return true; });
      eyebrow = "Search results"; title = `“${esc(q)}”`;
    } else {
      books = D.books.filter(k => k.b === st.board && k.c === st.cls && (st.cls < 11 || st.stream === "all" || k.s === st.stream));
      if (st.cls >= 11 && st.stream === "all") {
        const seen = new Set();
        books = books.filter(k => { if (seen.has(k.t)) return false; seen.add(k.t); return true; });
      }
      eyebrow = BOARD[st.board] + (st.cls >= 11 && st.stream !== "all" ? " · " + STREAM[st.stream] : "");
      title = clsName(st.cls);
    }
    $("#sxEyebrow").textContent = eyebrow;
    $("#sxTitle").innerHTML = title;
    const reC = re ? new RegExp(re.source, "i") : null;
    const total = books.reduce((a, k) => a + (reC && !k._titleHit ? k.parts.reduce((s, p) => s + p[1].filter(c => reC.test(c)).length, 0) : count(k)), 0);
    $("#sxCount").textContent = books.length
      ? `${books.length} textbook${books.length === 1 ? "" : "s"} · ${total} ${reC ? "matching " : ""}chapter${total === 1 ? "" : "s"}`
      : "";
    grid.innerHTML = books.length
      ? books.map((k, i) => bookHTML(k, re, !!re || allOpen || i < 2, !!re)).join("")
      : `<div class="sx__empty" style="grid-column:1/-1">No chapters match “${esc(q)}”. Try a shorter word, like “cell” or “motion”.</div>`;
    $("#sxStreamBox").hidden = st.cls < 11 || !!re;
    $("#sxToggle").textContent = allOpen ? "Collapse all" : "Expand all";
    SU.reveal(grid);
    sync();
  }

  grid.addEventListener("click", e => {
    const h = e.target.closest(".book__head"); if (!h) return;
    const b = h.parentElement; const open = !b.classList.contains("is-open");
    b.classList.toggle("is-open", open); h.setAttribute("aria-expanded", open);
    setTimeout(() => window.ScrollTrigger && ScrollTrigger.refresh(), 550);
  });

  /* controls */
  const seg = $("#sxBoard");
  function placePill() {
    const pill = $(".seg__pill", seg), on = $("button.is-on", seg);
    pill.style.width = on.offsetWidth + "px"; pill.style.transform = `translateX(${on.offsetLeft - 5}px)`;
  }
  function setBoard(b) {
    st.board = b;
    $$("button", seg).forEach(x => { const on = x.dataset.board === b; x.classList.toggle("is-on", on); x.setAttribute("aria-checked", on); });
    placePill();
  }
  $$("button", seg).forEach(b => b.addEventListener("click", () => { setBoard(b.dataset.board); clearQ(); render(); }));
  window.addEventListener("resize", placePill);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placePill);

  function setClass(c) { st.cls = c; $$("#sxClasses button").forEach(b => { const on = +b.dataset.class === c; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on); }); }
  $$("#sxClasses button").forEach(b => b.addEventListener("click", () => { setClass(+b.dataset.class); clearQ(); render(); }));
  function setStream(s) { st.stream = s; $$("#sxStreams button").forEach(b => { const on = b.dataset.stream === s; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on); }); }
  $$("#sxStreams button").forEach(b => b.addEventListener("click", () => { setStream(b.dataset.stream); render(); }));

  const input = $("#sxQ");
  let t;
  input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { st.q = input.value.slice(0, 60); render(); }, 160); });
  function clearQ() { st.q = ""; input.value = ""; }

  $("#sxToggle").addEventListener("click", () => {
    allOpen = !allOpen;
    $$(".book", grid).forEach(b => { b.classList.toggle("is-open", allOpen); $(".book__head", b).setAttribute("aria-expanded", allOpen); });
    $("#sxToggle").textContent = allOpen ? "Collapse all" : "Expand all";
    setTimeout(() => window.ScrollTrigger && ScrollTrigger.refresh(), 550);
  });
  $("#sxPrint").addEventListener("click", () => {
    $$(".book", grid).forEach(b => b.classList.add("is-open"));
    window.print();
  });

  setBoard(st.board); setClass(st.cls); setStream(st.stream);
  if (st.q) input.value = st.q;
  render();
  SU.ready.then(placePill);
})();
