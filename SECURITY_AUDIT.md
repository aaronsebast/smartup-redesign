# Smart Up (smartupedu.in) — Security & Quality Review

**Prepared for:** client pitch · **Date:** 11 Dec 2026
**Target:** https://smartupedu.in/
**Method:** *Passive, non-intrusive reconnaissance only* — public pages, HTTP response headers, and standard public files (`robots.txt`, `sitemap.xml`, `.well-known/`). **No exploitation, authentication bypass, injection, fuzzing, or load testing was performed.**

> ⚠️ **Scope & authorisation note (important).** A full "bug bounty"/penetration test — actively probing login, the portal APIs, or attempting to access records — must only be done **with written authorisation from Smart Up** (and ideally their hosting provider). Doing so without permission is unlawful in most jurisdictions. The findings below come entirely from information the site exposes publicly to any visitor. Items marked *(needs authorised testing)* are **risks to verify**, not confirmed vulnerabilities. This posture is itself a selling point: it shows the CEO you operate professionally and ethically.

---

## Stack observed
- **Framework:** Next.js (SSR) — `x-powered-by: Next.js`
- **Hosting:** Railway (`x-railway-edge: iad1`, `x-railway-request-id`)
- **CDN/Proxy:** Cloudflare (good — DDoS protection, email obfuscation in place)
- **Design:** mature in-house design-token system, light/dark themes, OTP passwordless auth. *The current site is already competent* — the pitch is elevation, not rescue.

---

## Findings

### 1. Missing HTTP security headers — **Medium**
None of the standard protective headers are sent on the main responses:
| Header | Present? | Risk if absent |
|---|---|---|
| `Strict-Transport-Security` (HSTS) | ❌ | Protocol-downgrade / SSL-strip |
| `Content-Security-Policy` | ❌ | No mitigation layer for XSS / injected scripts |
| `X-Frame-Options` / `frame-ancestors` | ❌ | Clickjacking (site can be iframed) |
| `X-Content-Type-Options: nosniff` | ❌ | MIME-sniffing |
| `Referrer-Policy` | ❌ | Referrer leakage |
| `Permissions-Policy` | ❌ | Unneeded browser APIs left enabled |

**Fix:** add them in `next.config.js` headers (or Cloudflare Transform Rules). ~1–2 hours. Quick, high-credibility win.

### 2. Framework disclosure — **Low**
`x-powered-by: Next.js` advertises the framework, helping an attacker target known CVEs. **Fix:** `poweredByHeader: false` in `next.config.js`.

### 3. Internal infrastructure hostname exposed — **Low–Medium**
`/student` issues a `307` redirect to **`https://learner-production-6d68.up.railway.app/`** — the raw Railway app URL. This:
- reveals the hosting provider and an internal app name,
- serves the student app from a non-branded, non-owned domain (phishing-confusion risk; harder to enforce cookie scope/CSP),
- exposes an origin that may bypass Cloudflare protections if hit directly.

**Fix:** put the learner app on a branded subdomain (e.g. `app.smartupedu.in`) behind Cloudflare; don't leak the origin.

### 4. Predictable, sequential resource identifiers — **Medium** *(needs authorised testing)*
Public course URLs use **hand-crafted sequential UUIDs**:
`/courses/7c001a55-0000-4000-8000-000000000001` … `-000000000006`.
These are trivially guessable/enumerable. For *public* course pages that's low-impact — **but if the authenticated portal, student records, invoices, test results, or any API use the same guessable pattern, it opens an IDOR risk** (one student reading another's data by changing an ID). **Recommendation:** verify server-side object-level authorisation on every record, and use unguessable random identifiers for anything private. *(Confirm only under authorisation.)*

### 5. Children's PII on a public form — **Compliance / Medium**
The enquiry form collects a **child's name, date of birth, and school** on an open, public page.
- Under India's **DPDP Act 2023**, processing children's personal data requires **verifiable parental consent** and data minimisation.
- No visible consent checkbox, privacy notice at the point of collection, or anti-abuse control (CAPTCHA / rate limit) → also a **spam/abuse** vector.

