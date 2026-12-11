# Smart Up — Website Redesign Concept

A premium, animated redesign concept for **Smart Up** (K-12 tuition · Kerala State Board / SCERT & CBSE, Classes 7–12), plus an advanced learning-portal demo.

> **This is an independent redesign proposal**, built to pitch a new website. It is **not** the official Smart Up site and is not affiliated with Smart Up. All content mirrors the public live site for comparison purposes; the portal uses demo data only.

## What's inside

| File | Purpose |
|------|---------|
| `index.html` | Marketing homepage — all current site content, re-imagined with motion |
| `portal.html` | Advanced student/parent/teacher/admin learning portal (demo) |
| `login.html` | Passwordless OTP sign-in flow (demo) |
| `assets/css/styles.css` | Design system + premium styling (reuses Smart Up's brand tokens) |
| `assets/js/app.js` | Homepage interactions & animations |
| `assets/js/portal.js` | Portal views, role switching, SVG charts, live countdown |

## Tech
- **Zero build step, zero dependencies** — plain HTML/CSS/JS. Works on any static host.
- Fonts: Rubik + Roboto Mono (Google Fonts).
- Light & dark themes, fully responsive, respects `prefers-reduced-motion`.

## Publish on GitHub Pages
1. Push this folder to a GitHub repository.
2. Repo **Settings → Pages**.
3. Source: **Deploy from a branch** → Branch: `main` → Folder: `/ (root)` → **Save**.
4. Your site goes live at `https://<user>.github.io/<repo>/` in ~1 minute.

No framework, so Pages serves it as-is.
