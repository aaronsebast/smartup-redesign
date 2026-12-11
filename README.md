# Smart Up — Website Redesign Concept

A premium, animated redesign concept for **Smart Up** (K-12 tuition · Kerala State Board / SCERT & CBSE, Classes 7–12), plus an advanced learning-portal demo.

> **This is an independent redesign proposal**, built to pitch a new website. It is **not** the official Smart Up site and is not affiliated with Smart Up. All content mirrors the public live site for comparison purposes; the portal uses demo data only.

## What's inside

| File | Purpose |
|------|---------|
| `index.html` | Home page with all current site content. Includes a page loader, a Three.js 3D hero, a parallax 3D photo frame, a course finder for all 20 courses, a chapter lookup, pinned horizontal cards, a journey timeline, portals, FAQs and the enquiry form |
| `syllabus.html` | Syllabus explorer: chapter-wise lists for Classes 7–12, Kerala SCERT and CBSE, with search, filters, shareable links and printing |
| `login.html` | Sign-in for four roles: Student (OTP), Parent (large, simple UI with SMS code or username and password), Staff (password and SMS code) and Admin (password and authenticator code). Front end only |
| `portal.html` | Interactive portal demo for students, parents, staff and admin (`?role=` supported) |
| `assets/data/syllabus.js` | Syllabus data: every textbook, chapter and source label |
| `assets/css/site.css` | Design system for the home, syllabus and sign-in pages |
| `assets/css/styles.css` | Portal styles |
| `assets/js/common.js` | Loader, Lenis smooth scroll, custom cursor, magnetic buttons, reveals, header, mega menu, drawer, theme, toasts |
| `assets/js/hero3d.js` | Three.js hero scene (particles and floating solids that react to pointer and scroll) |
| `assets/js/home.js` · `syllabus.js` · `login.js` · `portal.js` | Page logic |
| `assets/vendor/` | GSAP 3 + ScrollTrigger, Lenis, Three.js, all vendored so there are no CDN calls for scripts |

## Syllabus sources (academic year 2026–27)
- **Kerala SCERT, Classes 7–10.** Chapter lists were read from the contents pages of the official English-medium textbooks on the Kerala Samagra portal (samagra.kite.kerala.gov.in). Classes 7 and 9 are the 2024 revised editions, and Classes 8 and 10 are the 2025 revised editions.
- **Kerala Higher Secondary.** Kerala prescribes NCERT books for most subjects. The Plus One Computer Science list comes from the 2026 SCERT book, and Plus Two Economics from the NCERT reprint published on Samagra. The rest are labelled "Confirm edition with Smart Up".
- **CBSE.** Covers the new NCERT books (Curiosity, Ganita Prakash and Exploring Society for Classes 7–8, and Exploration, Ganita Manjari and Understanding Society for Class 9 in 2026–27), plus the rationalised NCERT editions for Classes 10–12. ncert.nic.in could not be reached from the build environment, so these lists were cross-checked against published sources. Each book carries a label for this.

## Sign-in and security notes
- No usernames, passwords or codes are stored anywhere in this repository, which is public. The sign-in pages only check formats and then open the portal demo.
- Production plan: verify on the server; use SMS OTP for students and parents; use password plus a second factor for staff, and an authenticator app (TOTP) for admins; apply rate limiting and lockout on the server; use secure, HttpOnly cookies.
- `login.html` sends a Content-Security-Policy and `no-referrer`.

## Tech
- No build step. Plain HTML, CSS and JS with vendored libraries, so it works on any static host, including GitHub Pages.
- Fonts: Rubik (Smart Up's brand font), Fraunces and Roboto Mono, from Google Fonts.
- Light and dark themes and fully responsive. Respects `prefers-reduced-motion`, so all motion turns off. Keyboard accessible.
- Licences: GSAP (standard "no charge" licence), Lenis (MIT), Three.js (MIT).

## Publish on GitHub Pages
1. Push this folder to a GitHub repository.
2. Repo **Settings → Pages**.
3. Source: **Deploy from a branch** → Branch: `main` → Folder: `/ (root)` → **Save**.
4. Your site goes live at `https://<user>.github.io/<repo>/` in ~1 minute.

No framework, so Pages serves it as-is.
