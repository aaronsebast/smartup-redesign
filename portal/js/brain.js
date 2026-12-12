/* Smart Up AI — the "brain" behind request routing and the department assistants.
   Runs entirely in the browser: a weighted phrase model (English + common Malayalam/Manglish
   phrasing used in Kerala offices) that reads a request and decides which team should handle it,
   how urgent it is, and why — plus playbooks each team can ask for. In production the same
   interface can be backed by a language model on the server; the routing rules stay as guard-rails. */

const norm = s => " " + String(s || "").toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9₹+@.'\s-]/g, " ").replace(/\s+/g, " ") + " ";

/* Each signal: [phrase or RegExp, weight]. Phrases match on word boundaries. */
const SIGNALS = {
  it: [
    ["projector", 5], ["hdmi", 5], ["wifi", 5], ["wi-fi", 5], ["wi fi", 5], ["internet", 4], ["network", 3], ["router", 5], ["broadband", 4], ["net illa", 5], ["net poyi", 5], ["signal", 2],
    ["laptop", 4], ["computer", 4], ["desktop", 3], ["pc", 3], ["monitor", 3], ["screen", 2], ["display", 3], ["smart board", 5], ["smartboard", 5], ["interactive panel", 5], ["keyboard", 3], ["mouse", 3],
    ["printer", 5], ["print", 2], ["scanner", 4], ["paper jam", 5], ["toner", 5], ["cartridge", 5], ["xerox", 3], ["photocopier", 4],
    ["zoom", 4], ["google meet", 5], ["meet link", 5], ["meeting link", 4], ["teams", 2], ["webcam", 5], ["camera", 3], ["mic", 4], ["microphone", 5], ["speaker", 3], ["audio", 3], ["sound", 2], ["headset", 4],
    ["password", 4], ["login", 4], ["log in", 4], ["sign in", 3], ["locked out", 5], ["otp", 3], ["account locked", 5], ["portal not", 3], ["app not", 3], ["website", 2], ["email", 2],
    ["virus", 5], ["malware", 5], ["hacked", 5], ["slow", 2], ["hang", 3], ["hanging", 3], ["crash", 3], ["not booting", 5], ["does not boot", 5], ["won't start", 4], ["blue screen", 5], ["update", 1], ["software", 3], ["install", 3], ["windows", 3], ["driver", 4],
    ["cctv", 5], ["ups", 4], ["inverter", 3], ["power backup", 4], ["cable", 3], ["charger", 3], ["battery", 2], ["tablet", 2], ["phone not", 2], ["pendrive", 3], ["usb", 3], ["backup", 2], ["data loss", 4],
    ["work avunilla", 4], ["work aakunnilla", 4], ["kedayi", 3], ["complaint aanu", 1], ["technical", 4], ["tech issue", 5], ["not working", 2], ["stopped working", 2], ["broken", 2], ["error", 2]
  ],
  finance: [
    ["salary", 6], ["payslip", 6], ["pay slip", 6], ["payroll", 6], ["shambalam", 6], ["sambalam", 6], ["kooli", 3], ["net pay", 5], ["gross", 3], ["increment", 5], ["hike", 4], ["appraisal", 3], ["arrears", 5], ["advance", 4], ["salary advance", 6],
    ["loss of pay", 6], ["lop", 5], ["deduction", 5], ["deducted", 5], ["pf", 4], ["provident fund", 6], ["esi", 4], ["professional tax", 5], ["tds", 5], ["income tax", 5], ["form 16", 6], ["tax", 2],
    ["reimburse", 6], ["reimbursement", 6], ["allowance", 4], ["travel allowance", 6], ["ta da", 5], ["bill", 2], ["receipt", 3], ["invoice", 3], ["expense", 4], ["petty cash", 6], ["claim", 3],
    ["bonus", 5], ["incentive", 4], ["credited", 4], ["not credited", 6], ["kittiyilla", 5], ["kittiyittilla", 5], ["bank account", 5], ["ifsc", 6], ["account number", 4], ["upi", 2], ["payment", 2], ["refund", 4], ["fee refund", 6], ["money", 2], ["₹", 2], ["rupees", 2], ["rs", 1]
  ],
  marketing: [
    ["admission", 5], ["admissions", 5], ["enquiry", 5], ["inquiry", 5], ["new student", 5], ["join", 2], ["joining", 3], ["demo class", 6], ["free demo", 6], ["trial class", 5], ["counselling", 4], ["counseling", 4],
    ["call her", 4], ["call him", 4], ["call back", 4], ["callback", 4], ["call them", 3], ["follow up", 3], ["follow-up", 3], ["prospect", 5], ["lead", 4], ["leads", 4], ["walk-in", 4], ["walk in", 4], ["referral", 5], ["refer", 3], ["sibling", 4], ["younger son", 4], ["younger daughter", 4], ["neighbour", 3], ["neighbor", 3],
    ["poster", 5], ["brochure", 5], ["flyer", 5], ["pamphlet", 5], ["banner", 4], ["advertisement", 5], ["ad", 2], ["ads", 3], ["instagram", 5], ["facebook", 5], ["whatsapp status", 5], ["social media", 5], ["reel", 4], ["reels", 4], ["youtube", 3], ["google review", 5], ["reviews", 2], ["campaign", 5], ["promotion", 5], ["offer", 3], ["discount", 3], ["seminar", 2], ["open house", 5], ["school visit", 5],
    ["fee details", 4], ["fee structure", 5], ["course details", 5], ["batch details", 4], ["timings", 2], ["crash course", 4], ["vacation class", 4], ["entrance coaching", 3], ["parent wants", 3], ["parent asked", 3], ["interested", 3]
  ],
  academic: [
    ["leave", 5], ["sick", 4], ["medical leave", 6], ["half day", 5], ["holiday", 3], ["timetable", 4], ["time table", 4], ["substitute", 5], ["swap class", 5], ["reschedule", 4], ["extra class", 4], ["make-up class", 4], ["syllabus", 4], ["exam", 3], ["question paper", 5], ["marks", 3], ["result", 2], ["student behaviour", 5], ["discipline", 4], ["attendance", 3], ["classroom", 2], ["room change", 4]
  ]
};
const URGENT = [["urgent", 4], ["urgently", 4], ["asap", 4], ["immediately", 4], ["right now", 3], ["now", 1], ["today", 2], ["tomorrow", 1], ["during class", 3], ["class is starting", 4], ["exam", 1], ["students waiting", 4], ["can't teach", 4], ["cannot teach", 4], ["all classes", 3], ["whole centre", 4], ["down", 2], ["emergency", 5], ["not credited", 2], ["hacked", 5], ["virus", 3], ["fire", 5], ["shock", 4], ["sparking", 5]];

