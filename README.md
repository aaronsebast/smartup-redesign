# Smart Up — Website Redesign and Learning Portal

A premium redesign concept for **Smart Up** (K-12 tuition · Kerala State Board / SCERT & CBSE, Classes 7–12), plus a full learning portal for parents, students, staff and admin.

> **This is an independent redesign proposal**, built to pitch a new website. It is **not** the official Smart Up site and is not affiliated with Smart Up. Website content mirrors the public site; the portal runs on demo data only (fictional names, numbers and marks).

- Website: `index.html` (home) · `syllabus.html` (chapter-wise syllabus)
- Portal: [`portal/`](portal/) — a separate, bookmarkable web app (installable on phones). Old `login.html` / `portal.html` links redirect to it.

## Portal demo accounts

| Role | Username | Password |
|------|----------|----------|
| Parent | `parent1` | `parent123` |
| Student | `student1` | `student123` |
| Staff (teacher) | `staff1` | `staff123` |
| Staff (Commerce teacher — sees only +2 Commerce) | `staff7` | `staff123` |
| Admin (a second admin) | `admin2` | `admin123` |
| Finance department | `finance1` | `Finance123` |
| IT support | `it1` · `it2` | `IT1` · `IT2` |
| Marketing (4 counsellors) | `marketing1` … `marketing4` | `marketing1` … `marketing4` |

Usernames are not case-sensitive (`Finance1` works); passwords are. Department staff sign in on the **Staff** tab — the login screen has one-tap chips for them.

Demo data lives in the browser (localStorage + IndexedDB). Open several tabs with different roles to watch changes arrive live. To start over, clear site data for the page.

## What the portal does

**Parent** — child overview, attendance calendar (P green · L yellow · A red · NJ grey = not yet joined), month schedule with live class-time changes and alerts, results with exam-wise rank and report card, answer scripts *on request only*, study materials and real textbooks, fees saved per academic year (1 Apr – 31 Mar) with invoices and receipts, messages to teachers or the office, notices, reviews/complaints, AI assistant.

**Student** — one-month schedule, upcoming exams, anonymous feedback after each class, ask a teacher, notes and textbook chapters, results and attendance, urgent notices highlighted. No fee information.

**Staff** — mark attendance (P/L/A, NJ for late joiners), change a class's end time (parents are notified), switch a class online/offline (online needs an `https://` meeting link), extra classes, exams with marks entry, ranking and answer-script upload, upload materials (photos/PDF) and urgent notices, create new student + parent dashboards (class & syllabus → materials appear automatically; admin approves before going live), invoices and payment entry (both need admin approval), plans and resources, monthly salary slips, contact admin with normal or urgent priority.

**Admin** — command centre (urgent staff requests highlighted, who's online, staff check-in times), two-step approvals for every payment, staff invoice and new account, create/edit/delete people, classes and timetable (clash detection), attendance reports filtered by class/day/month/student, overall rankings, finance, notices, feedback, login history, time-stamped activity log of every change, system health from the AI operations agent, and academic-year control: schedule the year end, or close the year in two clicks (backup downloads, student/parent data removed, access closed).

**Departments** — the admin creates each staff login and chooses a department:
- *Teaching* — the admin picks the subjects and the classes the teacher may access (only classes that teach those subjects can be chosen). Students outside those classes are hidden everywhere: attendance, marks, messages, fees. Example: a Physics teacher for Classes 7–12 never sees the +2 Commerce students. Access can be changed at any time from *People → Staff → Department & access*, and applies live.
- *Marketing*, *Finance*, *IT support* — no student access; each gets its own portal with its own tools.

**Enquiries (marketing)** — the home-page enquiry form (name, phone, class…) lands in the admin portal instantly, for every admin. Admins can filter by day, yesterday, this week, last 7 days, this month, last month or a custom range, by status/class/handler, and **download the list as Excel** (.xlsx: name, contact number, class, status, calls, last remark…). Any admin can call and mark *Completed*, *Under review* or *Pending*; admins send enquiries to the marketing team's common pool, where each counsellor picks one, calls (tap-to-call / WhatsApp), and records the outcome. **Pending needs a remark** (why it is pending). Every call and remark is in the enquiry's history for the admins. Anything still pending and untouched for **3 days** moves to an **Urgent** section and alerts all admins.

**IT support** — when staff report a technical problem (urgent message to admin), the admin sends it to IT with one click. Any IT staff member picks it up and completes it with a note on what was fixed — there is no "pending". The reporter is told it's fixed. Tickets not completed within **3 days** are escalated to the admins as urgent.

**Finance** — profit & loss (approved fee payments + other income vs. approved salaries + running costs, month by month and year to date), income & expense entries, fee collection by class/month and overdue invoices. At month end finance prepares every payslip (edit bonus, deductions, loss of pay) and sends them all with **one click** to the admins. Admins have a **Payslip approvals** page: check and approve each one, send one back with a reason, or **approve all in one click** — each staff member sees their payslip instantly.

**Micro-interactions** — the bell rings when hovered or when a new alert arrives, icons nudge, pop and tilt on hover across the website and portal; all motion respects *reduce motion*.

**Mobile** — built for phones first: the menu scrolls inside itself with the page locked behind it, no sideways scrolling at any width (320 px and up), 16 px form fields (no iOS zoom), 44 px+ touch targets, safe-area padding for notched phones, native touch scrolling (smooth-scroll only on mouse/trackpad).

**Smart Up AI** — answers questions from the signed-in person's own data only (fees, next exam, attendance, teacher for a subject, chapter notes, tomorrow's classes, office contact, admin briefing), opens pages, drafts messages to staff, and reports problems. The operations agent (`sentinel.js`) watches for errors, missing meeting links, clashes, missing attendance, stale approvals and more, and reports them to admin.

