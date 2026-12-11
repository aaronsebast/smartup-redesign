/* Excel workbooks for full exports and year-end archives (one sheet per area). */
import * as D from "./db.js";
import { xlsxBook } from "./xlsx.js";

const b = id => D.batch(id);
const st = (data, id) => (data.students || []).find(s => s.id === id);
const day = ms => (ms ? new Date(ms).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

/** data: the live portal data (admin export) or a year-end snapshot (students, parents, attendance, exams, invoices, feedback). */
export function workbook(data, title = "Smart Up portal export") {
  const sheets = [];
  const studs = data.students || [];
  if (studs.length) sheets.push({ name: "Students", rows: [["Adm. no", "Name", "Class", "Board", "School", "Date of birth", "Joined", "Status", "Parent", "Parent phone"],
    ...studs.map(s => { const p = (data.parents || []).find(x => x.id === s.parentId); return [s.admNo, s.name, b(s.batchId)?.name || s.batchId, b(s.batchId)?.board === "cbse" ? "CBSE" : "Kerala State", s.school || "", s.dob || "", s.joined || "", s.status, p?.name || "", p?.phone || ""]; })] });
  if ((data.parents || []).length) sheets.push({ name: "Parents", rows: [["Name", "Phone", "Email", "Children", "Status"],
    ...data.parents.map(p => [p.name, p.phone, p.email || "", (p.studentIds || []).map(id => st(data, id)?.name || id).join(", "), p.status])] });
  if (data.attendance) {
    const rows = [["Student", "Class", "Present", "Late", "Absent", "Class days", "Attendance %"]];
    studs.forEach(s => {
      const reg = data.attendance[s.batchId] || {}; let P = 0, L = 0, A = 0;
      Object.values(reg).forEach(r => { const v = r[s.id]; if (v === "P") P++; else if (v === "L") L++; else if (v === "A") A++; });
      const n = P + L + A; rows.push([s.name, b(s.batchId)?.short || s.batchId, P, L, A, n, n ? Math.round(((P + L) / n) * 1000) / 10 : 0]);
    });
    if (rows.length > 1) sheets.push({ name: "Attendance", rows });
  }
  if ((data.exams || []).length) {
    const rows = [["Exam", "Class", "Subject", "Date", "Max marks", "Student", "Marks", "%"]];
    data.exams.filter(e => e.marks && Object.keys(e.marks).length).forEach(e => Object.entries(e.marks).forEach(([sid, m]) => rows.push([e.title, b(e.batchId)?.short || e.batchId, e.subject, e.date, e.max, st(data, sid)?.name || sid, typeof m === "number" ? m : String(m), typeof m === "number" ? Math.round((m / e.max) * 1000) / 10 : ""])));
    sheets.push({ name: "Marks", rows });
  }
  if ((data.invoices || []).length) sheets.push({ name: "Fees", rows: [["Invoice", "Student", "Class", "Title", "Amount", "Issued", "Due", "Status", "Paid on", "Method", "Reference"],
    ...data.invoices.map(i => { const s = st(data, i.studentId); return [i.no, s?.name || i.studentId, b(s?.batchId)?.short || "", i.title, i.total, i.issued, i.due, i.status, i.payment?.date || "", i.payment?.mode || "", i.payment?.ref || ""]; })] });
  if ((data.staff || []).length) sheets.push({ name: "Staff", rows: [["Name", "Department", "Designation", "Subjects", "Phone", "Email", "Joined", "Basic", "Allowance", "Status"],
    ...data.staff.map(s => [s.name, D.DEPTS[s.dept || "teaching"], s.designation, (s.subjects || []).join(", "), s.phone || "", s.email || "", s.joined || "", s.base || 0, s.allowance || 0, s.status])] });
  if ((data.payslips || []).length) sheets.push({ name: "Payslips", rows: [["Month", "Staff", "Basic", "Allowance", "Bonus", "PF", "Prof. tax", "Loss of pay", "Net pay", "Status", "Paid on"],
    ...data.payslips.slice().sort((a, c) => c.month.localeCompare(a.month)).map(p => [p.month, D.staff(p.staffId)?.name || p.staffId, p.basic, p.allowance, p.bonus || 0, p.pf, p.pt, p.lop || 0, p.net, D.PAYSLIP_STATUS[p.status] || p.status, p.paidOn || ""])] });
  if ((data.expenses || []).length) sheets.push({ name: "Income & expenses", rows: [["Date", "Type", "Category", "Amount", "Note", "Recorded by"],
    ...data.expenses.map(e => [e.date, e.kind === "income" ? "Income" : "Expense", e.category, e.amount, e.note || "", D.staff(e.by)?.name || D.admin(e.by)?.name || ""])] });
  if ((data.leads || []).length) sheets.push({ name: "Enquiries", rows: [["Received", "Name", "Contact number", "Class", "Status", "Handled by", "Calls", "Last remark", "Source"],
    ...data.leads.map(l => [day(l.at), l.name, l.phone, l.interest, D.LEAD_STATUS[l.status] || l.status, D.staff(l.claimedBy)?.name || (l.shared ? "Team pool" : "Admins"), l.calls || 0, [...(l.history || [])].reverse().find(h => h.remark)?.remark || "", l.source])] });
  if ((data.tickets || []).length) sheets.push({ name: "Requests", rows: [["Raised", "Department", "Title", "Priority", "Status", "Handled by", "Resolution"],
    ...data.tickets.map(t => [day(t.at), D.DEPTS[t.dept || "it"], t.title, t.priority, D.TICKET_STATUS[t.status] || t.status, D.staff(t.claimedBy)?.name || "", t.resolution || ""])] });
  if ((data.feedback || []).length) sheets.push({ name: "Class feedback", rows: [["Date", "Class", "Subject", "Teacher", "Rating", "Comment"],
    ...data.feedback.map(f => [f.date || day(f.at), b(f.batchId)?.short || f.batchId || "", f.subject || "", D.staff(f.staffId)?.name || "", f.ratings?.overall ?? f.rating ?? "", f.comment || ""])] });
  if ((data.audit || []).length) sheets.push({ name: "Activity log", rows: [["Time", "Who", "Action", "Details"], ...data.audit.slice(0, 3000).map(a => [day(a.at), D.nameOf(a.actor), a.action, a.detail || ""])] });
  if (!sheets.length) sheets.push({ name: "Export", rows: [["Nothing to export"]] });
  return xlsxBook(sheets, title);
}