export const TEAM = { it: "IT support", finance: "Finance", marketing: "Marketing", academic: "Admin (academic)", admin: "Admin" };
const SHORT = { it: "IT", finance: "Finance", marketing: "Marketing", academic: "Admin", admin: "Admin" };
export const teamShort = d => SHORT[d] || d;

const rx = {};
const hit = (t, p) => p instanceof RegExp ? p.test(t) : (rx[p] ||= new RegExp(`(^|[^a-z0-9])${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`)).test(t);

/** Read a request and decide the team. Returns { dept, confidence 0–1, urgent, reasons[], title, scores }. */
export function classify(subject, body = "") {
  const t = norm(`${subject} . ${subject} . ${body}`); // subject counts double
  const scores = {}, why = {};
  for (const [dept, list] of Object.entries(SIGNALS)) {
    scores[dept] = 0; why[dept] = [];
    for (const [p, w] of list) if (hit(t, p)) { scores[dept] += w; why[dept].push(String(p)); }
  }
  // context rules — the things a careful office manager notices
  if (/\b(payslip|salary|pay slip)\b/.test(t) && /\b(wrong|less|missing|not|error|mistake|correct)\b/.test(t)) scores.finance += 4;
  if (/\+?91[\s-]?\d{5}[\s-]?\d{5}|\b\d{10}\b/.test(t) && scores.marketing > 0) { scores.marketing += 3; why.marketing.push("phone number to call"); }
  if (/\bleave\b/.test(t) && /\b(salary|lop|loss of pay)\b/.test(t)) scores.finance += 2;
  if (/\b(fee|fees)\b/.test(t) && /\b(paid|refund|receipt|invoice|wrong amount)\b/.test(t)) scores.finance += 3;
  if (/\b(fee|fees)\b/.test(t) && /\b(details|structure|how much|new|admission|demo)\b/.test(t)) scores.marketing += 3;
  if (/\bnot working|stopped|broken|error|problem|issue\b/.test(t) && scores.it > 0) scores.it += 2;
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [top, s1] = ranked[0], s2 = ranked[1][1];
  let urgentScore = 0; for (const [p, w] of URGENT) if (hit(t, p)) urgentScore += w;
  const dept = s1 < 3 ? "admin" : top;
  const confidence = s1 < 3 ? 0.35 : Math.min(0.98, 0.55 + Math.min(0.3, (s1 - s2) / 20) + Math.min(0.13, s1 / 60));
  const reasons = (why[dept] || []).slice(0, 4);
  return { dept, confidence, urgent: urgentScore >= 4, reasons, title: titleFor(subject, body, dept), scores };
}
function titleFor(subject, body, dept) {
  const s = String(subject || "").trim();
  if (s && s.length > 6 && !/^(message|hi|hello|help|request|urgent)$/i.test(s)) return s.slice(0, 120);
  const first = String(body || "").split(/(?<=[.!?])\s/)[0].trim();
  return (first || TEAM[dept]).slice(0, 120);
}
/** One line a person can read: "IT support · 91% — mentions projector, not working". */
export function explain(c) {
  if (c.dept === "admin") return "Needs an admin decision — no team match.";
  return `${TEAM[c.dept]} · ${Math.round(c.confidence * 100)}%${c.reasons.length ? ` — mentions ${c.reasons.slice(0, 3).join(", ")}` : ""}${c.urgent ? " · sounds urgent" : ""}`;
}

