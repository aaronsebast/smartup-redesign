/* =====================================================================
   Smart Up syllabus explorer: board, class, stream and search.
   The address bar keeps the view, so a link opens the same page.
   ===================================================================== */
(function () {
  "use strict";
  const { $, $$, esc, count, cls, BOARD, STREAM } = window.SU, SU = window.SU, D = window.SU_SYLLABUS;
  const p = new URLSearchParams(location.search), one = (v, ok, d) => (ok.includes(v) ? v : d);
  const st = { b: one(p.get("board"), ["kerala", "cbse"], "kerala"), c: one(+p.get("class"), [7, 8, 9, 10, 11, 12], 10), s: one(p.get("stream"), ["sci", "com", "hum"], "all"), q: (p.get("q") || "").slice(0, 60) };
  const grid = $("#sxGrid"), input = $("#sxQ"); let all = false;
  $("#kBooks").textContent = D.books.length; $("#kChapters").textContent = D.books.reduce((n, k) => n + count(k), 0);
  const mark = (t, q) => { const i = q ? t.toLowerCase().indexOf(q) : -1; return i < 0 ? esc(t) : esc(t.slice(0, i)) + "<mark>" + esc(t.slice(i, i + q.length)) + "</mark>" + esc(t.slice(i + q.length)); };
  const uniq = l => { const seen = new Set(); return l.filter(k => { const id = k.b + k.c + k.t; return !seen.has(id) && seen.add(id); }); };

  function render() {
    const q = st.q.trim().toLowerCase(), find = q.length > 1, has = t => t.toLowerCase().includes(q);
    const whole = k => !find || has(k.t) || has(k.sub);
    let books = find ? uniq(D.books.filter(k => whole(k) || k.parts.some(x => x[1].some(has)))) : D.books.filter(k => k.b === st.b && k.c === st.c && (st.c < 11 || st.s === "all" || k.s === st.s));
    if (!find) books = uniq(books);
    let n = 0;
    grid.innerHTML = books.map((k, i) => {
      let no = 0; const s = D.STATUS[k.st] || {}, w = whole(k);
      const li = k.parts.map(([label, ch]) => { const x = ch.map(c => { no++; if (!w && !has(c)) return ""; n++; return `<li><b>${no}</b><span>${mark(c, find ? q : "")}</span></li>`; }).join(""); return x && (k.parts.length > 1 ? `<li class="part">${esc(label)}</li>` : "") + x; }).join("");
      const open = find || all || i < 2;
      return `<article class="book${open ? " is-open" : ""}" style="--c:${D.COLORS[k.sub] || "#5b2ca5"};--i:${Math.min(i, 12)}"><button type="button" class="book__head" aria-expanded="${open}"><span class="book__t"><b>${mark(k.t, find ? q : "")}</b><span>${find ? `${cls(k.c)}, ${BOARD[k.b]}` : esc(k.pub.replace(" · ", ", "))}</span></span><span class="book__count">${count(k)} chapters</span><svg class="book__chev" width="18" height="18" aria-hidden="true"><use href="#i-chev"/></svg></button><div class="book__body"><div><div class="book__meta"><span class="tagl${s.cls ? " tagl--" + s.cls : ""}">${esc((s.label || "").replace(" · ", ": "))}</span></div><ol>${li}</ol></div></div></article>`;
    }).join("") || `<p class="sx__empty">No chapter matches “${esc(st.q)}”. Try one shorter word, like “cell” or “motion”.</p>`;
    $("#sxTitle").textContent = find ? `“${st.q.trim()}” in every class` : `${cls(st.c)}${st.c > 10 && st.s !== "all" ? " " + STREAM[st.s] : ""}, ${BOARD[st.b]}`;
    $("#sxCount").textContent = `${books.length} textbook${books.length === 1 ? "" : "s"}, ${n} ${find ? "matching " : ""}chapter${n === 1 ? "" : "s"}`;
    $("#sxStreamBox").hidden = st.c < 11 || find; label();
    $("#sxAsk").href = `index.html?ask=${[st.c, st.b, st.c > 10 ? (st.s === "all" ? "sci" : st.s) : ""].filter(Boolean).join("-")}#contact`; $("#sxAsk").hidden = find;
    const u = new URLSearchParams({ board: st.b, class: st.c }); if (st.c > 10 && st.s !== "all") u.set("stream", st.s); if (find) u.set("q", st.q.trim());
    history.replaceState(null, "", "?" + u);
  }
  const label = () => { all = $$(".book", grid).every(b => b.classList.contains("is-open")); $("#sxToggle").textContent = all ? "Close all" : "Open all"; };
  const set = (b, v) => { b.classList.toggle("is-open", v); $("button", b).setAttribute("aria-expanded", v); };
  grid.addEventListener("click", e => { const h = e.target.closest(".book__head"); if (h) { set(h.parentNode, !h.parentNode.classList.contains("is-open")); label(); } });
  $("#sxToggle").addEventListener("click", () => { const v = !all; $$(".book", grid).forEach(b => set(b, v)); label(); });
  $("#sxPrint").addEventListener("click", () => print());
  $("#sxShare").addEventListener("click", () => SU.share($("#sxTitle").textContent + " syllabus", location.href));

  const board = SU.seg($("#sxBoard"), b => { st.b = b; go(); });
  const group = (id, k, num) => { const el = $(id), paint = () => $$("button", el).forEach(b => { const on = b.value === String(st[k]); b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on); }); el.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { st[k] = num ? +b.value : b.value; paint(); go(); } }); paint(); };
  function go() { st.q = ""; input.value = ""; all = false; render(); }
  group("#sxClasses", "c", true); group("#sxStreams", "s"); board.set(st.b);
  let t; input.value = st.q; input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { st.q = input.value.slice(0, 60); all = false; render(); }, 140); });
  render();
})();
