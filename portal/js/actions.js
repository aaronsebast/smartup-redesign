/* Everything a person can create or start, in one list. Used by the "New" menu, the
   search box (Ctrl K) and the home pages, so an action works the same everywhere. */
import * as D from "./db.js";

const all = () => D.db.batches.map(b => b.id);
const subs = b => Object.keys(D.batch(b).subjects);
const S = () => import("./views/staff.js"), A = () => import("./views/admin.js"), O = () => import("./views/ops.js"), F = () => import("./views/finance.js"), C = () => import("./views/calendar.js");

const Q = () => import("./views/papers.js");
export function actionsFor(go, refresh) {
  const role = D.me.role, dept = D.deptOf();
  if (role === "admin") return [
    { id: "urg", label: "Send an urgent notice", hint: `Opens full screen for ${D.urgentSecs()} seconds`, icon: "flag", run: () => go("send", { to: "everyone", level: "urgent" }) },
    { id: "edit", label: "Edit any record", hint: "People, fees, exams, everything", icon: "edit", run: () => go("edit") },
    { id: "msg", label: "Message a group", hint: "Class, team or everyone", icon: "send", run: () => go("send") },
    { id: "adm", label: "New admission", hint: "Student and parent accounts", icon: "user", run: async () => (await S()).admissionModal(all(), refresh) },
    { id: "notice", label: "Post a notice", hint: "Shown on home pages", icon: "bell", run: async () => (await S()).noticeModal(all(), refresh, true) },
    { id: "extra", label: "Add an extra class", hint: "Families are told at once", icon: "clock", run: async () => (await S()).extraClass(all(), refresh, true) },
    { id: "exam", label: "Schedule an exam", icon: "clipboard", run: async () => (await S()).examModal(all(), refresh, subs) },
    { id: "qp", label: "Add a question paper", hint: "Goes into the question bank", icon: "upload", run: async () => (await Q()).paperModal(null, refresh) },
    { id: "event", label: "Add an event or holiday", icon: "calendar", run: async () => (await C()).eventModal({}, refresh) },
    { id: "inv", label: "Issue an invoice", icon: "receipt", run: async () => (await S()).invoiceModal(D.db.students.filter(s => s.status === "active"), refresh) },
    { id: "lead", label: "Add an enquiry", hint: "Walk-in or phone call", icon: "phone", run: async () => (await O()).addLeadModal(refresh) },
    { id: "site", label: "Put a line on the website", hint: "Announcement for visitors", icon: "globe", run: async () => (await O()).siteModal(refresh) },
    { id: "staff", label: "Add a staff member", icon: "briefcase", run: async () => (await A()).newStaffModal(refresh) },
    { id: "open", label: "Open someone's account", hint: "See the portal as they do", icon: "enter", run: async () => (await A()).findAccount() }
  ];
  if (role === "staff" && dept === "teaching") return [
    { id: "att", label: "Mark attendance", icon: "checks", run: () => go("attendance") },
    { id: "msg", label: "Message a class", hint: "Students, parents or both", icon: "send", run: () => go("send") },
    { id: "extra", label: "Add an extra class", icon: "clock", run: async () => (await S()).extraClass(D.myBatchIds(), refresh) },
    { id: "exam", label: "Schedule an exam", icon: "clipboard", run: async () => (await S()).examModal(D.myBatchIds(), refresh) },
    { id: "qp", label: "Add a question paper", hint: "Goes into the question bank", icon: "upload", run: async () => (await Q()).paperModal(null, refresh) },
    { id: "up", label: "Upload notes", icon: "upload", run: () => go("materials") },
    { id: "notice", label: "Post a notice", icon: "bell", run: async () => (await S()).noticeModal(D.myBatchIds(), refresh) },
    { id: "adm", label: "New admission", hint: "Goes to the admin to approve", icon: "user", run: async () => (await S()).admissionModal(D.myBatchIds(), refresh) },
    { id: "admin", label: "Ask the admin or a team", icon: "inbox", run: async () => (await S()).contactAdmin({ go, refresh }) }
  ];
  if (role === "staff") return [
    ...(dept === "finance" ? [{ id: "exp", label: "Record an expense", icon: "wallet", run: async () => (await F()).expenseModal(refresh) }, { id: "inc", label: "Record other income", icon: "rupee", run: async () => (await F()).expenseModal(refresh, "income") }, { id: "msg", label: "Remind families with overdue fees", icon: "send", run: () => go("send") }, { id: "pay", label: "Prepare payroll", icon: "briefcase", run: () => go("payroll") }] : []),
    ...(dept === "marketing" ? [{ id: "lead", label: "Add an enquiry", hint: "Walk-in or phone call", icon: "phone", run: async () => (await O()).addLeadModal(refresh) }, { id: "site", label: "Put a line on the website", hint: "Announcement for visitors", icon: "globe", run: async () => (await O()).siteModal(refresh) }] : []),
    { id: "admin", label: "Ask the admin or a team", icon: "inbox", run: async () => (await S()).contactAdmin({ go, refresh }) }
  ];
  if (role === "parent") return [
    { id: "msg", label: "Message a teacher", icon: "chat", run: () => go("messages", { new: 1 }) },
    { id: "qp", label: "Find old question papers", icon: "file", run: () => go("papers") },
    { id: "fee", label: "See fees and receipts", icon: "wallet", run: () => go("fees") },
    { id: "fb", label: "Send feedback or a complaint", icon: "star", run: () => go("feedback") }
  ];
  return [
    { id: "ask", label: "Ask a teacher", icon: "help", run: () => go("help") },
    { id: "fb", label: "Rate a class", hint: "Anonymous", icon: "star", run: () => go("feedback") },
    { id: "qp", label: "Find old question papers", icon: "file", run: () => go("papers") },
    { id: "notes", label: "Find notes for a chapter", icon: "book", run: () => go("materials") }
  ];
}
