/* Smart Up portal — demo dataset for one academic year (1 April – 31 March).
   Every person and record here is fictional. */
import { today, addDays, dow, eachDay, seeded, avatar, monthKey, parseISO, addMonths, monthStart } from "./util.js";
import { chaptersOf } from "./materials.js";
import { scoreLead } from "./brain.js";

export function academicYear(ref = today()) {
  const y = +ref.slice(0, 4), m = +ref.slice(5, 7);
  const start = m >= 4 ? y : y - 1;
  return { label: `${start}–${String(start + 1).slice(2)}`, start: `${start}-04-01`, end: `${start + 1}-03-31` };
}

const MEET = ["https://meet.google.com/qvx-bkpd-rta", "https://meet.google.com/hzt-mmsc-wpe", "https://meet.google.com/ycg-oqfn-kda"];

/** A few centre events around the day the demo starts (fictional). */
/** Clearly marked samples, so the question bank isn't empty in the demo. An admin removes them in one click. */
export function samplePapers(batches) {
  const out = [], y0 = +academicYear(today()).start.slice(0, 4);
  batches.forEach(b => Object.keys(b.subjects).filter(x => chaptersOf(b, x).length).slice(0, 2).forEach(subject => [1, 2].forEach(back => ["onam", "christmas", "final"].forEach(exam => {
    const y = y0 - back; out.push({ id: `qs_${b.id}_${subject.replace(/\W/g, "")}_${exam}_${y}`, cls: b.cls, board: b.board, subject, exam, year: `${y}–${String(y + 1).slice(2)}`, part: "", sample: true, file: null, key: null, by: { role: "admin", ref: "a1" }, at: Date.now() });
  }))));
  return out;
}
export function demoEvents() {
  const T = today(), next = (wd, min) => { let d = addDays(T, min); while (dow(d) !== wd) d = addDays(d, 1); return d; };
  return [
    { id: "ev1", title: "Staff meeting: term results", date: next(3, 2), time: "14:30", note: "Office. Bring your class averages.", for: "staff" },
    { id: "ev2", title: "Parent and teacher meeting", date: next(6, 7), time: "10:00", note: "Ten minutes with each subject teacher, class by class.", for: "all" },
    { id: "ev3", title: "Model exam registration closes", date: next(5, 12), time: "", note: "For Class 10 and Plus Two.", for: "families" },
    { id: "ev4", title: "Revision camp begins", date: next(1, 16), time: "09:30", note: "Class 10 and Plus Two, five mornings.", for: "all" }
  ];
}