**Fix:** collect only phone/email up front; defer DOB/school to a verified conversation; add an explicit consent checkbox + link to a privacy notice; add rate limiting / CAPTCHA.

### 6. Authentication hardening — **Info** *(needs authorised testing)*
OTP passwordless login is good UX. Verify (with authorisation): OTP **rate limiting**, short code **expiry**, **lockout** after N attempts, no **account-enumeration** (same response whether or not a number is registered), and that session cookies are `Secure; HttpOnly; SameSite`.

### 7. No `security.txt` — **Low**
`/.well-known/security.txt` is absent. Adding one gives researchers a responsible-disclosure contact. ~15 min.

### 8. Empty sitemap & indexing — **SEO (not security)**
`sitemap.xml` is present but **empty**; some routes return `noindex`. Marketing/course pages should be in a real sitemap and indexable to be found on Google. Easy win for lead generation.

---

## Priority summary
| # | Finding | Severity | Effort |
|---|---|---|---|
| 1 | Missing security headers | Medium | Low |
| 3 | Railway origin / infra exposure | Low–Med | Low |
| 4 | Guessable IDs → possible IDOR | Medium* | Med |
| 5 | Children's PII + no anti-abuse | Medium | Low–Med |
| 2 | Framework disclosure | Low | Trivial |
| 6 | OTP/auth hardening | Info* | Med |
| 7 | No security.txt | Low | Trivial |
| 8 | Empty sitemap / SEO | — | Low |

\* needs authorised testing to confirm.

**Headline for the CEO:** *"Your current site is well-built. There are a handful of low-effort security and privacy hardening steps (headers, infra exposure, children's-data consent) worth closing, and one item — how private records are identified and access-controlled — that we'd confirm under a proper, authorised review. Our rebuild bakes all of these in by default."*

---

## How the redesign addresses each finding

The redesign is a static site plus a browser-only demo portal, so some fixes are built in and some are listed as server work for go-live (see README → Security notes).

| # | Finding | In the redesign |
|---|---|---|
| 1 | Missing security headers | Strict CSP on every page as a `<meta>` tag (scripts from this site only, no inline scripts or `eval`, no plugins, no frames, `base-uri`/`form-action` locked, `upgrade-insecure-requests`), `Referrer-Policy` as a `<meta>` tag, and a frame guard in `assets/js/boot.js` against clickjacking. HSTS, `frame-ancestors`, `nosniff` and `Permissions-Policy` need real response headers: add them at the host or CDN at launch. |
| 2 | Framework disclosure | Nothing to disclose: plain HTML, CSS and ES modules, no framework or server banner. |
| 3 | Railway origin exposed | One origin for site and portal (`/portal/`), no redirects to raw hosting URLs. In production, put the app behind the branded domain and CDN only. |
| 4 | Guessable ids / IDOR | Portal ids are random, and every read and write is scoped to the signed-in person (a parent only their children, a teacher only assigned classes); edits can't change ids or owners. The server must repeat this with row-level security. |
| 5 | Children's data on a public form | The form asks for a name, a phone number and the class only; email, question and the student's first name are optional, and date of birth and school are no longer asked. Explicit consent from a parent, guardian or adult student, a privacy notice (`privacy.html`) linked at the point of collection, a hidden spam field, a minimum fill time, at most 3 enquiries per 10 minutes per browser, and length and phone checks. Server-side rate limiting and consent records are needed at launch. |
| 6 | Authentication hardening | Demo portal: PBKDF2 password hashes compared in constant time, signed sessions whose role comes from a signed account record, lockout after 5 tries with growing delays, 30-minute idle sign-out for staff and admin, "keep me signed in" only for families, and an audited, time-limited "Open any account". Production needs server-side sessions in `HttpOnly; Secure; SameSite` cookies, server rate limits and a second factor for staff and admin. |
| 7 | No security.txt | `.well-known/security.txt` added (with `.nojekyll` so GitHub Pages serves it). |
| 8 | Empty sitemap | `sitemap.xml` lists the home, syllabus and privacy pages; `robots.txt` keeps the portal out of search, and portal pages carry `noindex`. |
