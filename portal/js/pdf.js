/* Tiny PDF maker — no library. Lays a rendered document (payslip, invoice, receipt, report card)
   onto A4 pages exactly where the browser drew it: every word at its own position, table rules,
   shaded header cells and the logo. Uses the built-in Helvetica fonts, so files stay small and
   open in every PDF viewer (iPhone Files, Android, Acrobat, Chrome…). */

const A4 = { w: 595.28, h: 841.89 }, M = 36;
const WIN = { "€": 128, "‚": 130, "„": 132, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "™": 153 };
function winAnsi(str) {
  let o = "";
  for (const ch of str.replace(/₹\s?/g, "Rs. ").replace(/−/g, "-")) {
    const c = ch.codePointAt(0);
    if (c >= 32 && c < 127) o += ch === "(" || ch === ")" || ch === "\\" ? "\\" + ch : ch;
    else if (WIN[ch]) o += "\\" + WIN[ch].toString(8);
    else if (c >= 160 && c < 256) o += "\\" + c.toString(8);
    else o += "?";
  }
  return o;
}
function rgb(css) {
  const m = String(css).match(/rgba?\(([^)]+)\)/); if (!m) return null;
  const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  if (p.length > 3 && p[3] === 0) return null;
  return p.slice(0, 3).map(v => (v / 255).toFixed(3)).join(" ");
}
const n = v => (Math.round(v * 100) / 100).toString();

