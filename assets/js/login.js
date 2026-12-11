/* =====================================================================
   Smart Up — sign-in (front end only).
   No credentials live in this file or anywhere in the site. Every check
   here is a format check; real verification belongs on the server.
   ===================================================================== */
(function () {
  "use strict";
  const SU = window.SU, $ = SU.$, $$ = SU.$$;
  const ROLES = ["student", "parent", "staff", "admin"];

  /* ---------- role tabs ---------- */
  const tabs = $$(".role");
  function setRole(role, focus) {
    if (!ROLES.includes(role)) role = "student";
    tabs.forEach(t => {
      const on = t.dataset.role === role;
      t.classList.toggle("is-on", on); t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
      const pane = document.getElementById("p-" + t.dataset.role);
      pane.hidden = !on; pane.classList.toggle("is-on", on);
    });
    if (focus) $(".role.is-on").focus();
    const u = new URL(location.href); u.searchParams.set("role", role); history.replaceState(null, "", u);
    document.title = (role === "admin" ? "Admin console" : role[0].toUpperCase() + role.slice(1) + " sign in") + " · Smart Up";
    const seg = $("#parentMode"); if (role === "parent" && seg) requestAnimationFrame(() => placePill(seg));
  }
  tabs.forEach(t => t.addEventListener("click", () => setRole(t.dataset.role)));
  $(".roles").addEventListener("keydown", e => {
    const i = tabs.findIndex(t => t.classList.contains("is-on"));
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); setRole(tabs[(i + 1) % 4].dataset.role, true); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); setRole(tabs[(i + 3) % 4].dataset.role, true); }
  });

  /* ---------- helpers ---------- */
  const phoneOK = v => /^\+?\d{10,15}$/.test(v.replace(/[\s()-]/g, ""));
  const emailOK = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const mask = v => { const d = v.replace(/[^\d+]/g, ""); return d.slice(0, d.length - 4).replace(/\d/g, "•") + d.slice(-4); };
  const fieldErr = (input, bad) => { input.closest(".field").classList.toggle("is-err", bad); return bad; };

  function placePill(seg) {
    const pill = $(".seg__pill", seg), on = $("button.is-on", seg);
    if (!pill || !on) return;
    pill.style.width = on.offsetWidth + "px"; pill.style.transform = `translateX(${on.offsetLeft - 5}px)`;
  }

  /* simple client-side throttle (the server must enforce the real one) */
  function guard(form) {
    const now = Date.now();
    form._tries = (form._tries || []).filter(t => now - t < 60000);
    if (form._lockUntil && now < form._lockUntil) {
      SU.toast(`Too many attempts. Try again in ${Math.ceil((form._lockUntil - now) / 1000)}s.`);
      return false;
    }
    form._tries.push(now);
    if (form._tries.length > 5) { form._lockUntil = now + 30000; form._tries = []; SU.toast("Too many attempts. Please wait 30 seconds."); return false; }
    return true;
  }

  function buildOtp(box) {
    box.innerHTML = "";
    for (let i = 0; i < 6; i++) {
      const wrap = document.createElement("div"); wrap.className = "field"; wrap.style.margin = "0";
      const inp = document.createElement("input");
      inp.type = "text"; inp.inputMode = "numeric"; inp.maxLength = 1; inp.pattern = "[0-9]*";
      inp.autocomplete = i === 0 ? "one-time-code" : "off";
      inp.setAttribute("aria-label", "Digit " + (i + 1));
      wrap.appendChild(inp); box.appendChild(wrap);
    }
    const ins = $$("input", box);
    ins.forEach((inp, i) => {
      inp.addEventListener("input", () => {
        const d = inp.value.replace(/\D/g, "");
        if (d.length > 1) { spread(d, i); return; }
        inp.value = d; if (d && i < 5) ins[i + 1].focus();
      });
      inp.addEventListener("keydown", e => {
        if (e.key === "Backspace" && !inp.value && i > 0) ins[i - 1].focus();
        if (e.key === "ArrowLeft" && i > 0) ins[i - 1].focus();
        if (e.key === "ArrowRight" && i < 5) ins[i + 1].focus();
      });
      inp.addEventListener("paste", e => { e.preventDefault(); spread((e.clipboardData.getData("text") || "").replace(/\D/g, ""), i); });
    });
    function spread(d, from) { d.slice(0, 6 - from).split("").forEach((ch, k) => (ins[from + k].value = ch)); ins[Math.min(5, from + d.length)].focus(); }
    return () => ins.map(x => x.value).join("");
  }

  function startTimer(form) {
    const wrap = $(".resend-wrap", form), btn = $(".resend", form), t = $(".timer", form);
    if (!wrap) return;
    let s = 30; wrap.hidden = false; btn.hidden = true; t.textContent = s;
    clearInterval(form._timer);
    form._timer = setInterval(() => { s--; t.textContent = s; if (s <= 0) { clearInterval(form._timer); wrap.hidden = true; btn.hidden = false; } }, 1000);
  }

  function success(role) {
    SU.toast("Signed in (demo). Opening the " + role + " portal…", 2400);
    setTimeout(() => { location.href = "portal.html?role=" + encodeURIComponent(role); }, 1200);
  }

  function goStep(form, b) {
    $(".step-a", form).hidden = b; $(".step-b", form).hidden = !b;
    if (b) { const first = $(".otp input", form); first && setTimeout(() => first.focus(), 50); }
    else { const first = $(".step-a input", form); first && first.focus(); }
  }

  /* ---------- OTP flows (student, parent) ---------- */
  $$(".otp-flow").forEach(form => {
    const readOtp = buildOtp($(".otp", form));
    const mobile = $('input[name="mobile"]', form);
    mobile.addEventListener("input", () => fieldErr(mobile, false));
    form.addEventListener("submit", e => {
      e.preventDefault();
      if (!guard(form)) return;
      if (!$(".step-a", form).hidden) {
        if (fieldErr(mobile, !phoneOK(mobile.value))) { mobile.focus(); return; }
        $(".sent-to", form).textContent = mask(mobile.value);
        goStep(form, true); startTimer(form);
        SU.toast("Demo: no SMS is sent. Type any 6 digits.");
        return;
      }
      const code = readOtp(), err = $(".otp-err", form);
      err.style.display = /^\d{6}$/.test(code) ? "none" : "block";
      if (!/^\d{6}$/.test(code)) return;
      success(form.dataset.role);
    });
    $(".change", form).addEventListener("click", () => { clearInterval(form._timer); goStep(form, false); });
    $(".resend", form).addEventListener("click", () => { startTimer(form); SU.toast("A new code would be sent now (demo)."); });
  });

  /* ---------- password flows (parent alt, staff, admin) ---------- */
  $$(".pw-flow").forEach(form => {
    const user = $('input[name="username"]', form), pass = $('input[name="password"]', form);
    const role = form.dataset.role, twoFA = form.dataset["2fa"];
    const minLen = role === "admin" ? 12 : role === "staff" ? 8 : 1;
    const otpBox = $(".otp", form), readOtp = otpBox ? buildOtp(otpBox) : null;
    [user, pass].forEach(i => i.addEventListener("input", () => fieldErr(i, false)));
    form.addEventListener("submit", e => {
      e.preventDefault();
      if (!guard(form)) return;
      const stepA = $(".step-a", form);
      if (!stepA || !stepA.hidden) {
        let bad = false;
        bad = fieldErr(user, role === "admin" ? !emailOK(user.value.trim()) : user.value.trim().length < 3) || bad;
        bad = fieldErr(pass, pass.value.length < minLen) || bad;
        if (bad) { (form.querySelector(".is-err input")).focus(); return; }
        if (twoFA) { goStep(form, true); SU.toast(twoFA === "totp" ? "Demo: type any 6 digits from your authenticator." : "Demo: no SMS is sent. Type any 6 digits."); return; }
        pass.value = "";
        success(role);
        return;
      }
      const code = readOtp(), err = $(".otp-err", form);
      err.style.display = /^\d{6}$/.test(code) ? "none" : "block";
      if (!/^\d{6}$/.test(code)) return;
      pass.value = "";
      success(role);
    });
    const forgot = $(".forgot", form);
    if (forgot) forgot.addEventListener("click", () => SU.toast(role === "parent" ? "Call Smart Up on +91 88919 10919 to reset your password." : "In the live version a reset link is sent to your registered email."));
  });

  /* show / hide password + caps lock */
  $$(".pw-toggle").forEach(b => b.addEventListener("click", () => {
    const inp = b.previousElementSibling, show = inp.type === "password";
    inp.type = show ? "text" : "password"; b.textContent = show ? "Hide" : "Show"; b.setAttribute("aria-label", show ? "Hide password" : "Show password");
    inp.focus();
  }));
  $$('input[type="password"]').forEach(inp => {
    const caps = inp.closest(".field").querySelector(".caps");
    ["keyup", "keydown"].forEach(ev => inp.addEventListener(ev, e => { if (caps && e.getModifierState) caps.hidden = !e.getModifierState("CapsLock"); }));
  });

  /* parent: SMS code vs username/password */
  const pseg = $("#parentMode");
  if (pseg) {
    $$("button", pseg).forEach(b => b.addEventListener("click", () => {
      $$("button", pseg).forEach(x => { const on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-checked", on); });
      placePill(pseg);
      const pw = b.dataset.mode === "pw";
      $('#p-parent .otp-flow').hidden = pw; $('#p-parent .pw-flow').hidden = !pw;
      $(pw ? "#p-user" : "#p-mobile").focus();
    }));
    window.addEventListener("resize", () => placePill(pseg));
  }

  setRole(new URLSearchParams(location.search).get("role") || "student");
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => pseg && placePill(pseg));
  if (SU.hasGSAP && !SU.reduce) {
    gsap.from(".auth__art > :not(.auth__img)", { y: 30, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.1 });
    gsap.from(".auth__box > *", { y: 24, opacity: 0, duration: 0.9, ease: "expo.out", stagger: 0.07, delay: 0.1 });
    gsap.from(".auth__img", { rotate: 4, y: 80, opacity: 0, duration: 1.6, ease: "expo.out", delay: 0.2 });
  }
})();