/* =====================================================================
   PLAYBOOKS — what an experienced colleague in each team would say
   ===================================================================== */
export const IT_FIXES = [
  { k: ["projector", "hdmi", "display", "no signal"], t: "Projector / no signal", steps: ["Check the projector is on (steady light, not blinking orange) and the lens cap is off.", "Re-seat the HDMI cable at both ends; try the spare cable in the drawer.", "On the laptop press Windows + P → Duplicate. On a Mac: System Settings → Displays → Mirror.", "Use the projector remote: Source/Input → HDMI 1 or HDMI 2.", "If the lamp light blinks red, let it cool for 10 minutes — the lamp may need replacing (log it as a ticket)."] },
  { k: ["wifi", "wi-fi", "internet", "network", "router", "net"], t: "Wi-Fi / internet", steps: ["See if other devices are online — if none are, it's the line, not the device.", "Restart the router: switch off 30 seconds, on, wait 2 minutes.", "Forget the network on the device and re-join with the staff password.", "For online classes use the wired LAN point in Room 1/3 or a mobile hotspot as backup.", "If it drops repeatedly, note the times — the ISP needs them (ticket the router firmware/access point)."] },
  { k: ["printer", "print", "paper jam", "toner", "scanner"], t: "Printer / scanner", steps: ["Open the front and back covers and remove any jammed paper gently in the paper direction.", "Check the paper tray is not overfilled and the guides touch the stack.", "Turn the printer off and on; clear the print queue on the computer.", "Error E-04 / 'replace toner': shake the toner cartridge side to side and re-insert.", "Still failing? Ticket it with the error code and a photo of the display."] },
  { k: ["laptop", "computer", "boot", "slow", "hang", "blue screen", "windows"], t: "Laptop / computer", steps: ["Hold the power button 10 seconds to force off, then start again.", "Unplug USB drives and external displays, then boot.", "Slow? Close browser tabs, restart, and check Windows Update isn't running.", "Black screen after the logo: plug in the charger, try an external monitor, note any beeps.", "Never install unknown software — IT can install what you need."] },
  { k: ["zoom", "meet", "meeting link", "online class", "mic", "microphone", "camera", "webcam", "audio", "sound"], t: "Online class (Meet/Zoom, mic, camera)", steps: ["Use the meeting link from the portal timetable — it updates when a class moves online.", "In the meeting, check the mic/camera selectors (three dots → Settings) point to the right device.", "Allow camera & microphone for the site in the browser's address bar.", "Close other apps using the camera (WhatsApp, Teams).", "Bad audio: use the headset, and switch off video on slow internet."] },
  { k: ["password", "login", "log in", "sign in", "locked", "otp"], t: "Portal login / password", steps: ["Check the username (not case-sensitive) and that Caps Lock is off for the password.", "5 wrong tries lock the account for 5 minutes — wait and try once.", "The admin can reset any staff password from People → Staff.", "Change a temporary password from My profile after signing in."] },
  { k: ["smart board", "smartboard", "interactive panel", "touch"], t: "Smart board / interactive panel", steps: ["Restart the panel from the power button on the side.", "Recalibrate touch: Settings → Touch → Calibrate.", "Re-connect the USB touch cable to the laptop (touch needs USB, picture needs HDMI)."] },
  { k: ["cctv", "camera recording", "dvr"], t: "CCTV", steps: ["Check the DVR display for 'Video loss' on a channel — usually a loose cable.", "Restart the DVR (keep it on the UPS).", "Ticket it so IT can check the recording storage."] },
  { k: ["ups", "inverter", "power", "backup"], t: "UPS / power backup", steps: ["Note the beeps: continuous beeping means battery low — save work and shut down.", "Don't connect printers or heaters to the UPS.", "Ticket it if the backup lasts under 10 minutes."] }
];
export function itFix(q) {
  const t = norm(q);
  return IT_FIXES.map(f => ({ f, s: f.k.reduce((a, k) => a + (hit(t, k) ? 1 : 0), 0) })).filter(x => x.s).sort((a, b) => b.s - a.s)[0]?.f || null;
}