**Privacy rule:** every query is scoped to the signed-in user. A parent sees only their own children, a student only themselves, teachers only the classes the admin gave them, office departments no student data at all; changing a URL or calling a function directly is refused.

## Files

| Path | Purpose |
|------|---------|
| `index.html` · `syllabus.html` | Website pages |
| `assets/css/site.css` · `assets/js/*.js` · `assets/vendor/` | Website design system and behaviour (GSAP, Lenis, Three.js vendored) |
| `assets/data/syllabus.js` | Every textbook and chapter, Classes 7–12, Kerala SCERT and CBSE |
| `assets/img/smartup-logo.png` + icons | Smart Up owl logo, favicon and app icons |
| `portal/index.html` · `portal/css/portal.css` | Portal shell and design system (light/dark, large text, responsive) |
| `portal/js/db.js` | Data layer: sign-in, sessions, permissions, scoped queries, approvals, notifications, audit log, live sync between tabs |
| `portal/js/seed.js` | Demo data (fictional) |
| `portal/js/materials.js` | Links to the official Kerala Samagra and NCERT textbooks per class and subject |
| `portal/js/views/*.js` | Parent, student, staff and admin pages; `marketing.js` · `finance.js` · `it.js` department portals; `ops.js` enquiries, IT tickets, P&L and payroll shared by admin and departments |
| `portal/js/xlsx.js` | Small Excel (.xlsx) writer used for the enquiry download |
| `portal/js/assistant.js` · `sentinel.js` | Smart Up AI and the operations agent |
| `portal/js/ui.js` · `util.js` · `files.js` | Components, charts, helpers, file storage |
| `portal/manifest.webmanifest` · `portal/sw.js` | Install to home screen; network-first offline cache |

## Security notes

- The portal is a **front-end demonstration**. Demo passwords are stored only as salted SHA-256 hashes; sessions, lockout (5 tries → 5 minutes), idle sign-out for staff/admin, a strict Content-Security-Policy and permission checks on every action are all implemented in the browser.
- **For production**, the same design must run against a real server: server-side authentication (secure HttpOnly cookies, rate limiting, second factor for staff/admin), a database with row-level security (for example Postgres/Supabase policies so a parent can only ever read their own child's rows), files in private storage with signed URLs, and the AI assistant calling a language model through the server with the same per-user data scoping.
- **Website enquiry form → portal:** in this demo the form hands enquiries to the portal through the browser (same device). In production the form must post to a server endpoint (with spam protection and rate limiting) that writes into the enquiries table.
- No real Smart Up user data or credentials are in this repository.

## Syllabus sources (academic year 2026–27)
- **Kerala SCERT, Classes 7–10.** From the contents pages of the official English-medium textbooks on the Kerala Samagra portal (samagra.kite.kerala.gov.in). Classes 7 and 9: 2024 revised editions; Classes 8 and 10: 2025 revised editions.
- **Kerala Higher Secondary.** NCERT books for most subjects; Plus One Computer Science from the 2026 SCERT book. Others are labelled "Confirm edition with Smart Up".
- **CBSE.** New NCERT books (Curiosity, Ganita Prakash, Exploring Society for Classes 7–8; Exploration, Ganita Manjari, Understanding Society for Class 9) and rationalised NCERT editions for Classes 10–12.

## Tech
- No build step: plain HTML, CSS and ES modules, so it runs on any static host, including GitHub Pages.
- Fonts: Rubik, Fraunces and Roboto Mono (Google Fonts).
- Light and dark themes, responsive, keyboard accessible, respects `prefers-reduced-motion`.
- Licences: GSAP (standard "no charge" licence), Lenis (MIT), Three.js (MIT).

## Publish on GitHub Pages
Repo **Settings → Pages** → Deploy from a branch → `main` / `(root)`. The site goes live at `https://<user>.github.io/<repo>/`.