export function buildSeed() {
  const T = today();
  const Y = academicYear(T);
  const rnd = seeded(20262027);
  const pick = a => a[Math.floor(rnd() * a.length)];
  const at = (d, hm = "10:00") => new Date(`${d}T${hm}:00`).getTime();

  /* ---------------- batches (classes) ---------------- */
  const batches = [
    { id: "b10k", name: "Class 10 · Kerala State", short: "10 Kerala", cls: 10, board: "kerala", stream: null, room: "Room 2", fee: 30000,
      subjects: { Mathematics: ["Mathematics"], Physics: ["Physics"], Chemistry: ["Chemistry"], Biology: ["Biology"], "Social Science": ["Social Science I", "Social Science II"], English: [] } },
    { id: "b9c", name: "Class 9 · CBSE", short: "9 CBSE", cls: 9, board: "cbse", stream: null, room: "Room 3", fee: 32000,
      subjects: { Mathematics: ["Ganita Manjari"], Science: ["Exploration"], "Social Science": ["Understanding Society: India and Beyond"], English: [] } },
    { id: "b11ks", name: "Plus One · Kerala State · Science", short: "+1 Kerala Sci", cls: 11, board: "kerala", stream: "sci", room: "Room 4", fee: 42000,
      subjects: { Physics: ["Physics"], Chemistry: ["Chemistry"], Mathematics: ["Mathematics"], Biology: ["Biology (Botany & Zoology)"], "Computer Science": ["Computer Science"] } },
    { id: "b8k", name: "Class 8 · Kerala State", short: "8 Kerala", cls: 8, board: "kerala", stream: null, room: "Room 1", fee: 24000,
      subjects: { Mathematics: ["Mathematics"], "Basic Science": ["Basic Science"], "Social Science": ["Social Science"], English: [] } },
    { id: "b12kc", name: "Plus Two · Kerala State · Commerce", short: "+2 Kerala Com", cls: 12, board: "kerala", stream: "com", room: "Room 5", fee: 40000,
      subjects: { Accountancy: ["Accountancy"], "Business Studies": ["Business Studies"], Economics: ["Economics"], English: [] } }
  ];

  /* ---------------- staff ---------------- */
  const staff = [
    { id: "t1", name: "Priya Raghavan", designation: "Senior Faculty", subjects: ["Mathematics"], phone: "+91 94470 11021", email: "priya.r@smartup.demo", joined: "2021-06-01", base: 38000, allowance: 4000, qual: "M.Sc. Mathematics, B.Ed." },
    { id: "t2", name: "Arun Kumar S", designation: "Faculty", subjects: ["Physics", "Science", "Computer Science"], phone: "+91 94470 11022", email: "arun.k@smartup.demo", joined: "2022-04-11", base: 34000, allowance: 3000, qual: "M.Sc. Physics" },
    { id: "t3", name: "Sreelakshmi V", designation: "Faculty", subjects: ["Chemistry", "Basic Science"], phone: "+91 94470 11023", email: "sree.v@smartup.demo", joined: "2023-06-05", base: 32000, allowance: 3000, qual: "M.Sc. Chemistry, B.Ed." },
    { id: "t4", name: "Joseph Mathew", designation: "Faculty", subjects: ["Biology"], phone: "+91 94470 11024", email: "joseph.m@smartup.demo", joined: "2022-06-01", base: 33000, allowance: 3000, qual: "M.Sc. Zoology" },
    { id: "t5", name: "Nisha Abraham", designation: "Faculty", subjects: ["Social Science"], phone: "+91 94470 11025", email: "nisha.a@smartup.demo", joined: "2024-04-08", base: 30000, allowance: 2500, qual: "M.A. History, B.Ed." },
    { id: "t6", name: "Anjali Das", designation: "Faculty", subjects: ["English"], phone: "+91 94470 11026", email: "anjali.d@smartup.demo", joined: "2023-11-01", base: 30000, allowance: 2500, qual: "M.A. English" },
    { id: "t7", name: "Vinod Menon", designation: "Faculty · Commerce", subjects: ["Accountancy", "Business Studies", "Economics"], phone: "+91 94470 11027", email: "vinod.m@smartup.demo", joined: "2024-06-03", base: 33000, allowance: 3000, qual: "M.Com., B.Ed." },
    // non-teaching departments — no access to student records
    { id: "t8", dept: "finance", name: "Deepa Varma", designation: "Finance Manager", subjects: [], phone: "+91 94470 11028", email: "deepa.v@smartup.demo", joined: "2022-01-10", base: 36000, allowance: 3500, qual: "M.Com., CMA (Inter)" },
    { id: "t9", dept: "it", name: "Rohan Paul", designation: "IT Support Lead", subjects: [], phone: "+91 94470 11029", email: "rohan.p@smartup.demo", joined: "2023-02-01", base: 32000, allowance: 3000, qual: "B.Tech. Computer Science" },
    { id: "t10", dept: "it", name: "Arjun Dev", designation: "IT Support Executive", subjects: [], phone: "+91 94470 11030", email: "arjun.d@smartup.demo", joined: "2025-07-14", base: 24000, allowance: 2000, qual: "Diploma in Computer Engineering" },
    { id: "t11", dept: "marketing", name: "Aswathy Nair", designation: "Marketing Lead", subjects: [], phone: "+91 94470 11031", email: "aswathy.n@smartup.demo", joined: "2023-08-01", base: 28000, allowance: 3000, qual: "MBA (Marketing)" },
    { id: "t12", dept: "marketing", name: "Fahad Ali", designation: "Admissions Counsellor", subjects: [], phone: "+91 94470 11032", email: "fahad.a@smartup.demo", joined: "2024-03-04", base: 22000, allowance: 2500, qual: "BBA" },
    { id: "t13", dept: "marketing", name: "Gayathri Mohan", designation: "Admissions Counsellor", subjects: [], phone: "+91 94470 11033", email: "gayathri.m@smartup.demo", joined: "2024-09-16", base: 22000, allowance: 2500, qual: "B.Com." },
    { id: "t14", dept: "marketing", name: "Jithin Raj", designation: "Tele-counsellor", subjects: [], phone: "+91 94470 11034", email: "jithin.r@smartup.demo", joined: "2025-05-05", base: 20000, allowance: 2000, qual: "B.A. English" }
  ].map((s, i) => ({ dept: "teaching", ...s, photo: avatar(s.name, [262, 205, 32, 140, 340, 12, 180, 300, 220, 160, 330, 20, 250, 100][i]), status: "active" }));

  const admins = [
    { id: "a1", name: "Thomas Kurian", designation: "Centre Administrator", email: "admin@smartup.demo", phone: "+91 88919 10919", photo: avatar("Thomas Kurian", 280) },
    { id: "a2", name: "Meera Joseph", designation: "Academic Director", email: "director@smartup.demo", phone: "+91 88919 10920", photo: avatar("Meera Joseph", 310) }
  ];

  /* ---------------- weekly timetable ---------------- */
  const tt = [];
  const add = (batchId, d, subject, staffId, start, end, mode = "offline", link = "") => {
    const b = batches.find(x => x.id === batchId);
    tt.push({ id: `tt_${batchId}_${d}_${start.replace(":", "")}`, batchId, dow: d, subject, staffId, start, end, mode, link, room: mode === "offline" ? b.room : "" });
  };
  // Class 10 Kerala
  add("b10k", 1, "Mathematics", "t1", "16:00", "17:30"); add("b10k", 1, "Physics", "t2", "17:45", "19:15");
  add("b10k", 2, "Chemistry", "t3", "16:00", "17:30"); add("b10k", 2, "Social Science", "t5", "17:45", "19:15");
  add("b10k", 3, "Mathematics", "t1", "16:00", "17:30"); add("b10k", 3, "Biology", "t4", "17:45", "19:15");
  add("b10k", 4, "Physics", "t2", "16:00", "17:30"); add("b10k", 4, "English", "t6", "17:45", "19:15", "online", MEET[0]);
  add("b10k", 5, "Mathematics", "t1", "16:00", "17:30"); add("b10k", 5, "Chemistry", "t3", "17:45", "19:15");
  add("b10k", 6, "Biology", "t4", "09:30", "11:00"); add("b10k", 6, "Social Science", "t5", "11:15", "12:45");
  // Class 9 CBSE
  add("b9c", 1, "English", "t6", "16:00", "17:30"); add("b9c", 1, "Mathematics", "t1", "17:45", "19:15");
  add("b9c", 2, "Science", "t2", "16:00", "17:30"); add("b9c", 2, "Mathematics", "t1", "17:45", "19:15");
  add("b9c", 3, "Social Science", "t5", "16:00", "17:30"); add("b9c", 3, "Science", "t2", "17:45", "19:15");
  add("b9c", 4, "Mathematics", "t1", "16:00", "17:30"); add("b9c", 4, "Social Science", "t5", "17:45", "19:15");
  add("b9c", 5, "English", "t6", "16:00", "17:30"); add("b9c", 5, "Science", "t2", "17:45", "19:15");
  add("b9c", 6, "Mathematics", "t1", "09:30", "11:00", "online", MEET[1]); add("b9c", 6, "English", "t6", "11:15", "12:45");
  // Plus One Kerala Science
  add("b11ks", 1, "Chemistry", "t3", "16:30", "18:00"); add("b11ks", 1, "Biology", "t4", "18:15", "19:45");
  add("b11ks", 2, "Biology", "t4", "16:30", "18:00"); add("b11ks", 2, "Physics", "t2", "18:15", "19:45");
  add("b11ks", 3, "Chemistry", "t3", "16:30", "18:00"); add("b11ks", 3, "Mathematics", "t1", "18:15", "19:45");
  add("b11ks", 4, "Biology", "t4", "16:30", "18:00"); add("b11ks", 4, "Computer Science", "t2", "18:15", "19:45", "online", MEET[2]);
  add("b11ks", 5, "Biology", "t4", "16:30", "18:00");
  add("b11ks", 6, "Physics", "t2", "09:30", "11:00"); add("b11ks", 6, "Chemistry", "t3", "11:15", "12:45");
  // Class 8 Kerala
  add("b8k", 1, "Social Science", "t5", "16:00", "17:30"); add("b8k", 1, "English", "t6", "17:45", "19:15");
  add("b8k", 2, "Mathematics", "t1", "16:00", "17:30"); add("b8k", 2, "Basic Science", "t3", "17:45", "19:15");
  add("b8k", 3, "English", "t6", "16:00", "17:30"); add("b8k", 3, "Social Science", "t5", "17:45", "19:15");
  add("b8k", 4, "Basic Science", "t3", "16:00", "17:30"); add("b8k", 4, "Mathematics", "t1", "17:45", "19:15");
  add("b8k", 5, "Social Science", "t5", "16:00", "17:30"); add("b8k", 5, "English", "t6", "17:45", "19:15");
  add("b8k", 6, "Basic Science", "t3", "09:30", "11:00");
  // Plus Two Kerala Commerce
  add("b12kc", 1, "Accountancy", "t7", "16:30", "18:00"); add("b12kc", 2, "Business Studies", "t7", "16:30", "18:00"); add("b12kc", 2, "English", "t6", "18:15", "19:45");
  add("b12kc", 3, "Economics", "t7", "16:30", "18:00"); add("b12kc", 4, "Accountancy", "t7", "16:30", "18:00"); add("b12kc", 5, "Business Studies", "t7", "16:30", "18:00");
  add("b12kc", 6, "Economics", "t7", "09:30", "11:00", "online", MEET[1].replace("hzt", "kpc"));
  // what each teacher may see: the classes and subjects the admin assigned (here: from the timetable)
  staff.filter(s => s.dept === "teaching").forEach(s => {
    const mine = tt.filter(x => x.staffId === s.id);
    s.access = { batchIds: [...new Set(mine.map(x => x.batchId))], subjects: [...new Set([...s.subjects, ...mine.map(x => x.subject)])] };
  });

  /* ---------------- holidays ---------------- */
  const y0 = +Y.start.slice(0, 4);
  const holidays = {
    [`${y0}-04-14`]: "Vishu", [`${y0}-05-01`]: "May Day", [`${y0}-08-15`]: "Independence Day",
    [`${y0}-08-25`]: "Onam break", [`${y0}-08-26`]: "Thiruvonam", [`${y0}-08-27`]: "Onam break",
    [`${y0}-10-02`]: "Gandhi Jayanti", [`${y0}-11-01`]: "Kerala Piravi", [`${y0}-12-25`]: "Christmas",
    [`${y0 + 1}-01-01`]: "New Year", [`${y0 + 1}-01-26`]: "Republic Day"
  };
  const classStart = addDays(Y.start, 5); // first classes the first Monday-ish after 1 April

  /* ---------------- students & parents ---------------- */
  const roster = {
    b10k: ["Ananya Menon", "Aditya Nair", "Fathima Rasheed", "Joel Thomas", "Meera Krishnan", "Arjun Varghese", "Diya Joseph", "Rahul Pillai", "Sneha Babu", "Mohammed Shaan"],
    b9c: ["Nikhil George", "Aisha Kareem", "Gautham Suresh", "Riya Philip", "Harikrishnan P", "Sara Mathew", "Aman Ali", "Devika Ramesh"],
    b11ks: ["Abhinav Raj", "Lakshmi Priya", "Basil Joy", "Nandana S", "Irfan Hussain", "Gopika Anil", "Kevin Jose", "Theertha M"],
    b8k: ["Adhil Muhammed", "Krishnendu R", "Alan Varghese", "Hiba Fathima", "Vaishnav K", "Ann Mariya", "Sidharth Menon"],
    b12kc: ["Aleena Shaji", "Rohit Menon", "Fidha Nasrin", "Jeevan Thomas", "Parvathy R", "Ashwin Babu"]
  };
  const parentNames = {
    "Ananya Menon": "Rekha Menon", "Nikhil George": "Bindu George"
  };
  const students = [], parents = [];
  let n = 1;
  Object.entries(roster).forEach(([bid, names]) => names.forEach((name, i) => {
    const id = n === 1 ? "s1" : bid === "b9c" && i === 0 ? "s2" : `s${n + 100}`;
    const pid = id === "s1" ? "p1" : id === "s2" ? "p2" : `p${n + 100}`;
    let joined = classStart;
    if (name === "Sneha Babu") joined = addDays(classStart, 35);      // joined about a month late
    if (name === "Alan Varghese") joined = addDays(classStart, 70);  // joined two months late
    const last = name.split(" ").slice(-1)[0];
    const pname = parentNames[name] || (rnd() > 0.5 ? "Mr. " : "Mrs. ") + (["Suresh", "Latha", "Joseph", "Shameer", "Divya", "Anil", "Mini", "Biju", "Sindhu", "Rajesh"][Math.floor(rnd() * 10)]) + " " + last;
    students.push({
      id, name, batchId: bid, parentId: pid, admNo: `SU-${String(y0).slice(2)}-${String(n).padStart(4, "0")}`,
      dob: `${y0 - (bid === "b12kc" ? 17 : bid === "b11ks" ? 16 : bid === "b10k" ? 15 : bid === "b9c" ? 14 : 13)}-${String(1 + Math.floor(rnd() * 12)).padStart(2, "0")}-${String(1 + Math.floor(rnd() * 27)).padStart(2, "0")}`,
      school: pick(["St. Mary's HSS", "Govt. HSS Kakkanad", "Bhavan's Vidya Mandir", "Rajagiri Public School", "Govt. VHSS Thrikkakara", "Holy Family HSS"]),
      joined, status: "active", ability: name === "Ananya Menon" ? (rnd(), 0.74) : 0.45 + rnd() * 0.5, reliability: 0.8 + rnd() * 0.18, createdBy: "a1", approvedBy: "a1", createdAt: at(addDays(joined, -3))
    });
    parents.push({ id: pid, name: pname, phone: `+91 9${Math.floor(100000000 + rnd() * 899999999)}`, email: `${pname.split(" ").slice(-2).join(".").toLowerCase().replace(/[^a-z.]/g, "")}@mail.demo`, studentIds: [id], status: "active" });
    n++;
  }));
  // a new admission waiting for admin approval
  students.push({ id: "s900", name: "Riya Thomas", batchId: "b8k", parentId: "p900", admNo: "SU-PENDING", dob: `${y0 - 13}-02-11`, school: "Assumption HSS", joined: today(), status: "pending", ability: 0.7, reliability: 0.95, createdBy: "t1", createdAt: Date.now() - 3 * 3600e3 });
  parents.push({ id: "p900", name: "Mrs. Jaya Thomas", phone: "+91 9846012345", email: "jaya.thomas@mail.demo", studentIds: ["s900"], status: "pending" });

  /* ---------------- attendance (per class day) ---------------- */
  const attendance = {}, attMeta = {};
  const end = addDays(T, -1);
  batches.forEach(b => {
    attendance[b.id] = {};
    const days = new Set(tt.filter(x => x.batchId === b.id).map(x => x.dow));
    eachDay(classStart, end, d => {
      if (!days.has(dow(d)) || holidays[d]) return;
      const row = {};
      students.filter(s => s.batchId === b.id && s.status === "active").forEach(s => {
        if (d < s.joined) { row[s.id] = "NJ"; return; }
        const r = rnd();
        row[s.id] = r < s.reliability ? "P" : r < s.reliability + 0.05 ? "L" : "A";
      });
      attendance[b.id][d] = row;
      const first = tt.find(x => x.batchId === b.id && x.dow === dow(d));
      attMeta[`${b.id}|${d}`] = { by: first.staffId, at: at(d, "17:20") };
    });
  });

  /* ---------------- staff check-ins ---------------- */
  const staffLog = [];
  eachDay(addDays(T, -45), T, d => {
    if (holidays[d] || dow(d) === 0) return;
    staff.forEach(s => {
      if (s.dept !== "teaching") { // office hours, Monday–Saturday
        if (d === T) { if (new Date().getHours() >= 10) staffLog.push({ staffId: s.id, date: d, in: rnd() < 0.15 ? "09:41" : "09:2" + Math.floor(rnd() * 9), out: "" }); return; }
        staffLog.push({ staffId: s.id, date: d, in: rnd() < 0.08 ? "09:47" : "09:2" + Math.floor(rnd() * 9), out: dow(d) === 6 ? "14:00" : "17:3" + Math.floor(rnd() * 9) });
        return;
      }
      if (!tt.some(x => x.staffId === s.id && x.dow === dow(d))) return;
      if (d === T) { // today's check-ins for staff whose first class is close or under way
        const first = tt.filter(x => x.staffId === s.id && x.dow === dow(d)).map(x => x.start).sort()[0];
        const [h, m] = first.split(":").map(Number); const at25 = h * 60 + m - 25;
        const now = new Date().getHours() * 60 + new Date().getMinutes();
        if (now >= at25) staffLog.push({ staffId: s.id, date: d, in: `${String(Math.floor(at25 / 60)).padStart(2, "0")}:${String(at25 % 60).padStart(2, "0")}`, out: "" });
        return;
      }
      const sat = dow(d) === 6;
      const late = rnd() < 0.1;
      staffLog.push({ staffId: s.id, date: d, in: sat ? (late ? "09:28" : "09:05") : (late ? "15:58" : "15:35"), out: sat ? "13:05" : "19:40" });
    });
  });

  /* ---------------- exams & marks ---------------- */
  const exams = [];
  let ex = 1;
  const unitMonths = [];
  for (let m = 0; m < 12; m++) unitMonths.push(addMonths(Y.start, m));
  batches.forEach(b => {
    Object.keys(b.subjects).forEach((sub, si) => {
      unitMonths.forEach((ms, mi) => {
        const date = addDays(ms, 12 + si);
        const isTerm = mi === 4 || mi === 8; // August (Onam) and December (Christmas)
        const title = mi === 4 ? "Onam Term Exam" : mi === 8 ? "Christmas Term Exam" : `Unit Test ${mi + 1 - (mi > 4 ? 1 : 0)}`;
        if (mi === 8) { // Christmas exams: upcoming in mid December
          const cdate = addDays(ms, 16 + si);
          exams.push({ id: `e${ex++}`, batchId: b.id, subject: sub, title, type: "term", date: cdate, start: "10:00", max: 100, status: cdate < T ? "completed" : "upcoming", marks: {}, by: tt.find(x => x.batchId === b.id && x.subject === sub)?.staffId || "t1" });
          return;
        }
        if (date >= T || mi > 8) return;
        const max = isTerm ? 100 : 50;
        const marks = {};
        const chs = chaptersOf(b, sub).map(c => c.name);
        const unitNo = mi + 1 - (mi > 4 ? 1 : 0);
        const covers = isTerm ? [] : chs.length ? chs.slice(Math.floor(((unitNo - 1) * chs.length) / 10), Math.max(Math.floor(((unitNo - 1) * chs.length) / 10) + 1, Math.floor((unitNo * chs.length) / 10))) : [`Unit ${unitNo}`];
        const chSkill = {}; covers.forEach((c, ci) => { chSkill[c] = (rnd() - 0.5) * 0.35; });
        students.filter(s => s.batchId === b.id && s.status === "active" && s.joined <= date).forEach(s => {
          const sk = covers.length ? covers.reduce((a, c) => a + chSkill[c], 0) / covers.length : 0;
          const v = Math.max(0.12, Math.min(0.99, s.ability + sk * 0.6 + (rnd() - 0.5) * 0.24 + mi * 0.008));
          marks[s.id] = Math.round(v * max);
        });
        exams.push({ id: `e${ex++}`, batchId: b.id, subject: sub, title: isTerm || !chs.length ? title : `${title} · ${covers[0]}`, chapters: covers, type: isTerm ? "term" : "unit", date, start: "16:00", max, status: "published", marks, by: tt.find(x => x.batchId === b.id && x.subject === sub)?.staffId || "t1", publishedAt: at(addDays(date, 3)) });
      });
    });
  });
  // exam papers already uploaded for the demo child's latest published exams
  const papers = {};
  exams.filter(e => e.batchId === "b10k" && e.status === "published").slice(-6).forEach(e => { papers[`${e.id}|s1`] = "demo"; });
  const paperReq = [];
  const lastMaths = exams.filter(e => e.batchId === "b10k" && e.subject === "Mathematics" && e.status === "published").slice(-1)[0];
  const lastPhys = exams.filter(e => e.batchId === "b10k" && e.subject === "Physics" && e.status === "published").slice(-1)[0];
  if (lastMaths) paperReq.push({ id: "pr1", examId: lastMaths.id, studentId: "s1", by: { role: "parent", ref: "p1" }, at: Date.now() - 86400e3 * 2, status: "approved", decidedBy: "t1", decidedAt: Date.now() - 86400e3 });
  if (lastPhys) paperReq.push({ id: "pr2", examId: lastPhys.id, studentId: "s1", by: { role: "parent", ref: "p1" }, at: Date.now() - 3600e3 * 5, status: "pending" });

  /* ---------------- invoices & payments ---------------- */
  const invoices = [], approvals = [];
  let inv = 1;
  const modes = ["UPI", "UPI", "Cash", "Card", "Bank transfer"];
  students.filter(s => s.status === "active").forEach(s => {
    const b = batches.find(x => x.id === s.batchId);
    const inst = Math.round(b.fee / 10);
    for (let m = 0; m < 10; m++) {
      const ms = addMonths(Y.start, m);
      if (ms > T) break;
      if (ms < monthStart(s.joined)) continue;
      const due = addDays(ms, 14);
      const id = `inv${inv}`;
      const rec = { id, no: `SU/${Y.label.replace("–", "-")}/${String(inv).padStart(4, "0")}`, studentId: s.id, title: `Tuition fee · ${parseISO(ms).toLocaleString("en-IN", { month: "long" })} instalment`, items: [{ d: `${b.name} — monthly tuition (instalment ${m + 1} of 10)`, amt: inst }], total: inst, issued: ms, due, status: "unpaid", createdBy: "a1", createdAt: at(ms, "09:00") };
      const overdueStudent = ["Rahul Pillai", "Gautham Suresh", "Kevin Jose"].includes(s.name);
      const isCurrent = monthKey(ms) === monthKey(T);
      if (!isCurrent && !(overdueStudent && m === Math.floor(((parseISO(T) - parseISO(Y.start)) / 86400000) / 30.5) - 1)) {
        const pd = addDays(ms, Math.floor(rnd() * 12) + 1);
        rec.status = "paid";
        rec.payment = { mode: pick(modes), ref: "TXN" + Math.floor(1e9 + rnd() * 8e9), date: pd, amount: inst, by: pick(["t1", "a1"]), at: at(pd, "18:10") };
        rec.approval = { by: "a1", at: at(addDays(pd, 1), "11:00") };
      }
      if (isCurrent && !overdueStudent && s.id !== "s1" && !["Aditya Nair", "Meera Krishnan"].includes(s.name) && rnd() < 0.55 && T > addDays(ms, 1)) {
        const pd = addDays(ms, 1 + Math.floor(rnd() * Math.max(1, (parseISO(T) - parseISO(ms)) / 864e5 - 1)));
        rec.status = "paid";
        rec.payment = { mode: pick(modes), ref: "TXN" + Math.floor(1e9 + rnd() * 8e9), date: pd, amount: inst, by: pick(["t1", "a1"]), at: at(pd, "18:10") };
        rec.approval = { by: "a1", at: at(pd, "19:30") };
      }
      if (isCurrent && ["Aditya Nair", "Meera Krishnan"].includes(s.name)) {
        rec.status = "pending";
        rec.payment = { mode: "UPI", ref: "UPI" + Math.floor(1e11 + rnd() * 8e11), date: addDays(T, -1), amount: inst, by: "t1", at: Date.now() - 3600e3 * 20 };
        approvals.push({ id: `ap${inv}`, type: "payment", ref: id, by: { role: "staff", ref: "t1" }, at: rec.payment.at, status: "pending" });
      }
      invoices.push(rec); inv++;
    }
  });
  approvals.push({ id: "ap_new1", type: "account", ref: "s900", by: { role: "staff", ref: "t1" }, at: Date.now() - 3 * 3600e3, status: "pending" });

  /* ---------------- salary (payslips) ---------------- */
  const payslips = [];
  staff.forEach(s => {
    for (let m = 0; m < 12; m++) {
      const ms = addMonths(Y.start, m);
      if (monthKey(ms) >= monthKey(T)) break;
      const pf = Math.round(s.base * 0.12), pt = 200;
      const lop = rnd() < 0.12 ? Math.round(s.base / 26) : 0;
      payslips.push({ id: `ps_${s.id}_${monthKey(ms)}`, staffId: s.id, month: monthKey(ms), basic: s.base, allowance: s.allowance, bonus: m === 4 ? 3000 : 0, pf, pt, lop, net: s.base + s.allowance + (m === 4 ? 3000 : 0) - pf - pt - lop, status: "paid", paidOn: addDays(addMonths(ms, 1), 0), preparedBy: "t8", approvedBy: "a1" });
    }
  });

  /* ---------------- schedule change for today (demo of live updates) ---------------- */
  const overrides = {};
  const todays = tt.filter(x => x.batchId === "b10k" && x.dow === dow(T));
  if (todays[0] && !holidays[T]) {
    const s0 = todays[0];
    const mins = s0.end.split(":").map(Number).reduce((h, m) => h * 60 + m) + 15;
    const newEnd = `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
    overrides[`${s0.id}|${T}`] = { end: newEnd, note: "Extended by 15 minutes for revision before the Christmas exam.", by: s0.staffId, at: Date.now() - 2 * 3600e3 };
  }

  /* ---------------- notices ---------------- */
  const xmas = exams.filter(e => e.batchId === "b10k" && e.title === "Christmas Term Exam").sort((a, b) => a.date.localeCompare(b.date));
  const notices = [
    { id: "n1", title: "Christmas term exams begin " + (xmas[0] ? new Date(xmas[0].date).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "next week"), body: "The full timetable is in Exams. Bring your hall ticket and reach 15 minutes early. Revision classes continue as scheduled.", level: "urgent", batchIds: ["b10k"], roles: ["student", "parent"], by: { role: "staff", ref: "t1" }, at: Date.now() - 26 * 3600e3, until: addDays(T, 10) },
    { id: "n2", title: "No classes on 25 December", body: "Smart Up will be closed for Christmas. Classes resume on 26 December as per the timetable.", level: "info", batchIds: ["all"], roles: ["student", "parent"], by: { role: "admin", ref: "a1" }, at: Date.now() - 3 * 86400e3, until: `${y0}-12-26` },
    { id: "n3", title: "Plus One: practical record submission", body: "Submit Chemistry and Physics practical records by Friday.", level: "info", batchIds: ["b11ks"], roles: ["student", "parent"], by: { role: "staff", ref: "t3" }, at: Date.now() - 2 * 86400e3, until: addDays(T, 5) }
  ];

  /* ---------------- materials uploaded by staff ---------------- */
  const materials = [
    { id: "m1", batchId: "b10k", subject: "Mathematics", chapter: "Arithmetic Sequences", title: "Worked examples — sum of n terms", kind: "notes", by: "t1", at: Date.now() - 20 * 86400e3 },
    { id: "m2", batchId: "b10k", subject: "Physics", chapter: "Sound Waves", title: "Board photo — wave properties summary", kind: "notes", by: "t2", at: Date.now() - 9 * 86400e3 },
    { id: "m3", batchId: "b10k", subject: "Chemistry", chapter: "Electrochemistry", title: "Practice worksheet (20 questions)", kind: "notes", by: "t3", at: Date.now() - 4 * 86400e3 },
    { id: "m4", batchId: "b10k", subject: "Mathematics", chapter: "Statistics", title: "Christmas exam revision sheet", kind: "notes", by: "t1", at: Date.now() - 86400e3 }
  ];

  /* ---------------- feedback, assistance, messages ---------------- */
  const feedback = [];
  const comments = ["Very clear explanation", "Please go a bit slower", "Loved the examples", "More practice problems please", "Board work was hard to read", "Great revision session", "", "", ""];
  eachDay(addDays(T, -30), addDays(T, -1), d => {
    if (holidays[d]) return;
    tt.filter(x => x.dow === dow(d)).forEach(x => {
      const k = Math.floor(rnd() * 3);
      for (let i = 0; i < k; i++) {
        const base = x.staffId === "t5" ? 3.4 : x.staffId === "t1" ? 4.5 : 4.1;
        const r = () => Math.max(1, Math.min(5, Math.round(base + (rnd() - 0.5) * 2)));
        feedback.push({ id: `fb${feedback.length + 1}`, sessionKey: `${x.id}|${d}`, batchId: x.batchId, subject: x.subject, staffId: x.staffId, date: d, ratings: { overall: r(), clarity: r(), pace: r() }, comment: pick(comments), at: at(d, "19:30") });
      }
    });
  });
  const assist = [
    { id: "as1", studentId: "s1", staffId: "t1", subject: "Mathematics", text: "I didn't understand how to find the 20th term when the common difference is negative. Can you explain once more?", status: "answered", at: Date.now() - 3 * 86400e3, replies: [{ from: "staff", ref: "t1", text: "Use xₙ = x₁ + (n−1)d with d negative. I've uploaded worked examples in Study materials → Arithmetic Sequences. We'll do two more in Friday's class.", at: Date.now() - 2.8 * 86400e3 }] },
    { id: "as2", studentId: "s1", staffId: "t2", subject: "Physics", text: "Could we have an extra doubt session on lenses before the exam?", status: "open", at: Date.now() - 5 * 3600e3, replies: [] }
  ];
  const threads = [
    { id: "th1", kind: "parent-staff", a: { role: "parent", ref: "p1" }, b: { role: "staff", ref: "t1" }, subject: "Ananya — Maths revision plan", priority: "normal", status: "open", msgs: [
      { from: { role: "parent", ref: "p1" }, text: "Hello ma'am, could you suggest how Ananya should prepare for the Christmas exam in Maths?", at: Date.now() - 2 * 86400e3 },
      { from: { role: "staff", ref: "t1" }, text: "Hello! She should revise Arithmetic Sequences and Statistics first — the revision sheet is uploaded. Her last unit test was good; focus on speed.", at: Date.now() - 1.9 * 86400e3 }
    ] },
    { id: "th2", kind: "staff-admin", a: { role: "staff", ref: "t2" }, b: { role: "admin", ref: "a1" }, subject: "Projector in Room 2 not working", priority: "urgent", status: "open", msgs: [
      { from: { role: "staff", ref: "t2" }, text: "The projector in Room 2 stopped working during class. I need it for tomorrow's Physics revision with Class 10. Please arrange a replacement.", at: Date.now() - 40 * 60e3 }
    ] },
    { id: "th3", kind: "staff-admin", a: { role: "staff", ref: "t5" }, b: { role: "admin", ref: "a1" }, subject: "Leave request — 19 December", priority: "normal", status: "open", msgs: [
      { from: { role: "staff", ref: "t5" }, text: "Requesting one day of leave on 19 December for a family function. I will take a make-up class on Saturday.", at: Date.now() - 26 * 3600e3 }
    ] },
    { id: "th4", kind: "staff-admin", a: { role: "staff", ref: "t4" }, b: { role: "admin", ref: "a1" }, subject: "November payslip — loss of pay looks wrong", priority: "normal", status: "open", msgs: [
      { from: { role: "staff", ref: "t4" }, text: "My November payslip shows one day loss of pay, but I took the extra Saturday class instead of the leave day. Net salary credited is less than expected. Can this be corrected?", at: Date.now() - 5 * 3600e3 }
    ] },
    { id: "th5", kind: "staff-admin", a: { role: "staff", ref: "t6" }, b: { role: "admin", ref: "a1" }, subject: "Parent asking about admission for younger son", priority: "normal", status: "open", msgs: [
      { from: { role: "staff", ref: "t6" }, text: "A parent from Class 10 asked about admission for her younger son in Class 8 (CBSE) — she wants a demo class and the fee details. Her number is +91 90000 12345. Could someone from admissions call her?", at: Date.now() - 2.5 * 3600e3 }
    ] }
  ];
  const complaints = [{ id: "c1", parentId: "p1", studentId: "s1", category: "Facilities", priority: "normal", text: "The waiting area for parents gets very crowded at 7:30 PM pick-up.", status: "resolved", at: Date.now() - 40 * 86400e3, response: "Thank you — we have added seating near the entrance and staggered class end times by 15 minutes.", respondedAt: Date.now() - 37 * 86400e3 }];
  const reviews = [];
  const plans = [];
  staff.forEach(s => {
    const mine = tt.filter(x => x.staffId === s.id);
    const uniq = [...new Map(mine.map(x => [x.batchId + x.subject, x])).values()];
    uniq.slice(0, 3).forEach((x, i) => plans.push({ id: `pl_${s.id}_${i}`, staffId: s.id, batchId: x.batchId, subject: x.subject, week: addDays(T, -dow(T) + 1 + (i === 2 ? 7 : 0)), chapter: "", objectives: i === 2 ? "Revision + previous year questions" : "Complete chapter exercises and class test", status: i === 0 ? "done" : "planned" }));
  });
  const resources = [
    { id: "r1", title: "Staff handbook 2026–27", kind: "doc", body: "Working hours, leave policy, conduct, safeguarding and escalation contacts." },
    { id: "r2", title: "Fee collection policy", kind: "doc", body: "Fees are recorded only against an invoice. Each payment entry needs the receipt or transaction reference and is final only after admin approval." },
    { id: "r3", title: "Exam & evaluation guidelines", kind: "doc", body: "Unit tests: 50 marks, term exams: 100 marks. Publish marks within 5 working days. Upload answer scripts before publishing." },
    { id: "r4", title: "Online class checklist", kind: "doc", body: "Share the meeting link in the portal (mandatory), start 5 minutes early, record the session, mark attendance after class." },
    { id: "r5", title: "SCERT textbooks (official)", kind: "link", url: "https://samagra.kite.kerala.gov.in/" },
    { id: "r6", title: "NCERT textbooks (official)", kind: "link", url: "https://ncert.nic.in/textbook.php" }
  ];

  /* ---------------- activity & login history ---------------- */
  const logins = [];
  [["staff", "t1"], ["staff", "t3"], ["staff", "t2"], ["parent", "p1"], ["student", "s1"], ["admin", "a1"], ["parent", "p2"], ["student", "s2"], ["staff", "t4"]].forEach(([role, ref], i) => {
    logins.push({ at: Date.now() - (i + 1) * 47 * 60e3, role, ref, ok: true, device: i % 2 ? "Android · Chrome" : "Windows · Edge" });
  });
  logins.push({ at: Date.now() - 5 * 3600e3, role: "parent", ref: null, user: "parent9", ok: false, device: "Android · Chrome" });
  const audit = [
    { id: "au1", at: Date.now() - 3 * 3600e3, actor: { role: "staff", ref: "t1" }, action: "Created admission", detail: "Riya Thomas (Class 8 · Kerala State) — sent for admin approval" },
    { id: "au2", at: Date.now() - 20 * 3600e3, actor: { role: "staff", ref: "t1" }, action: "Recorded payment", detail: "Aditya Nair — UPI — sent for admin approval" },
    { id: "au3", at: Date.now() - 26 * 3600e3, actor: { role: "staff", ref: "t1" }, action: "Published notice", detail: "Christmas term exams (urgent) → Class 10 · Kerala State" },
    { id: "au4", at: Date.now() - 2 * 3600e3, actor: { role: "staff", ref: "t1" }, action: "Changed class time", detail: "Class 10 · Kerala State, Mathematics today — end time extended by 15 min" }
  ];
  const notifications = [
    { id: "nt1", to: { role: "parent", ref: "p1" }, text: "Today's Mathematics class now ends 15 minutes later.", at: Date.now() - 2 * 3600e3, read: false, link: "schedule" },
    { id: "nt2", to: { role: "student", ref: "s1" }, text: "Today's Mathematics class now ends 15 minutes later.", at: Date.now() - 2 * 3600e3, read: false, link: "schedule" },
    { id: "nt3", to: { role: "parent", ref: "p1" }, text: "Mathematics answer script is ready to view.", at: Date.now() - 86400e3, read: true, link: "papers" }
  ];
  const incidents = [{ id: "in1", at: Date.now() - 6 * 86400e3, level: "warning", source: "Sentinel", message: "Online class on Thursday had no meeting link for 10 minutes after a timetable edit.", fix: "Link added by Anjali Das. Online classes now require a link before saving.", status: "resolved" }];

  /* ---------------- enquiries (leads) from the website and the front desk ---------------- */
  const leadNames = ["Anitha Prakash", "Shibu Varghese", "Reshma Nair", "Manoj Kumar", "Lissy Thomas", "Habeeb Rahman", "Sunitha Raj", "Prasanth Menon", "Jincy Mathew", "Rajeev Pillai",
    "Sajna Basheer", "Vineeth Mohan", "Deepthi Suresh", "Ajith Kumar", "Nimmy Joseph", "Shameem Ali", "Bindhu Sasi", "Renjith Raveendran", "Asha George", "Faisal Karim",
    "Smitha Anil", "Kiran Das", "Sherin Jacob", "Mahesh Babu", "Neethu Krishnan", "Abdul Latheef", "Sreeja Gopan", "Tony Antony", "Haritha Unni", "Muneer Hassan", "Divya Pradeep", "Santhosh Kumar"];
  const interests = ["Class 10 · Kerala State", "Class 9 · CBSE", "Plus One · Kerala State · Science", "Class 8 · Kerala State", "Plus Two · Kerala State · Commerce", "Class 10 · CBSE", "Plus One · CBSE · Science", "Class 7 · Kerala State", "Help me choose"];
  const sources = ["Website enquiry form", "Website enquiry form", "Website enquiry form", "Walk-in", "Phone call", "Instagram", "Referral"];
  const questions = ["What are the batch timings for evening classes?", "Is there a demo class this week?", "Fee details and instalment options please", "Do you have online classes?", "My son needs help mainly in Maths", "", "", "Looking for crash course before board exam"];
  const mk = ["t11", "t12", "t13", "t14"];
  const remarksPending = ["Did not pick up — will try again tomorrow", "Asked to call after 6 PM", "Busy, call back on Saturday", "Switched off", "Will discuss with spouse and confirm"];
  const remarksReview = ["Interested — demo class booked for Saturday", "Visiting the centre with the student next week", "Comparing with another centre; sent fee structure on WhatsApp", "Wants Physics + Maths only; checking with academics"];
  const remarksDone = ["Joined — admission completed", "Not interested — joined school tuition", "Joined Class 10 batch", "Wrong number", "Not interested this year", "Admission done, fees paid"];
  const leads = leadNames.map((name, i) => {
    const age = i < 6 ? rnd() * 1.2 : i < 10 ? 3.5 + rnd() * 3 : 1.5 + rnd() * 40;   // first leads are fresh, the next few untouched for >3 days
    const atL = Date.now() - age * 864e5;
    const L = { id: `ld${i + 1}`, at: atL, lastAt: atL, source: i < 6 ? "Website enquiry form" : pick(sources), name, phone: `+91 90000 ${String(10000 + i * 137).slice(0, 5)}`, email: rnd() < 0.4 ? name.toLowerCase().replace(/[^a-z]+/g, ".") + "@mail.demo" : "",
      interest: pick(interests), question: pick(questions), studentName: rnd() < 0.5 ? pick(["Arya", "Nevin", "Diya", "Adwaith", "Sana", "Alan", "Gowri", "Ishaan"]) + " " + name.split(" ").slice(-1)[0] : "", school: "",
      status: "pending", shared: false, claimedBy: null, calls: 0, history: [{ at: atL, by: { role: "system", ref: null }, action: "Enquiry received", remark: "" }] };
    L.ai = { ...scoreLead(L), at: atL };
    if (i < 3 && L.ai.customer) { L.shared = true; L.sharedAt = atL + 60e3; L.sharedBy = "ai"; L.lastAt = L.sharedAt; L.history.push({ at: L.sharedAt, by: { role: "ai", ref: null }, action: "Sent to marketing by Smart Up AI", remark: `${L.ai.temp.toUpperCase()} lead (${L.ai.score}/100)${L.ai.why.length ? " — " + L.ai.why.join(", ") : ""}. ${L.ai.tip}` }); }
    if (i >= 3) { L.shared = true; L.sharedAt = atL + 3600e3; L.sharedBy = "a1"; L.history.push({ at: L.sharedAt, by: { role: "admin", ref: "a1" }, action: "Sent to marketing team", remark: "" }); L.lastAt = L.sharedAt; }
    if (i >= 10) {
      const who = mk[i % 4]; const t1 = atL + (2 + rnd() * 20) * 3600e3;
      L.claimedBy = who; L.claimedAt = t1; L.calls = 1 + Math.floor(rnd() * 2); L.lastCallAt = t1;
      const r = rnd(); const st = i < 14 ? "pending" : r < 0.35 ? "review" : "completed";
      const remark = st === "pending" ? pick(remarksPending) : st === "review" ? pick(remarksReview) : pick(remarksDone);
      L.status = st; L.lastAt = Math.min(Date.now() - 3600e3, t1);
      L.history.push({ at: t1, by: { role: "staff", ref: who }, action: "Called", status: st, remark });
      if (i < 14) L.lastAt = Date.now() - (0.3 + rnd()) * 864e5; // recently followed up, not overdue
    }
    return L;
  });
  { // one enquiry that isn't a customer: the AI keeps it with the admins
    const atV = Date.now() - 2.2 * 3600e3;
    const V = { id: "ld_vendor", at: atV, lastAt: atV, source: "Website enquiry form", name: "BrightAds Digital", phone: "+91 90000 55501", email: "hello@brightads.demo", interest: "Help me choose", question: "We offer SEO, Instagram ads and website design for coaching centres. Can we schedule a call?", studentName: "", school: "", status: "pending", shared: false, claimedBy: null, calls: 0, history: [{ at: atV, by: { role: "system", ref: null }, action: "Enquiry received", remark: "" }] };
    V.ai = { ...scoreLead(V), at: atV }; V.history.push({ at: atV + 30e3, by: { role: "ai", ref: null }, action: "Kept for the admins", remark: V.ai.why.join(", ") });
    leads.push(V);
  }
  leads.sort((a, b) => b.at - a.at);

  /* ---------------- teacher reviews of exams ---------------- */
  const examReviews = {};
  const REV = [
    ["Neat working and correct method in most questions.", "Lost marks on units and the last step of long answers.", "Re-do the textbook exercise questions of this chapter, timing yourself — 20 minutes for the long answers. Write units in every final answer."],
    ["Good understanding of the concepts; diagrams are clear.", "Two definitions were incomplete and one numerical was left out.", "Make a one-page summary of definitions and revise it before every class. Attempt every question — partial marks count."],
    ["Strong start — first section fully correct.", "Careless mistakes in calculation under time pressure.", "Practise 10 mixed problems daily for a week and check each answer once before moving on."]
  ];
  students.filter(st => st.status === "active").slice(0, 12).forEach((st, si) => {
    const mine = exams.filter(e => e.batchId === st.batchId && e.status === "published" && e.marks[st.id] != null).sort((a, b) => b.date.localeCompare(a.date)).slice(0, si < 3 ? 3 : 1);
    mine.forEach((e, k) => { const [a, b2, c] = REV[(si + k) % REV.length]; papers[`${e.id}|${st.id}`] ||= "demo"; examReviews[`${e.id}|${st.id}`] = { examId: e.id, studentId: st.id, remarks: `${Math.round((e.marks[st.id] / e.max) * 100)}% — ${a}`, strengths: a, improve: b2, suggestions: c, share: true, by: e.by, at: Date.now() - (k + 1) * 2.5 * 864e5, seen: k > 0 }; });
  });

  /* ---------------- IT support tickets ---------------- */
  const tickets = [
    { id: "tk1", dept: "it", title: "Wi-Fi drops in Room 3 during online classes", detail: "Connection drops every 20–30 minutes; students get disconnected from the meeting.", priority: "urgent", reporter: { role: "staff", ref: "t1" }, at: Date.now() - 4.2 * 864e5, forwardedBy: "a1", forwardedAt: Date.now() - 4.1 * 864e5, status: "progress", claimedBy: "t10", claimedAt: Date.now() - 3.9 * 864e5, escalated: true,
      history: [{ at: Date.now() - 4.1 * 864e5, by: { role: "admin", ref: "a1" }, action: "Forwarded to IT support" }, { at: Date.now() - 3.9 * 864e5, by: { role: "staff", ref: "t10" }, action: "Picked up", remark: "Router firmware update scheduled; replacement access point ordered." }, { at: Date.now() - 0.9 * 864e5, by: { role: "system", ref: null }, action: "Escalated to admin — not completed in 3 days" }] },
    { id: "tk2", dept: "it", title: "Laptop for the Room 4 smart board does not boot", detail: "Black screen after the logo. Needed for Plus One Chemistry tomorrow.", priority: "normal", reporter: { role: "staff", ref: "t3" }, at: Date.now() - 6 * 3600e3, forwardedBy: "a1", forwardedAt: Date.now() - 5 * 3600e3, status: "open", claimedBy: null, history: [{ at: Date.now() - 5 * 3600e3, by: { role: "admin", ref: "a1" }, action: "Forwarded to IT support" }] },
    { id: "tk3", dept: "it", title: "Office printer paper jam", detail: "Printer shows error E-04 after a jam.", priority: "normal", reporter: { role: "admin", ref: "a1" }, at: Date.now() - 7 * 864e5, forwardedBy: "a1", forwardedAt: Date.now() - 7 * 864e5, status: "done", claimedBy: "t9", claimedAt: Date.now() - 6.9 * 864e5, doneAt: Date.now() - 6.8 * 864e5, resolution: "Cleared the jam, replaced the worn pickup roller. Test prints OK.",
      history: [{ at: Date.now() - 7 * 864e5, by: { role: "admin", ref: "a1" }, action: "Forwarded to IT support" }, { at: Date.now() - 6.9 * 864e5, by: { role: "staff", ref: "t9" }, action: "Picked up" }, { at: Date.now() - 6.8 * 864e5, by: { role: "staff", ref: "t9" }, action: "Completed", remark: "Cleared the jam, replaced the worn pickup roller. Test prints OK." }] },
    { id: "tk4", dept: "finance", title: "Travel allowance for the Thrissur seminar", detail: "Joseph Mathew attended the CBSE Biology workshop in Thrissur (bus + lunch, receipts submitted). Please add the reimbursement to his December payslip.", priority: "normal", reporter: { role: "staff", ref: "t4" }, at: Date.now() - 1.5 * 864e5, forwardedBy: "a1", forwardedAt: Date.now() - 1.4 * 864e5, status: "progress", claimedBy: "t8", claimedAt: Date.now() - 1.2 * 864e5,
      history: [{ at: Date.now() - 1.4 * 864e5, by: { role: "admin", ref: "a1" }, action: "Sent to Finance" }, { at: Date.now() - 1.2 * 864e5, by: { role: "staff", ref: "t8" }, action: "Picked up", remark: "Receipts checked — ₹1,240. Will add as bonus/allowance in December payroll." }] },
    { id: "tk5", dept: "marketing", title: "Prepare Christmas crash-course poster and WhatsApp message", detail: "10-day Christmas revision crash course for Classes 10 and 12 (Kerala & CBSE). Need a poster for Instagram/WhatsApp status and a message to send to old enquiries.", priority: "normal", reporter: { role: "admin", ref: "a1" }, at: Date.now() - 0.6 * 864e5, forwardedBy: "a1", forwardedAt: Date.now() - 0.6 * 864e5, status: "open", claimedBy: null,
      history: [{ at: Date.now() - 0.6 * 864e5, by: { role: "admin", ref: "a1" }, action: "Sent to Marketing" }] }
  ];
  /* Smart Up AI autopilot: staff requests it was sure about went straight to the right team */
  const NAMES = { it: "IT support", finance: "Finance", marketing: "Marketing" };
  const autoRoute = (thId, tkId, dept, conf, reasons, title, extra = {}) => {
    const th = threads.find(x => x.id === thId), at0 = th.msgs[0].at;
    th.ai = { dept, confidence: conf, urgent: th.priority === "urgent", reasons };
    th.ticketId = tkId;
    th.msgs.push({ from: { role: "ai", ref: null }, text: `Smart Up AI read this and sent it to the ${NAMES[dept]} team. They have been notified; you'll hear back when it's done. (Wrong team? The team can press "Report an error" and an admin will look at it.)`, at: at0 + 20e3 });
    tickets.unshift({ id: tkId, dept, title, detail: th.msgs[0].text, priority: th.priority, reporter: th.a, threadId: thId, at: at0, forwardedBy: "ai", forwardedAt: at0 + 20e3, status: "open", claimedBy: null,
      ai: { dept, confidence: conf, followed: true, auto: true, reasons },
      history: [{ at: at0 + 20e3, by: { role: "ai", ref: null }, action: `Sent to ${NAMES[dept]} automatically`, remark: `Smart Up AI is ${Math.round(conf * 100)}% sure — mentions ${reasons.join(", ")}` }], ...extra });
  };
  autoRoute("th2", "tk6", "it", 0.98, ["projector", "not working", "stopped working"], "Projector in Room 2 not working");
  autoRoute("th4", "tk7", "finance", 0.97, ["payslip", "loss of pay", "salary"], "November payslip — loss of pay looks wrong");
  autoRoute("th5", "tk8", "marketing", 0.96, ["admission", "demo class", "call her"], "Parent asking about admission for younger son");
  { // the AI got one wrong — Marketing pressed "Report an error", so it is back with the admins
    const atR = Date.now() - 7 * 3600e3;
    threads.push({ id: "th6", kind: "staff-admin", a: { role: "staff", ref: "t7" }, b: { role: "admin", ref: "a1" }, subject: "Poster printing bill — please reimburse", priority: "normal", status: "open", ticketId: "tk9", ai: { dept: "marketing", confidence: 0.74, urgent: false, reasons: ["poster", "printing"] }, msgs: [
      { from: { role: "staff", ref: "t7" }, text: "I paid ₹850 at the print shop for the Onam crash-course posters (bill attached at the office). Please reimburse.", at: atR },
      { from: { role: "ai", ref: null }, text: "Smart Up AI read this and sent it to the Marketing team. They have been notified; you'll hear back when it's done. (Wrong team? The team can press \"Report an error\" and an admin will look at it.)", at: atR + 20e3 }] });
    tickets.unshift({ id: "tk9", dept: "marketing", title: "Poster printing bill — please reimburse", detail: "I paid ₹850 at the print shop for the Onam crash-course posters (bill attached at the office). Please reimburse.", priority: "normal", reporter: { role: "staff", ref: "t7" }, threadId: "th6", at: atR, forwardedBy: "ai", forwardedAt: atR + 20e3, status: "returned", claimedBy: null,
      ai: { dept: "marketing", confidence: 0.74, followed: true, auto: true, reasons: ["poster", "printing"] },
      returned: { by: { role: "staff", ref: mk[0] }, at: atR + 2 * 3600e3, reason: "This is a reimbursement — Finance should pay it, not Marketing.", from: "marketing" },
      history: [{ at: atR + 20e3, by: { role: "ai", ref: null }, action: "Sent to Marketing automatically", remark: "Smart Up AI is 74% sure — mentions poster, printing" }, { at: atR + 2 * 3600e3, by: { role: "staff", ref: mk[0] }, action: "Reported an error — sent back to the admins", remark: "This is a reimbursement — Finance should pay it, not Marketing." }] });
  }

  /* ---------------- running costs (finance) ---------------- */
  const expenses = [];
  for (let m = 0; m < 12; m++) {
    const ms = addMonths(Y.start, m);
    if (ms > T) break;
    const cur = monthKey(ms) === monthKey(T);
    const add2 = (day, category, amount, note) => { const date = addDays(ms, day); if (date <= T) expenses.push({ id: `ex${expenses.length + 1}`, date, category, amount, note, by: "t8", at: at(date, "11:00") }); };
    add2(0, "Rent", 45000, "Centre rent — Kakkanad");
    add2(4, "Electricity", 5200 + Math.round(rnd() * 3200), "KSEB bill");
    add2(4, "Internet & phone", 2499, "Broadband 300 Mbps + office mobile");
    add2(9, "Marketing", 6000 + Math.round(rnd() * 9000), m === 1 || m === 2 ? "Admission season ads (Instagram + newspaper)" : "Social media ads");
    add2(14, "Study materials & printing", 2500 + Math.round(rnd() * 4000), "Worksheets and question papers");
    if (rnd() < 0.5 || cur) add2(18, "Maintenance", 1200 + Math.round(rnd() * 4000), "Repairs and housekeeping");
    const inc = (day, category, amount, note) => { const date = addDays(ms, day); if (date <= T) expenses.push({ id: `ex${expenses.length + 1}`, kind: "income", date, category, amount, note, by: "t8", at: at(date, "16:00") }); };
    inc(6, "Fees — batches not yet on the portal", 395000 + Math.round(rnd() * 60000) - (m === 1 ? 60000 : 0), "Cash & UPI register — offline and online batches still on the old system");
    if (m === 0 || m === 1) inc(20, "Crash course & vacation batch", 110000 + Math.round(rnd() * 30000), "Vacation bridge course (Classes 8–11)");
    if (m === 2) inc(3, "Admission & registration fees", 48000, "New admissions · ₹1,000 registration × 48");
    if (m >= 8) inc(12, "Entrance coaching", 32000 + Math.round(rnd() * 8000), "KEAM / NEET foundation weekend batch");
  }

  return {
    v: 7, seededAt: Date.now(),
    settings: { name: "Smart Up", branch: "Kakkanad", phone: "+91 88919 10919", year: { ...Y, accessUntil: Y.end, purgeOn: "" }, holidays, autopilot: true },
    batches, staff, admins, students, parents, timetable: tt, overrides, attendance, attMeta, staffLog, logins,
    exams, papers, paperReq, materials, feedback, fbDone: [], assist, threads, notices, notifications,
    invoices, approvals, payslips, plans, resources, complaints, reviews, examReviews, audit, incidents, archives: [],
    leads, tickets, expenses
  };
}

/* Demo sign-in accounts (passwords are hashed before they are stored). */
export const DEMO_ACCOUNTS = [
  { u: "parent1", p: "parent123", role: "parent", ref: "p1" },
  { u: "parent2", p: "parent123", role: "parent", ref: "p2" },
  { u: "student1", p: "student123", role: "student", ref: "s1" },
  { u: "student2", p: "student123", role: "student", ref: "s2" },
  { u: "staff1", p: "staff123", role: "staff", ref: "t1" },
  { u: "staff2", p: "staff123", role: "staff", ref: "t2" },
  { u: "staff3", p: "staff123", role: "staff", ref: "t3" },
  { u: "staff4", p: "staff123", role: "staff", ref: "t4" },
  { u: "staff5", p: "staff123", role: "staff", ref: "t5" },
  { u: "staff6", p: "staff123", role: "staff", ref: "t6" },
  { u: "staff7", p: "staff123", role: "staff", ref: "t7" },
  { u: "admin1", p: "admin123", role: "admin", ref: "a1" },
  { u: "admin2", p: "admin123", role: "admin", ref: "a2" },
  // department staff (usernames are not case-sensitive; passwords are)
  { u: "finance1", p: "Finance123", role: "staff", ref: "t8" },
  { u: "it1", p: "IT1", role: "staff", ref: "t9" },
  { u: "it2", p: "IT2", role: "staff", ref: "t10" },
  { u: "marketing1", p: "marketing1", role: "staff", ref: "t11" },
  { u: "marketing2", p: "marketing2", role: "staff", ref: "t12" },
  { u: "marketing3", p: "marketing3", role: "staff", ref: "t13" },
  { u: "marketing4", p: "marketing4", role: "staff", ref: "t14" },
  // the admission created by staff that is still waiting for admin approval
  { u: "riya.thomas", p: "student123", role: "student", ref: "s900", status: "pending" },
  { u: "9846012345", p: "parent123", role: "parent", ref: "p900", status: "pending" }
];