export const PAYSLIP_HELP = [
  ["Basic", "Your fixed monthly pay agreed when you joined."],
  ["Allowance", "Fixed allowances (travel, phone, etc.)."],
  ["Bonus", "One-off additions — reimbursements, incentives, festival bonus."],
  ["Provident fund (PF)", "12% of basic, saved for you in your PF account."],
  ["Professional tax", "₹200 a month, a state tax deducted for every salaried person in Kerala."],
  ["Loss of pay (LOP)", "Deducted for unpaid leave days. If a make-up class covered the day, finance can reverse it."],
  ["Net pay", "Basic + allowance + bonus − PF − professional tax − loss of pay."]
];

export const CALL_SCRIPT = [
  "Greet: “Hello, this is <name> from Smart Up, Kakkanad. You enquired about classes for <student> — is this a good time for two minutes?”",
  "Understand: ask the class, board (Kerala State / CBSE), subjects that worry them, and the child's last marks.",
  "Match: explain the batch — live classes chapter by chapter, every class recorded, weekly tests, and a teacher they can message.",
  "Offer: “Would you like a free demo class this week? I can book Saturday.”",
  "Confirm: repeat the day/time, send the WhatsApp confirmation, and record the outcome in the portal (Pending needs a reason)."
];
export const OBJECTIONS = [
  { k: ["fee", "fees", "expensive", "costly", "price", "discount"], t: "“The fee is high”", a: "Break it down per class (₹ per hour), mention the recordings and tests are included, offer instalments over 10 months, and invite them to the free demo first." },
  { k: ["time", "timing", "timings", "evening", "busy", "school"], t: "“Timings don't suit us”", a: "Offer the alternate batch or online classes; every class is recorded, so a missed class is never lost." },
  { k: ["online", "offline", "distance", "far", "travel"], t: "“We prefer online / it's far”", a: "Classes run online and in the centre with the same teacher; the portal shows the live link, recordings and notes." },
  { k: ["think", "later", "discuss", "husband", "wife", "decide"], t: "“We'll think about it”", a: "Agree a follow-up time (“Shall I call you Thursday evening?”), send the brochure on WhatsApp, keep the enquiry Pending with that remark." },
  { k: ["other", "another", "competitor", "already", "tuition"], t: "“Already in another tuition”", a: "Offer a free demo plus a topic test so they can compare; highlight weekly progress reports to parents." },
  { k: ["board", "cbse", "kerala", "state", "syllabus", "ncert", "scert"], t: "“Which board / syllabus?”", a: "We teach both Kerala State (SCERT) and CBSE (NCERT) chapter by chapter in the textbook order — the syllabus page shows every chapter." }
];
export function objection(q) { const t = norm(q); return OBJECTIONS.find(o => o.k.some(k => hit(t, k))) || null; }
export const WHATSAPP = name => `Hello${name ? " " + name : ""}! Thank you for your interest in Smart Up, Kakkanad 🙂\nWe teach Classes 7–12 (Kerala State & CBSE) — live classes, every class recorded, weekly tests and regular progress updates.\nYour free demo class: <day, time>. Location / link: <details>.\nCall or WhatsApp +91 88919 10919 for anything. — Team Smart Up`;

