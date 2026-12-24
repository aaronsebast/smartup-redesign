# Smart Up — Website Redesign and Learning Portal

A premium redesign concept for **Smart Up** (K-12 tuition · Kerala State Board / SCERT & CBSE, Classes 7–12), plus a full learning portal for parents, students, staff and admin.

> **This is an independent redesign proposal**, built to pitch a new website. It is **not** the official Smart Up site and is not affiliated with Smart Up. Website content mirrors the public site; the portal runs on demo data only (fictional names, numbers and marks).

- Website: `index.html` (home) · `syllabus.html` (chapter-wise syllabus) · `privacy.html` (privacy notice)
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

## What the website does

- **Bookshelf** — pick a board, class and stream and the real textbooks for it slide onto the shelf, with the owl on top. Click a book to read its chapters. The choice is remembered.
- **Course board** — all 20 courses on one table. Each opens with textbooks, chapters, a link to share and *Ask about this class*, which fills in the form.
- **Search** (*Ctrl K* or */*) — every course, page and all chapters.
- **How a chapter is taught** — one real chapter followed through six steps as you scroll.
- **Enquiry with progress** — the visitor sees each step (received, with the team, called, answered) move as Marketing works on it in the portal.
- **Announcement line** — admins and Marketing write it in the portal (*New → Put a line on the website*, or *Notices*), and it appears at the top of the website at once.

The last two are live between tabs of the same browser. Between devices they need the server described under Security notes.

## What the portal does

**Dashboard** — every home page opens with the **day board**: today's classes drawn on a timeline (one lane per room for the admin, one lane for a teacher, student or parent) with a line that moves with the clock. Click a class to change it, open its register or message it. The admin also gets **Needs you**, a list of everything waiting (admissions, payslips, returned requests, late enquiries, unmarked registers, overdue fees) with the action button beside each item.

**Find and do anything** — *Ctrl K* searches people, classes, exams, invoices, enquiries, notes, pages and actions, limited to what that person may open. **New** lists every action for the role. *N* opens New, *B* notifications, */* the AI, *[* narrows the menu, *?* shows all shortcuts.

**Urgent notices** — when an admin sends an urgent message or notice, it opens full screen as a letter for everyone it is for. For ten seconds nothing else on the page works (the seconds count only while the page is in view; Centre details can set anything from 3 to 30). It then shrinks into a red notice at the top of the page, which stays until the person presses *I have read this*. The admin sees how many people it opened for and how many confirmed, and can preview it before sending. Several at once open one after another, at most three. Files: `portal/js/urgent.js`, `portal/css/live.css`.

**Question bank** — question papers from past years, by class, exam (Onam, Christmas, Model, Final) and year, each with optional answers. Students, parents, teachers and admins can download every paper. Only teachers and admins can add them; teachers can change or delete their own, admins any. Finance, IT and marketing don't have the page, and the data layer refuses them too. The demo starts with papers clearly marked as samples: a real upload replaces its sample, and an admin can remove the rest in one click. The bank is kept when an academic year is closed. As with study materials, uploaded files stay in the browser they were added from until there is a server. File: `portal/js/views/papers.js`.

**Closing things** — every page (the X beside its name), menu, panel, search, dialog, message, red strip and widget has its own close button. The one exception is an urgent notice: it can't be closed while it is open, and its red card goes away with *I have read this*.

**Home widgets (every portal)** — *Time and weather* shows India time with seconds and live weather over a small backwater scene. Its sky follows the real height of the sun: dawn, daylight, golden late afternoon, sunset, then the moon in today's phase and the stars; cloud, rain, mist and thunder follow the weather. *Coming up* lists the next holidays, exams and events. *My notes* is a private list. The settings button on the widget (or the account menu) turns each one on or off, stops the movement, and changes the city. Choices and notes stay on that device. Weather comes from [Open-Meteo](https://open-meteo.com/), which needs no key; only the coordinates of the chosen city are sent. Its free service is for non-commercial use, so a live Smart Up portal needs their commercial plan or another provider. File: `portal/js/widgets.js`.

**Edit any record (admin)** — one page lists every kind of record (people, classes, timetable, exams, invoices, payslips, income and costs, notices, messages, events, enquiries, requests, conversations, complaints, materials, plans, resources), with search and one form for each. The same form opens from the pencil on the other pages. Admins can also change usernames, attendance marks, centre details and the academic year. Every change is written to the activity log with the old and new value. Three things can't be rewritten on purpose: the activity log, the sign-in history, and words other people wrote (feedback and reviews can be taken down, not reworded). *Arrange page* on the dashboard hides and reorders its parts. Files: `portal/js/views/editor.js`, `arrange.js`, `saveRecord()` in `db.js`.

**Send a message** — admins write to everyone, families, one or more classes, a staff team, parents with overdue fees or one person; teachers to their own classes; Finance to parents with overdue fees. Templates, normal or urgent, now or at a chosen time, and a live count of who has read it. Messages arrive inside the portal. Automatic e-mail needs the server; until then *Open in my e-mail app* fills the message into the sender's own e-mail program. Scheduled messages go out while the portal is open on any screen in that browser.

**Calendar** — classes, exams, events, holidays and fee dates in one month view for every role. Admins add events and holidays; the right people are told and see it at once.

**Student page** — one page per student for admins and their teachers: attendance, marks against the class, fees (admin only), family contacts, history and account actions.

**Live everywhere** — changes appear in every open tab of the same browser, with changed figures highlighted. Between different devices this needs the server described under Security notes.

**Human approval only where it matters** — Smart Up AI does the routine work in every portal. A person still has to approve just three things: **new student admissions** (admin), **staff payslips** (admin) and the **academic year end** (admin). **Fee payments and invoices recorded by staff now go to the Finance team**, not the admins: Finance approves them in *Fee approvals* and the parent gets the receipt.

**AI progress report (students and parents)** — *My progress (AI)* / *Progress report (AI)* reads every published result and explains it in plain words: overall average with an animated ring, rank in class, a month-by-month line chart against the class average, every subject as a bar with the class-average marker, trend arrow and mini chart, the **chapters to revise** and the **strongest chapters** (from unit tests), "What the AI noticed" (consistency, best and weakest subject, fastest improvement) and a short **AI study plan** with links. A compact AI card sits on the home page, and the assistant answers "How am I doing?".

**Teacher reviews and answer papers** — in *Exams → Papers & reviews* a teacher writes a review for each child's paper: an overall remark, *what went well*, *to improve* and *suggestions*, with an AI tip based on the score, and can share the answer paper. The student and parent are notified at once and see it under *Teacher reviews*, with the answer paper one tap away.

**AI autopilot (admin)** — every new staff request and website enquiry is read by Smart Up AI and **sent to the right team by itself** when it is at least 70% sure: IT problems → IT support, salary / payslip / reimbursement issues → Finance, admissions, posters and call-backs → Marketing. It tracks the request until the team completes it and tells the staff member. Real admission enquiries are scored (hot / warm / cold) and go straight to Marketing; vendors, job seekers and spam stay with the admin. The *AI autopilot* page shows what the AI did, how accurate it has been, what needs a decision (leave and academic requests, unsure items, error reports) and an on/off switch. With the switch off, requests wait for the admin as before.

**Report an error** — if the AI sends something to the wrong team (for example a reimbursement to Marketing), anyone in that team presses **Report an error**. The item leaves their list, comes back to the admins as urgent, and a human admin chooses the right team in one tap (or completes it).

**Open any account (admin)** — the admin can open any staff, student or parent portal without their password (*Open any account* on the home page, or *Open their portal* on a person). A banner shows "Viewing as …" on every page with **Back to admin**, the session ends after 2 hours, and every action is recorded in the activity log as done by the admin. Production must do this on the server, with the same audit trail.

**Parent** — child overview, attendance calendar (P green · L yellow · A red · NJ grey = not yet joined), month schedule with live class-time changes and alerts, results with exam-wise rank and report card, AI progress report, teacher reviews with answer papers, answer scripts on request, study materials and real textbooks, fees saved per academic year (1 Apr – 31 Mar) with invoices and receipts, messages to teachers or the office, notices, reviews/complaints, AI assistant.

**Student** — AI progress report with charts, teacher reviews, one-month schedule, upcoming exams, anonymous feedback after each class, ask a teacher, notes and textbook chapters, results and attendance, urgent notices highlighted. No fee information.

**Staff** — mark attendance (P/L/A, NJ for late joiners), change a class's end time (parents are notified), switch a class online/offline (online needs an `https://` meeting link), extra classes, exams with marks entry, ranking, answer-paper upload and a written review for each child, upload materials (photos/PDF) and urgent notices, create new student + parent dashboards (class & syllabus → materials appear automatically; admin approves before going live), invoices and payment entry (both need Finance approval), plans and resources, monthly salary slips, contact admin with normal or urgent priority.

**Admin** — a calm command centre: what needs you (admissions, payslips, AI decisions, year end), live KPIs with small animated charts, the AI autopilot feed, teams at a glance and live activity; two-step approval of new admissions; open any account; create/edit/delete people, classes and timetable (clash detection), attendance reports filtered by class/day/month/student, overall rankings, finance, notices, feedback, login history, time-stamped activity log of every change, system health from the AI operations agent, and academic-year control: schedule the year end, or close the year in two clicks (backup downloads, student/parent data removed, access closed).

**Departments** — the admin creates each staff login and chooses a department:
- *Teaching* — the admin picks the subjects and the classes the teacher may access (only classes that teach those subjects can be chosen). Students outside those classes are hidden everywhere: attendance, marks, messages, fees. Example: a Physics teacher for Classes 7–12 never sees the +2 Commerce students. Access can be changed at any time from *People → Staff → Department & access*, and applies live.
- *Marketing*, *Finance*, *IT support* — no student access; each gets its own portal with its own tools.

**Enquiries (marketing)** — the home-page enquiry form (name, phone, class…) lands in the admin portal instantly, for every admin. Admins can filter by day, yesterday, this week, last 7 days, this month, last month or a custom range, by status/class/handler, and **download the list as Excel** (.xlsx: name, contact number, class, status, calls, last remark…). Any admin can call and mark *Completed*, *Under review* or *Pending*; admins send enquiries to the marketing team's common pool, where each counsellor picks one, calls (tap-to-call / WhatsApp), and records the outcome. **Pending needs a remark** (why it is pending). Every call and remark is in the enquiry's history for the admins. Anything still pending and untouched for **3 days** moves to an **Urgent** section and alerts all admins.

**Team requests (IT · Finance · Marketing) with AI routing** — when a staff member asks for help, **Smart Up AI reads the request and, with the autopilot on, sends it straight to the team** (otherwise it suggests the team to the admin): technical problems → *IT support*, payslip / salary / reimbursement problems → *Finance*, admissions, posters, social media and parent call-backs → *Marketing*. Leave, timetable and academic questions stay with the admin. Each request shows how sure the AI was and the words it based that on; anything it is unsure about waits on the *AI autopilot* page and in the assistant ("Route staff requests"). Everyone in that team is notified; any member picks it up and completes it with a note — there is no "pending". The staff member is told it's done. Requests not completed within **3 days** come back to the admins as urgent. Finance and Marketing each have a *Team requests* page; IT keeps *IT tickets*.

**Smart Up AI in every portal** — answers come from live portal data, scoped to what that person may see. Per role:
- *Teachers*: describe any problem in plain English or Manglish ("projector not working", "wifi poyi") → step-by-step fixes first, then **one tap sends it straight to the right team**; "explain my payslip deductions" breaks down the latest payslip.
- *Admin*: daily briefing, admissions, fees and health, "open account Priya", plus **request routing** — triage of every open staff request, or type any request ("please arrange a poster for the NEET crash course") and get a one-tap *Create request for Marketing*.
- *IT*: playbooks for projectors, Wi-Fi, printers, laptops, online classes, smart boards, CCTV, UPS and portal logins.
- *Finance*: fee approvals, P&L, payroll status, finance requests, payslip explanations.
- *Students and parents*: "How am I doing?" → overall score, rank, best and weakest subject, with links to the progress report and teacher reviews.
- *Marketing*: who to call next, a 5-step call script, answers to parent objections ("fees are high", "we'll think about it"), a WhatsApp template with a Copy button, fees per class.
The router is a weighted phrase model (`portal/js/brain.js`) that runs in the browser, so no data leaves the device. In production it can be swapped for, or backed by, a hosted language model behind the server API.

**Downloads that work on every phone** — every table has **Download Excel**: a real .xlsx file (numbers as numbers, percentages as percentages, a filter and frozen header row), not CSV. Admin → *Year & backup* → **Download everything (Excel)** builds one workbook with 12 sheets (students, parents, attendance, marks, fees, staff, payslips, income & expenses, enquiries, requests, feedback, activity log). On phones and tablets a save sheet opens with **Download** and **Share / Save to Files**, so files also save from in-app browsers that ignore normal downloads.

**Payslips, invoices and receipts without pop-ups** — documents open inside the page (no pop-up window to allow) with **Print** and **Download PDF**. The PDF is generated in the browser, A4, with real selectable text.

**Finance** — fee approvals (payments and invoices recorded by staff), profit & loss (approved fee payments + other income vs. approved salaries + running costs, month by month and year to date), income & expense entries, fee collection by class/month and overdue invoices. At month end finance prepares every payslip (edit bonus, deductions, loss of pay) and sends them all with **one click** to the admins. Admins have a **Payslip approvals** page: check and approve each one, send one back with a reason, or **approve all in one click** — each staff member sees their payslip instantly.

**Micro-interactions** — the bell rings when hovered or when a new alert arrives, icons nudge, pop and tilt on hover across the website and portal; all motion respects *reduce motion*.

**Portal motion** — every portal moves with what people do, in one small layer (`portal/js/anim.js` + `portal/css/anim.css`, no libraries). Sign-in has a slowly drifting timetable behind the copy, a pill that slides to the chosen role, a shake on a wrong password and a check on success, then a skeleton of the office while the portal opens, the menu slides in and the cards cascade. Pages change with the browser's View Transitions (a CSS cascade elsewhere), the title swaps, and markers slide in the side menu, the phone tab bar and under tabs. Figures count up and roll to new values on live updates with a yellow pulse; bars grow, lines and sparklines draw and rings sweep as they scroll into view; empty states have the blinking owl. Live changes use FLIP: a ticket you pick up flies into *I'm working on*, an enquiry a counsellor picks moves to *My follow-ups*, a handled admission turns into a green check and folds away, status chips morph, new rows arrive with a yellow wash. Toasts carry a countdown bar; dialogs, menus, Ctrl K search, the AI panel and toggles open with a spring; buttons ripple; attendance chips pop; payslips and invoices slide up. Only what is on screen animates (staggers stop at 20 rows), CSS does the moving and JavaScript only orchestrates. Everything stops under the system's *reduce motion* and the portal's *Less movement* setting, and no content ever depends on an animation to become visible.

**Mobile** — built for phones first: the menu scrolls inside itself with the page locked behind it, no sideways scrolling at any width (320 px and up), 16 px form fields (no iOS zoom), 44 px+ touch targets, safe-area padding for notched phones, native touch scrolling (smooth-scroll only on mouse/trackpad).

**Smart Up AI** — answers questions from the signed-in person's own data only (fees, next exam, attendance, teacher for a subject, chapter notes, tomorrow's classes, office contact, admin briefing), opens pages, drafts messages to staff, and reports problems. The operations agent (`sentinel.js`) watches for errors, missing meeting links, clashes, missing attendance, stale approvals and more, and reports them to admin.

**Privacy rule:** every query is scoped to the signed-in user. A parent sees only their own children, a student only themselves, teachers only the classes the admin gave them, office departments no student data at all; changing a URL or calling a function directly is refused.

## Smartup Learning website (separate repository)

The Smartup Learning website (the rebuild of smartuplearning.in) now lives in its own repository, **Smartup-Ad-web**: https://github.com/aaronsebast/Smartup-Ad-web, live at https://aaronsebast.github.io/Smartup-Ad-web/. The two sites do not link to each other. The only connection is that its free demo and Ask Smartup forms send enquiries to this portal's marketing inbox (job applications go to the admins), handled by `ingestLeads()` in `portal/js/db.js`.

## Living owl logo

`assets/js/owl.js` turns every Smart Up logo image into an SVG owl whose eyes follow the pointer, blink, glance around when idle, watch the field you type in, close while a password is typed, and go cross-eyed up close. It runs on the website, syllabus page, portal (sign-in and every page) and the second site. Printed documents keep the plain logo; *reduce motion* keeps it still.

## Loading screen and motion

- **First-load splash** (`assets/css/loader.css`, `assets/js/loader.js`, markup at the top of `<body>` in `index.html`, `syllabus.html` and `portal/index.html`). The owl pops in with its eyes shut, opens them, looks left and right, blinks twice, hops and winks while "Smart Up" spells itself out over a thin progress line. When the page has loaded (at least 1.2 s, never later than 2.2 s; the portal waits until it has started, at most 3.5 s), a circle opens from the owl and the owl flies into the logo it belongs to. The first page of a visit plays it in full; later pages in the same tab get a short hello of about half a second. It is plain HTML and CSS, so it shows before any script runs; if `loader.js` fails it hides itself after about three seconds, and with JavaScript off it never shows. *Reduce motion* gets a still owl and a quick fade. It is a fixed overlay with `role="status"`, so nothing on the page moves underneath it and focus is never trapped.
- **Owl personality** (`assets/js/owl.js`): a slow look around the room now and then, sleepy half-closed eyes after 20 seconds without activity (any movement wakes it with a double blink), a happy squint while the pointer is on a main button, and a glance in the direction you scroll. It still runs on one animation frame loop, now paused in hidden tabs.
- **Website motion** (`assets/css/motion.css`, `assets/js/motion.js`): sections arrive as you scroll with varied timing, the hero headline rises word by word after the splash, the books spring back onto the shelf, the shelf drifts slightly as you scroll, numbers count up, main buttons lean towards the pointer and ripple where pressed, course cards flip in and tilt with a soft light, one ink line slides to the section you are reading, the header tightens once you scroll, a reading-progress line runs along the top, and a back-to-top button shows how far you have read. The theme switch morphs moon into sun and grows the new colours in a circle from the button. FAQ answers fade in as they open, the search and course windows close with a short fall, form fields respond to focus, and a sent enquiry gets an owl cheer with a small burst of paper. On the syllabus page the books flip in on every filter change and chapter lists follow one after another.
- **Safe by default**: everything is transform and opacity, one shared animation frame, no scroll-jacking. Content is only hidden once `motion.js` has started, every reveal marker is removed as soon as it has played, and a safety pass shows anything already on screen. *Reduce motion* turns all of it off (counters land at once). No inline scripts or event handlers, so it works under a `script-src 'self'` policy.

## Files

| Path | Purpose |
|------|---------|
| `index.html` · `syllabus.html` | Website pages |
| `assets/css/site.css` · `assets/js/common.js` · `home.js` · `syllabus.js` | Website design system and behaviour. No libraries and no build step |
| `assets/img/portal/` | Screenshots of the portal (demo data) shown on the home page |
| `assets/data/syllabus.js` | Every textbook and chapter, Classes 7–12, Kerala SCERT and CBSE |
| `assets/img/smartup-logo.png` + icons | Smart Up owl logo, favicon and app icons |
| `portal/index.html` · `portal/css/portal.css` · `pro.css` | Portal shell and design system (light/dark, large text, responsive) |
| `portal/js/db.js` | Data layer: sign-in, sessions, permissions, scoped queries, approvals, notifications, audit log, live sync between tabs |
| `portal/js/board.js` · `palette.js` · `inbox.js` · `actions.js` · `motion.js` | Day board, search, notification panel, the New menu, live-change motion |
| `portal/js/views/broadcast.js` · `calendar.js` · `student360.js` | Group messages, calendar, student page |
| `portal/js/seed.js` | Demo data (fictional) |
| `portal/js/materials.js` | Links to the official Kerala Samagra and NCERT textbooks per class and subject |
| `portal/js/views/*.js` | Parent, student, staff and admin pages; `marketing.js` · `finance.js` · `it.js` department portals; `ops.js` enquiries, team requests, P&L and payroll shared by admin and departments |
| `portal/js/xlsx.js` · `report.js` | Excel (.xlsx) writer (single and multi-sheet) and the full portal workbook |
| `portal/js/pdf.js` | Small PDF writer for payslips, invoices and receipts (no library) |
| `portal/js/brain.js` | Smart Up AI's request router (IT / Finance / Marketing / admin), enquiry scoring, and the IT, payroll and admissions playbooks |
| `portal/js/insights.js` | Per-student analytics for the AI progress report (averages, trends, subjects, chapters, rank, study plan) |
| `portal/js/views/progress.js` | AI progress report, teacher reviews and the home-page AI card |
| `portal/js/views/autopilot.js` · `approve.js` | AI autopilot page and feed; human approvals (admissions for admins, fee approvals for Finance) |
| `portal/js/assistant.js` · `sentinel.js` | Smart Up AI and the operations agent |
| `portal/js/ui.js` · `util.js` · `files.js` | Components, charts, helpers, file storage |
| `portal/js/vault.js` | Password hashing (PBKDF2) and the per-browser signing key for sessions and account records |
| `assets/js/boot.js` · `redirect.js` | Runs first on every page: frame guard and saved theme; redirects for the old portal links |
| `privacy.html` | Privacy notice linked from the footer and the enquiry form |
| `assets/js/owl.js` | Living owl logo used on every page |
| `portal/manifest.webmanifest` · `portal/sw.js` | Install to home screen; network-first offline cache of the app shell only |

## Security notes

The portal is a **front-end demonstration**: its data lives in the browser, so anyone with the browser's developer tools can still change it. What the code enforces today, and what needs a server before real families use it:

**Enforced in the browser now**
- **Content-Security-Policy** on every page (`<meta>`): scripts only from this site (`script-src 'self'`, no inline scripts, no `eval`), no plugins (`object-src 'none'`), `base-uri 'self'`, `form-action 'self'`, no frames, `upgrade-insecure-requests`, fonts only from Google Fonts. The theme bootstrap and the old-link redirects are small files (`assets/js/boot.js`, `assets/js/redirect.js`); there are no inline event handlers or `javascript:` links. `style-src` keeps `'unsafe-inline'` because the owl logo adds a `<style>` element and the pages use inline `style` attributes for layout values; styles can't run code.
- **Clickjacking:** `frame-ancestors` is ignored in a `<meta>` CSP, so `boot.js` hides the page and tries to break out if another site frames it.
- **XSS:** everything people type (names, messages, remarks, enquiries, notices, the website announcement line, file names, searches, the AI assistant) is escaped with `esc()` or set with `textContent`. Meeting links must be `https://`, other links `http(s)://`, and anything else (`javascript:`, `data:`) is dropped when shown, even if storage was edited.
- **Passwords:** PBKDF2-SHA-256 (100,000 rounds, per-user salt) via WebCrypto, compared in constant time. Older saved demo data with single SHA-256 hashes still signs in and is upgraded on that sign-in.
- **Sessions:** signed with an HMAC key that is created non-extractable and kept in IndexedDB (`portal/js/vault.js`). Each account record is signed too. Role and identity always come from the signed account record, never from the session blob, so editing `localStorage`/`sessionStorage` can't turn a parent into an admin. *Open any account* sessions are signed with the admin's identity and checked again on the way back.
- **Lockout and idle sign-out:** 5 wrong passwords pause that username for 5 minutes, each wrong try waits a little longer, and staff/admin are signed out after 30 minutes without activity (also across reloads). *Keep me signed in* is only offered to, and only honoured for, parents and students.
- **Permissions:** every action checks the role from the signed account and scopes data to that person (a parent only their children, a teacher only the assigned classes). Edits copy only allowed fields, so a form can't change an id, owner or class it shouldn't.
- **Stored data:** JSON from storage is parsed defensively (a broken value can't stop the portal starting) and `__proto__` / `constructor` / `prototype` keys are dropped. Website enquiries arriving in the portal are cut to plain, short text with a safe id.
- **Uploads:** PDF, JPG, PNG or WEBP only, up to 15 MB, and the first bytes must match the type (a renamed SVG or HTML file is refused). Files are only opened in a tab as PDF or image; anything else downloads.
- **Enquiry form:** explicit consent from a parent, guardian or adult student, a link to the [privacy notice](privacy.html), no date of birth or school asked, a hidden spam field, a minimum time on the form, at most 3 enquiries per 10 minutes from one browser, length limits, and name and phone checks.
- **Service worker:** caches only same-origin `GET` requests for the portal's own files and shared assets; never data. Cache version bumped so old caches are removed.
- **Links** that open a new tab use `rel="noopener noreferrer"`. `.well-known/security.txt`, `robots.txt`, `sitemap.xml` and `.nojekyll` (so GitHub Pages serves `.well-known`) are included.

**Needs a server in production**
- **HTTP headers** that a `<meta>` tag can't set: `Strict-Transport-Security`, `Content-Security-Policy` with `frame-ancestors 'none'` (and a report endpoint), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` (for example `camera=(), microphone=(), geolocation=()`), and `Cross-Origin-Opener-Policy`. GitHub Pages can't send custom headers; Cloudflare, Netlify or the app server can.
- **Server-side authentication:** secure `HttpOnly; SameSite` cookies, rate limiting and lockout on the server, a second factor for staff and admin, password reset by a verified channel.
- **Database with row-level security** (for example Postgres/Supabase policies) so a parent can only ever read their own child's rows; unguessable ids for private records; every permission check above repeated on the server.
- **Files** in private storage with short-lived signed URLs, virus scanning, and type checks on the server.
- **Enquiry form → portal:** in this demo the form hands enquiries over inside the same browser. In production it must post to a server endpoint that validates the input again, rate-limits by IP, adds a CAPTCHA if spam appears, and records the consent with a timestamp.
- **Open any account** must be a server-side impersonation session, limited to admins, with the same banner, time limit and audit trail.
- **AI assistant:** calls to a language model go through the server, with the same per-user data scoping.
- **AI autopilot** acts only on routing (who handles a request). Money and access decisions (admissions, payslips, year end, fee approvals) always need a person.
- `robots.txt` only works at the root of a domain; on a custom domain it applies as written. The portal pages also carry `noindex`.
- No real Smart Up user data or credentials are in this repository.

## Syllabus sources (academic year 2026–27)
- **Kerala SCERT, Classes 7–10.** From the contents pages of the official English-medium textbooks on the Kerala Samagra portal (samagra.kite.kerala.gov.in). Classes 7 and 9: 2024 revised editions; Classes 8 and 10: 2025 revised editions.
- **Kerala Higher Secondary.** NCERT books for most subjects; Plus One Computer Science from the 2026 SCERT book. Others are labelled "Confirm edition with Smart Up".
- **CBSE.** New NCERT books (Curiosity, Ganita Prakash, Exploring Society for Classes 7–8; Exploration, Ganita Manjari, Understanding Society for Class 9) and rationalised NCERT editions for Classes 10–12.

## Tech
- No build step: plain HTML, CSS and ES modules, so it runs on any static host, including GitHub Pages.
- Fonts: Rubik, Fraunces and Roboto Mono (Google Fonts).
- Light and dark themes, responsive, keyboard accessible, respects `prefers-reduced-motion`.
- Licences: the website and portal use no third-party code. The typeface is Anek Latin (SIL Open Font Licence), from Google Fonts.

## Publish on GitHub Pages
Repo **Settings → Pages** → Deploy from a branch → `main` / `(root)`. The site goes live at `https://<user>.github.io/<repo>/`.
