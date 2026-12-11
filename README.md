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
| Admin | `admin1` | `admin123` |

Demo data lives in the browser (localStorage + IndexedDB). Open several tabs with different roles to watch changes arrive live. To start over, clear site data for the page.

## What the portal does

**Parent** — child overview, attendance calendar (P green · L yellow · A red · NJ grey = not yet joined), month schedule with live class-time changes and alerts, results with exam-wise rank and report card, answer scripts *on request only*, study materials and real textbooks, fees saved per academic year (1 Apr – 31 Mar) with invoices and receipts, messages to teachers or the office, notices, reviews/complaints, AI assistant.

**Student** — one-month schedule, upcoming exams, anonymous feedback after each class, ask a teacher, notes and textbook chapters, results and attendance, urgent notices highlighted. No fee information.

**Staff** — mark attendance (P/L/A, NJ for late joiners), change a class's end time (parents are notified), switch a class online/offline (online needs an `https://` meeting link), extra classes, exams with marks entry, ranking and answer-script upload, upload materials (photos/PDF) and urgent notices, create new student + parent dashboards (class & syllabus → materials appear automatically; admin approves before going live), invoices and payment entry (both need admin approval), plans and resources, monthly salary slips, contact admin with normal or urgent priority.

**Admin** — command centre (urgent staff requests highlighted, who's online, staff check-in times), two-step approvals for every payment, staff invoice and new account, create/edit/delete people, classes and timetable (clash detection), attendance reports filtered by class/day/month/student, overall rankings, finance, notices, feedback, login history, time-stamped activity log of every change, system health from the AI operations agent, and academic-year control: schedule the year end, or close the year in two clicks (backup downloads, student/parent data removed, access closed).

**Smart Up AI** — answers questions from the signed-in person's own data only (fees, next exam, attendance, teacher for a subject, chapter notes, tomorrow's classes, office contact, admin briefing), opens pages, drafts messages to staff, and reports problems. The operations agent (`sentinel.js`) watches for errors, missing meeting links, clashes, missing attendance, stale approvals and more, and reports them to admin.

**Privacy rule:** every query is scoped to the signed-in user. A parent sees only their own children, a student only themselves, staff only their own classes; changing a URL or calling a function directly is refused.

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
| `portal/js/views/*.js` | Parent, student, staff and admin pages |
| `portal/js/assistant.js` · `sentinel.js` | Smart Up AI and the operations agent |
| `portal/js/ui.js` · `util.js` · `files.js` | Components, charts, helpers, file storage |
| `portal/manifest.webmanifest` · `portal/sw.js` | Install to home screen; network-first offline cache |

## Security notes

- The portal is a **front-end demonstration**. Demo passwords are stored only as salted SHA-256 hashes; sessions, lockout (5 tries → 5 minutes), idle sign-out for staff/admin, a strict Content-Security-Policy and permission checks on every action are all implemented in the browser.
- **For production**, the same design must run against a real server: server-side authentication (secure HttpOnly cookies, rate limiting, second factor for staff/admin), a database with row-level security (for example Postgres/Supabase policies so a parent can only ever read their own child's rows), files in private storage with signed URLs, and the AI assistant calling a language model through the server with the same per-user data scoping.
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