/* ---- Enquiries: is this a real admission lead, and how warm is it? ---- */
const NOT_CUSTOMER = [["job", 4], ["vacancy", 5], ["resume", 5], ["cv", 4], ["teaching post", 5], ["apply for teacher", 5], ["vendor", 5], ["supplier", 5], ["advertis", 4], ["partnership", 4], ["collaboration", 3], ["sponsor", 4], ["seo", 5], ["website design", 5], ["loan", 4], ["test message", 5], ["testing", 3], ["spam", 5]];
const HOT = [["admission", 3], ["join", 3], ["this week", 3], ["immediately", 3], ["urgent", 3], ["asap", 3], ["demo", 3], ["fee", 2], ["fees", 2], ["batch", 2], ["when can", 2], ["start", 2], ["board exam", 3], ["weak in", 2], ["failed", 2], ["low marks", 2], ["crash course", 3], ["entrance", 2], ["neet", 2], ["jee", 2], ["keam", 2]];
const hasP = (t, p) => new RegExp(`(^|[^a-z0-9])${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(t);
export function scoreLead(l) {
  const t = norm([l.name, l.interest, l.question, l.studentName, l.email].join(" "));
  const nc = NOT_CUSTOMER.filter(([p]) => hasP(t, p));
  const ncScore = nc.reduce((a, [, w]) => a + w, 0);
  const why = [];
  let s = 30;
  const hot = HOT.filter(([p]) => hasP(t, p)); s += hot.reduce((a, [, w]) => a + w * 5, 0); if (hot.length) why.push(`mentions ${hot.slice(0, 3).map(h => h[0]).join(", ")}`);
  const cls = (String(l.interest || "") + " " + String(l.question || "")).match(/\b(7|8|9|10|11|12|plus one|plus two)\b/i);
  if (cls) { const c = cls[1].toLowerCase(); if (["10", "12", "plus two"].includes(c)) { s += 20; why.push("board-exam year"); } else { s += 10; why.push("class " + c); } }
  if (/^\+?\d[\d\s-]{8,15}$/.test(String(l.phone || ""))) s += 10; else why.push("phone number looks incomplete");
  if (l.studentName) { s += 8; why.push("gave the student's name"); }
  if (l.email) s += 4;
  s = Math.max(5, Math.min(99, s - ncScore * 8));
  const customer = ncScore < 4;
  const temp = !customer ? "other" : s >= 70 ? "hot" : s >= 45 ? "warm" : "cold";
  return {
    customer, score: s, temp,
    why: customer ? why : [`looks like ${nc.slice(0, 2).map(n => `“${n[0]}”`).join(", ")} — not an admission enquiry`],
    tip: !customer ? "Kept with the admins to decide." : temp === "hot" ? "Call within the hour — ready to join." : temp === "warm" ? "Call today and offer a free demo class." : "Call within 2 days; send the WhatsApp brochure first."
  };
}