/** Render `html` (inner document markup + optional css) off-screen and return a PDF Blob. */
export async function htmlToPdf(html, css, title = "Document") {
  const W = 720;
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `position:fixed;left:-10000px;top:0;width:${W}px;background:#fff;pointer-events:none;`;
  host.innerHTML = `<style>.pdfsrc *{transform:none!important;animation:none!important;transition:none!important}${css}</style><article class="docv__doc pdfsrc" style="max-width:none;width:${W}px;margin:0;box-shadow:none;border-radius:0;padding:0">${html}</article>`;
  document.body.appendChild(host);
  try {
    await Promise.all([...host.querySelectorAll("img")].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
    if (document.fonts?.ready) await document.fonts.ready;
    const root = host.querySelector(".pdfsrc"), R = root.getBoundingClientRect();
    const k = (A4.w - 2 * M) / W, usable = (A4.h - 2 * M) / k;
    const items = []; // {y, h, draw(pageTop) -> string}
    // boxes: backgrounds and borders
    root.querySelectorAll("*").forEach(el => {
      const cs = getComputedStyle(el), b = el.getBoundingClientRect();
      if (!b.width || !b.height || el.tagName === "STYLE") return;
      const x = b.left - R.left, y = b.top - R.top;
      const bg = rgb(cs.backgroundColor);
      if (bg && bg !== "1.000 1.000 1.000") items.push({ y, h: b.height, z: 0, d: t => `${bg} rg ${n(M + x * k)} ${n(A4.h - M - (y - t + b.height) * k)} ${n(b.width * k)} ${n(b.height * k)} re f\n` });
      for (const [side, x1, y1, x2, y2] of [["Top", 0, 0, 1, 0], ["Bottom", 0, 1, 1, 1], ["Left", 0, 0, 0, 1], ["Right", 1, 0, 1, 1]]) {
        const w = parseFloat(cs[`border${side}Width`]); if (!w || cs[`border${side}Style`] === "none") continue;
        const c = rgb(cs[`border${side}Color`]); if (!c) continue;
        const off = side === "Bottom" || side === "Right" ? -w / 2 : w / 2;
        const ax = x + x1 * b.width + (side === "Left" || side === "Right" ? off : 0), bx = x + x2 * b.width + (side === "Left" || side === "Right" ? off : 0);
        const ay = y + y1 * b.height + (side === "Top" || side === "Bottom" ? off : 0), by = y + y2 * b.height + (side === "Top" || side === "Bottom" ? off : 0);
        items.push({ y: Math.min(ay, by), h: Math.abs(by - ay) || 1, z: 1, d: t => `${c} RG ${n(w * k)} w ${n(M + ax * k)} ${n(A4.h - M - (ay - t) * k)} m ${n(M + bx * k)} ${n(A4.h - M - (by - t) * k)} l S\n` });
      }
    });
    // logo / images
    const imgs = [];
    root.querySelectorAll("img").forEach(img => {
      const b = img.getBoundingClientRect(); if (!b.width || !img.naturalWidth) return;
      const px = Math.min(240, Math.round(b.width * 3)), py = Math.round(px * b.height / b.width);
      const c = document.createElement("canvas"); c.width = px; c.height = py;
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, px, py);
      try { g.drawImage(img, 0, 0, px, py); const d = g.getImageData(0, 0, px, py).data; let raw = ""; for (let i = 0; i < d.length; i += 4) raw += String.fromCharCode(d[i], d[i + 1], d[i + 2]); imgs.push({ px, py, raw }); } catch { return; }
      const name = "Im" + imgs.length, x = b.left - R.left, y = b.top - R.top;
      items.push({ y, h: b.height, z: 2, d: t => `q ${n(b.width * k)} 0 0 ${n(b.height * k)} ${n(M + x * k)} ${n(A4.h - M - (y - t + b.height) * k)} cm /${name} Do Q\n` });
    });
    // words
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const rng = document.createRange();
    const meas = document.createElement("canvas").getContext("2d");
    for (let node; (node = tw.nextNode());) {
      const el = node.parentElement; if (!el || el.closest("style")) continue;
      const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none") continue;
      const size = parseFloat(cs.fontSize), bold = (parseInt(cs.fontWeight) || 400) >= 600, col = rgb(cs.color) || "0 0 0";
      const up = cs.textTransform === "uppercase", txt = node.textContent;
      for (const m of txt.matchAll(/\S+/g)) {
        rng.setStart(node, m.index); rng.setEnd(node, m.index + m[0].length);
        const r = [...rng.getClientRects()].find(q => q.width > 0); if (!r) continue;
        const raw = up ? m[0].toUpperCase() : m[0];
        const plain = raw.replace(/₹\s?/g, "Rs. ").replace(/−/g, "-");
        meas.font = `${bold ? "bold " : ""}${size}px Helvetica, Arial, sans-serif`;
        const wpdf = meas.measureText(plain).width, fit = r.width / (wpdf || 1);
        const right = /right|end/.test(cs.textAlign);
        let x = r.left - R.left, tz = 100;
        if (fit >= 0.85 && fit < 1) tz = Math.round(fit * 100);           // tiny font difference: squeeze to the exact width
        else if (right) x = r.right - R.left - wpdf; // right-aligned: keep the right edge
        const y = r.top - R.top, base = r.bottom - R.top - (r.height - size) / 2 - size * 0.2;
        const word = winAnsi(raw);
        items.push({ y, h: r.height, z: 3, d: t => `BT /${bold ? "F2" : "F1"} ${n(size * k)} Tf ${tz} Tz ${col} rg ${n(M + x * k)} ${n(A4.h - M - (base - t) * k)} Td (${word}) Tj ET\n` });
      }
    }
    // paginate (never cut a line of text in half)
    const total = R.height, pages = [];
    let top = 0;
    while (top < total - 1) {
      let end = top + usable;
      if (end < total) { const cut = items.filter(i => i.z === 3 && i.y < end && i.y + i.h > end); if (cut.length) end = Math.min(...cut.map(i => i.y)) - 2; }
      if (end <= top + 20) end = top + usable;
      pages.push(items.filter(i => i.y + i.h > top && i.y < end && (i.z !== 3 || i.y >= top - 1)).sort((a, b) => a.z - b.z).map(i => i.d(top)).join(""));
      top = end;
    }
    if (!pages.length) pages.push("");
    // assemble
    const objs = [];
    const add = s => (objs.push(s), objs.length);
    const catalog = add(""), pagesObj = add("");
    const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const imgIds = imgs.map(im => add(`<< /Type /XObject /Subtype /Image /Width ${im.px} /Height ${im.py} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length ${im.raw.length} >>\nstream\n${im.raw}\nendstream`));
    const res = `<< /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> /XObject << ${imgIds.map((id, i) => `/Im${i + 1} ${id} 0 R`).join(" ")} >> >>`;
    const kids = pages.map((c, i) => {
      const foot = `BT /F1 7 Tf 0.45 0.42 0.5 rg ${M} 18 Td (${winAnsi(`${title} · page ${i + 1} of ${pages.length}`)}) Tj ET\n`;
      const body = c + foot;
      const cid = add(`<< /Length ${body.length} >>\nstream\n${body}endstream`);
      return add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources ${res} /Contents ${cid} 0 R >>`);
    });
    objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
    objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map(id => id + " 0 R").join(" ")}] /Count ${kids.length} >>`;
    const info = add(`<< /Title (${winAnsi(title)}) /Producer (Smart Up portal) /CreationDate (D:${new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14)}) >>`);
    let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
    const offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return new Blob([bytes], { type: "application/pdf" });
  } finally { host.remove(); }
}
