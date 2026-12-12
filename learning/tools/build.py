#!/usr/bin/env python3
"""Builds the Smartup Learning pages (learning/*.html) from data/content.json and data/blog.json.

Run from anywhere:  python3 learning/tools/build.py
Edit copy here, edit lists (results, faculty, timeline, life, videos) in data/content.json.
"""
import html, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = json.load(open(os.path.join(ROOT, "data", "content.json"), encoding="utf-8"))
BLOG = json.load(open(os.path.join(ROOT, "data", "blog.json"), encoding="utf-8"))
E = lambda s: html.escape(str(s), quote=True)

PHONE, PHONE_T = "+91 88919 10919", "tel:+918891910919"
EMAIL = "info@smartupedu.in"
WA = "https://wa.me/918891910919"
SOCIAL = {
    "fb": "https://www.facebook.com/smartupeducations/", "ig": "https://www.instagram.com/smartupeducations/",
    "yt": "https://www.youtube.com/@smartupeducations", "li": "https://www.linkedin.com/company/smart-up-learning-ventures-pvt-ltd/",
    "fb2": "https://www.facebook.com/profile.php?id=61594263833669", "ig2": "https://www.instagram.com/smartup_cbse/", "yt2": "https://www.youtube.com/@smartup-cbse",
}
PLAY = "https://play.google.com/store/apps/details?id=com.paperlms.smartup"
APPSTORE = "https://apps.apple.com/in/app/smartup-learning/id6789860033"
CENTRES = [
    ("+91 73560 72139", "tel:+917356072139", [("Eraveli", "T7BtN9yKTBg9dGS47"), ("Fort Kochi", "Jc21d9sY4MX177As9"), ("Kadavanthra", "dHgturY8vL8KXyhM9")]),
    ("+91 73560 72108", "tel:+917356072108", [("Chullickal", "fPcDGwooDWMdMyQj8"), ("Moolamkuzhi", "GhSUr39w1vyMvzLi7"), ("Edappally", "Gp159hZFmEDV3xkb9")]),
    ("+91 73560 72098", "tel:+917356072098", [("Palluruthy", "nqiTJA4cjZeExYHe9"), ("Thoppumpady", "avuWtnrD2aYmXLnb6"), ("Vennala", "7MRpY4dZUXRkj8gB8")]),
]
MAPS = "https://maps.app.goo.gl/"
OWL = lambda w=40: f'<img src="../assets/img/smartup-logo.png" alt="" width="{w}" height="{round(w * .877)}">'


def ic(name, s=20):
    return f'<svg width="{s}" height="{s}" aria-hidden="true"><use href="#i-{name}"/></svg>'


def img(name, alt="", cls="", w=960, h=1280, eager=False, folder="img"):
    return (f'<img{" class=" + chr(34) + cls + chr(34) if cls else ""} src="media/{folder}/{name}.webp" alt="{E(alt)}" width="{w}" height="{h}"'
            f'{"" if eager else " loading=" + chr(34) + "lazy" + chr(34)} decoding="async">')


def lb(name, alt, group, inner, cls="ph"):
    """A photo that opens in the lightbox."""
    return f'<a class="{cls}" href="media/img/{name}.webp" data-lb="{E(group)}" data-cap="{E(alt)}" aria-label="{E("Open photo: " + alt)}">{inner}</a>'


def yt(v, cls=""):
    cover = f'media/img/{v["cover"]}.webp' if v.get("cover") else f'https://i.ytimg.com/vi/{v["id"]}/hqdefault.jpg'
    short = " yt--short" if v.get("short") else ""
    return (f'<figure class="yt{short} {cls}" data-r><button type="button" class="yt__btn" data-yt="{E(v["id"])}" data-title="{E(v["t"])}" aria-label="{E("Play “" + v["t"] + "” (YouTube)")}">'
            f'<img src="{cover}" alt="" loading="lazy" decoding="async" width="480" height="{853 if short else 360}"><span class="yt__play">{ic("play", 22)}</span></button>'
            f'<figcaption>{E(v["t"])}</figcaption></figure>')


def vid(name, title, sub=""):
    return (f'<figure class="vid" data-r><button type="button" class="vid__btn" data-video="media/video/{name}.mp4" data-title="{E(title)}" aria-label="{E("Play video: " + title)}">'
            f'<img src="media/video/{name}-poster.webp" alt="" loading="lazy" decoding="async" width="360" height="640"><span class="vid__play">{ic("play", 26)}</span>'
            f'<span class="vid__cap"><b>{E(title)}</b>{"<small>" + E(sub) + "</small>" if sub else ""}</span></button></figure>')


def hero(kicker, title, sub, extra="", art=""):
    return f'''<section class="phero{" phero--art" if art else ""}" aria-labelledby="ph-t">
  <div class="wrap phero__in">
    <div class="phero__copy">
      <p class="kicker" data-in>{kicker}</p>
      <h1 id="ph-t" class="phero__t">{title}</h1>
      {f'<p class="phero__sub" data-in>{sub}</p>' if sub else ""}
      {extra}
    </div>{art}
  </div>
</section>'''


def head_sec(kicker, title, sub="", light=False, row=""):
    return (f'<header class="sec__h{" sec__h--row" if row else ""}"><div><p class="kicker{" kicker--light" if light else ""}">{kicker}</p>'
            f'<h2 class="split">{title}</h2>{f"<p class={chr(34)}muted{chr(34)}>{sub}</p>" if sub else ""}</div>{row}</header>')


def cta_band(title="See Smartup for <em>yourself.</em>", sub="Join a free demo class, online or at a centre near you."):
    return f'''<section class="sec"><div class="wrap"><div class="band" data-r>
  <div class="band__owl" aria-hidden="true">{OWL(120)}</div>
  <div class="band__copy"><h2 class="split">{title}</h2><p>{sub}</p></div>
  <div class="band__btns"><a class="btn btn--sun btn--lg" href="demo.html" data-magnetic>Find your program {ic("arrow", 18)}</a><a class="btn btn--glass-d btn--lg" href="contact.html">Find a centre</a></div>
</div></div></section>'''


ICONS = '''<svg width="0" height="0" style="position:absolute" aria-hidden="true">
<symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="i-play" viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></symbol>
<symbol id="i-phone" viewBox="0 0 24 24"><path d="M6.6 3h3l1.5 4.2-2 1.3a12 12 0 0 0 6.4 6.4l1.3-2 4.2 1.5v3A2.6 2.6 0 0 1 18.4 20 15.4 15.4 0 0 1 4 5.6 2.6 2.6 0 0 1 6.6 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></symbol>
<symbol id="i-mail" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m4 7 8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></symbol>
<symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="9.5" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/></symbol>
<symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="i-dash" viewBox="0 0 24 24"><path d="M7 12h10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></symbol>
<symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 8h16M4 16h16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></symbol>
<symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></symbol>
<symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></symbol>
<symbol id="i-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="i-left" viewBox="0 0 24 24"><path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="i-right" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></symbol>
<symbol id="i-wa" viewBox="0 0 24 24"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a5 5 0 0 1-2.7-2.7l.8-1-1-2z" fill="currentColor"/></symbol>
<symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 21a8 8 0 0 1 16 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></symbol>
<symbol id="i-users" viewBox="0 0 24 24"><circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="16.5" cy="9" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2.5 20a5.5 5.5 0 0 1 11 0M13.5 20a4 4 0 0 1 8 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></symbol>
<symbol id="i-layers" viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5zM3 13l9 5 9-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></symbol>
<symbol id="i-book" viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></symbol>
<symbol id="i-spark" viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" fill="currentColor"/></symbol>
<symbol id="i-trophy" viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5a3.5 3.5 0 0 0 3.6 4M16 6h3.5a3.5 3.5 0 0 1-3.6 4M12 13v4M8.5 21h7M9.5 17h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="i-chart" viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></symbol>
<symbol id="i-cal" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></symbol>
<symbol id="i-chat" viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 10h8M8 13h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></symbol>
<symbol id="i-moon" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></symbol>
<symbol id="i-note" viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 3v5h5M10 13h6M10 17h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></symbol>
<symbol id="i-replay" viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 9l5 3-5 3z" fill="currentColor"/></symbol>
<symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" fill="currentColor"/></symbol>
<symbol id="i-fb" viewBox="0 0 24 24"><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v7h4v-7h3l1-4h-4V8.5c0-.3.2-.5.5-.5z" fill="currentColor"/></symbol>
<symbol id="i-ig" viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.3" cy="6.7" r="1.1" fill="currentColor"/></symbol>
<symbol id="i-yt" viewBox="0 0 24 24"><rect x="2.5" y="5.5" width="19" height="13" rx="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m10 9 5 3-5 3z" fill="currentColor"/></symbol>
<symbol id="i-li" viewBox="0 0 24 24"><path d="M5 9h3v10H5zM6.5 4.5a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM10.5 9h3v1.5c.6-1 1.8-1.8 3.4-1.8 2.6 0 3.6 1.7 3.6 4.4V19h-3v-5.3c0-1.4-.4-2.3-1.7-2.3-1.4 0-2.3 1-2.3 2.6V19h-3z" fill="currentColor"/></symbol>
<symbol id="i-gplay" viewBox="0 0 24 24"><path d="M4.5 3.2 14 12l-9.5 8.8a1.4 1.4 0 0 1-.6-1.1V4.3c0-.5.2-.9.6-1.1zM15.2 10.8 6.7 2.6l11 6.3zM15.2 13.2l2.5 2-11 6.2zM18.9 9.6l2.2 1.3c.9.5.9 1.7 0 2.2l-2.2 1.3-2.7-2.4z" fill="currentColor"/></symbol>
<symbol id="i-apple" viewBox="0 0 24 24"><path d="M16.4 12.6c0-2.4 2-3.5 2-3.6a4.4 4.4 0 0 0-3.4-1.9c-1.5-.1-2.8.9-3.5.9s-1.8-.8-3-.8A4.5 4.5 0 0 0 4.7 9.5c-1.6 2.8-.4 6.9 1.2 9.2.8 1.1 1.7 2.3 2.9 2.3s1.6-.7 3-.7 1.8.7 3 .7 2-1.1 2.8-2.2a9.7 9.7 0 0 0 1.3-2.6 3.9 3.9 0 0 1-2.5-3.6zM14.1 5.6A4 4 0 0 0 15 2.5a4.1 4.1 0 0 0-2.7 1.4 3.8 3.8 0 0 0-1 3 3.4 3.4 0 0 0 2.8-1.3z" fill="currentColor"/></symbol>
<symbol id="i-briefcase" viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 12.5h18" fill="none" stroke="currentColor" stroke-width="1.8"/></symbol>
<symbol id="i-target" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/></symbol>
<symbol id="i-up" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
</svg>'''

NAV_MAIN = [("index.html", "Home"), ("story.html", "Our Story"), ("results.html", "Results"), ("courses.html", "Courses"), ("app.html", "Smartup App"), ("contact.html", "Contact")]
NAV_MORE = [
    ("About Smartup", [("founders.html", "Founders", "The four people who lead Smartup"), ("faculty.html", "Faculty", "35 teachers and mentors"), ("life.html", "Life @ Smartup", "Talent Eve, Shoot the Drugs, CWC"), ("alumni.html", "Alumni", "Where our students go")]),
    ("Watch &amp; read", [("videos.html", "YouTube classes", "Free classes from our teachers"), ("testimonials.html", "Testimonials", "Students and parents"), ("blog.html", "Blog", "Ideas for better exam days"), ("quest.html", "Smartup Quest", "A free challenge, Classes 5–10")]),
    ("Talk to us", [("ask.html", "Ask Smartup", "Questions, answered"), ("careers.html", "Teach with Smartup", "12 openings"), ("community.html", "Community", "Our channels"), ("contact.html", "Centres &amp; contact", "9 centres, 5–9 pm")]),
]


def page(slug, title, desc, body, boot=False, cls=""):
    more = "".join(f'<div class="mega__col"><b>{g}</b>' + "".join(f'<a href="{h}"{" aria-current=" + chr(34) + "page" + chr(34) if h == slug else ""}><span>{t}</span><small>{s}</small></a>' for h, t, s in items) + "</div>" for g, items in NAV_MORE)
    links = "".join(f'<a href="{h}"{" class=" + chr(34) + "on" + chr(34) + " aria-current=" + chr(34) + "page" + chr(34) if h == slug else ""}>{t}</a>' for h, t in NAV_MAIN[1:])
    drawer = "".join(f'<a href="{h}">{t}</a>' for h, t in NAV_MAIN) + "".join(f'<a href="{h}" class="sm">{t}</a>' for _, items in NAV_MORE for h, t, _ in items if h != "contact.html")
    boot_html = f'''<div class="boot" aria-hidden="true"><div class="boot__owl">{OWL(120)}</div><p class="boot__word">Smartup <em>Learning</em></p><p class="boot__tag">Make parents proud</p></div>''' if boot else ""
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}" />
<meta name="theme-color" content="#5f2ea9" />
<meta property="og:title" content="{E(title)}" />
<meta property="og:description" content="{E(desc)}" />
<meta property="og:image" content="media/brand/og.jpg" />
<meta property="og:type" content="website" />
<meta name="referrer" content="strict-origin-when-cross-origin" />
<link rel="icon" href="media/brand/icon-192.png" type="image/png" sizes="192x192" />
<link rel="apple-touch-icon" href="media/brand/apple-touch-icon.png" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@1,9..144,400;1,9..144,600&family=Rubik:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
<link rel="stylesheet" href="../assets/vendor/lenis.css" />
<link rel="stylesheet" href="css/learning.css" />
<script>document.documentElement.classList.add("js");</script>
</head>
<body data-page="{slug[:-5]}" class="{cls}">
<a class="skip" href="#main">Skip to content</a>
{ICONS}
{boot_html}
<div class="curtain" aria-hidden="true"><div class="curtain__owl">{OWL(84)}</div></div>
<div class="aurora" aria-hidden="true"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>
<div class="progress" aria-hidden="true"></div>
<div class="cursor-glow" aria-hidden="true"></div>
<header class="nav" id="nav">
  <div class="nav__bar">
    <a class="nav__brand" href="index.html" aria-label="Smartup Learning — home">{OWL(38)}<span><b>Smartup</b><small>Learning</small></span></a>
    <nav class="nav__links" aria-label="Main">{links}
      <div class="more"><button type="button" class="more__btn" aria-expanded="false" aria-controls="mega">More {ic("down", 16)}</button>
        <div class="mega" id="mega" hidden><div class="mega__in">{more}</div></div></div>
    </nav>
    <div class="nav__cta">
      <a class="btn btn--ghost btn--sm nav__call" href="{PHONE_T}">{ic("phone", 16)}<span>{PHONE}</span></a>
      <a class="btn btn--primary btn--sm" href="demo.html" data-magnetic>Find your program</a>
      <button class="nav__menu" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="drawer">{ic("menu", 22)}</button>
    </div>
  </div>
</header>
<div class="drawer" id="drawer" hidden><nav aria-label="Mobile">{drawer}<a href="demo.html" class="drawer__cta">Find your program →</a></nav>
  <p class="drawer__foot"><a href="{PHONE_T}">{PHONE}</a> · <a href="mailto:{EMAIL}">{EMAIL}</a></p></div>
<main id="main">
{body}
</main>
<footer class="foot">
  <div class="foot__owl" aria-hidden="true">{OWL(86)}</div>
  <div class="wrap foot__top">
    <div class="foot__brand">
      <a href="index.html" class="foot__logo">{OWL(54)}<span><b>Smartup</b><small>Learning</small></span></a>
      <p>Tuitions in Kochi and online for CBSE and Kerala State Board, classes 8 to +2. Since 2014.</p>
      <div class="foot__social">
        <a href="{SOCIAL['fb']}" target="_blank" rel="noopener" aria-label="Facebook">{ic("fb")}</a>
        <a href="{SOCIAL['ig']}" target="_blank" rel="noopener" aria-label="Instagram">{ic("ig")}</a>
        <a href="{SOCIAL['yt']}" target="_blank" rel="noopener" aria-label="YouTube">{ic("yt")}</a>
        <a href="{SOCIAL['li']}" target="_blank" rel="noopener" aria-label="LinkedIn">{ic("li")}</a>
      </div>
    </div>
    <nav class="foot__links" aria-label="Footer">
      <div><b>Learn</b><a href="courses.html">Courses</a><a href="results.html">Results</a><a href="app.html">Smartup App</a><a href="quest.html">Smartup Quest</a><a href="videos.html">YouTube classes</a><a href="blog.html">Blog</a></div>
      <div><b>About</b><a href="story.html">Our Story</a><a href="founders.html">Founders</a><a href="faculty.html">Faculty</a><a href="life.html">Life @ Smartup</a><a href="testimonials.html">Testimonials</a><a href="alumni.html">Alumni</a></div>
      <div><b>Connect</b><a href="contact.html">Centres &amp; contact</a><a href="ask.html">Ask Smartup</a><a href="careers.html">Teach with Smartup</a><a href="community.html">Community</a><a href="privacy.html">Privacy</a></div>
      <div class="foot__reach"><b>Reach us</b><a href="{PHONE_T}">{ic("phone", 16)} {PHONE}</a><a href="mailto:{EMAIL}">{ic("mail", 16)} {EMAIL}</a><span>{ic("clock", 16)} Every centre, 5–9 pm</span></div>
    </nav>
  </div>
  <div class="wrap foot__word" aria-hidden="true">smartup</div>
  <div class="wrap foot__base"><span>© <span class="yr">2026</span> Smartup Eduventures Private Limited · Thomson Building, Cheruparambath Road, Kadavanthra, Ernakulam 682020</span><span><a href="../portal/">Smart Up portal</a> · <a href="../index.html">Main site</a></span></div>
</footer>
<a class="wa" href="{WA}" target="_blank" rel="noopener" aria-label="WhatsApp Smartup">{ic("wa", 26)}</a>
<button class="totop" type="button" aria-label="Back to top">{OWL(30)}<span>{ic("up", 14)}</span></button>
<a class="mcta" href="demo.html">Find your program</a>
<div class="modal" id="modal" hidden role="dialog" aria-modal="true" aria-label="Media viewer"><div class="modal__bg" data-close></div>
  <div class="modal__box"><button class="modal__x" type="button" data-close aria-label="Close">{ic("x", 22)}</button>
    <button class="modal__nav modal__prev" type="button" aria-label="Previous">{ic("left", 24)}</button><div class="modal__stage"></div><button class="modal__nav modal__next" type="button" aria-label="Next">{ic("right", 24)}</button>
    <p class="modal__cap"></p></div></div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script src="../assets/vendor/gsap.min.js"></script>
<script src="../assets/vendor/ScrollTrigger.min.js"></script>
<script src="../assets/vendor/lenis.min.js"></script>
<script src="../assets/js/owl.js"></script>
<script src="js/learning.js"></script>
</body>
</html>
'''


# ------------------------------------------------------------------ shared blocks
def centres_block(compact=False):
    out = '<div class="centres">'
    for ph, tel, cs in CENTRES:
        out += f'<article class="cgrp" data-r><a class="cgrp__call" href="{tel}">{ic("phone", 18)}<span><small>Call</small><b>{ph}</b></span></a><ul>'
        for name, code in cs:
            out += f'<li><span class="cgrp__dot"></span><b>{name}</b><a href="{MAPS}{code}" target="_blank" rel="noopener">Directions {ic("arrow", 14)}</a></li>'
        out += '</ul></article>'
    return out + '</div>'


def programs_block():
    pro = [("Smartup Pro", "1:1", "Personal attention", ["Student diagnosis &amp; learning plan", "Mentorship and counselling", "Monthly parent meetings"], "1:1 Mentorship", "pro"),
           ("Smartup Trio", "1:3", "Learn together", ["Three-student learning format", "Mentorship and regular evaluations", "Parent meetings every two months"], "1:3 Mentorship", "trio"),
           ("Smartup Power", "Micro", "Shared momentum", ["Competency-based learning", "Daily, weekly &amp; monthly evaluations", "Quarterly parent meetings"], "Mentorship included", "power")]
    cards = "".join(f'''<article class="prog" data-tilt>
      <span class="prog__ratio">{r}</span><p class="prog__tag">{tag}</p><h3>{n}</h3>
      <ul>{"".join(f"<li>{ic('check', 16)}{x}</li>" for x in pts)}</ul>
      <p class="prog__m">{ic("users", 16)} {m}</p>
      <a class="prog__go" href="demo.html?program={k}">Ask about {n.split()[1]} {ic("arrow", 16)}</a></article>''' for n, r, tag, pts, m, k in pro)
    inc = ["Competency-based learning", "Experienced teaching panel", "AI-integrated learning app and LMS", "Daily, weekly and monthly evaluations", "WhatsApp learning groups and resources"]
    return f'''<div class="tabs" data-tabs>
  <div class="seg" role="tablist" aria-label="Programs"><button role="tab" aria-selected="true" data-tab="cbse">CBSE</button><button role="tab" aria-selected="false" data-tab="state">State Board</button><button role="tab" aria-selected="false" data-tab="centres">Offline centres</button><i class="seg__pill" aria-hidden="true"></i></div>
  <div class="tabpanel" data-panel="cbse"><p class="tabpanel__h">CBSE online programs</p><div class="progs">{cards}</div>
    <div class="incl" data-r><b>Every CBSE program includes</b><ul>{"".join(f"<li>{ic('spark', 14)}{x}</li>" for x in inc)}</ul></div></div>
  <div class="tabpanel" data-panel="state" hidden><div class="state" data-r>
    <div class="state__copy"><p class="prog__tag">Online</p><h3>State Board programme</h3>
      <ul>{"".join(f"<li>{ic('check', 16)}{x}</li>" for x in ["Concepts taught through board-style questions", "Daily practice, SCERT exercises and doubt support", "Regular assessments and focused exam revision"])}</ul>
      <a class="btn btn--primary" href="demo.html?program=state">Ask about State Board {ic("arrow", 16)}</a></div>
    <div class="state__inc"><b>The program includes</b><ul>{"".join(f"<li><span>{i + 1:02d}</span>{x}</li>" for i, x in enumerate(["Question-oriented teaching by experienced Smartup teachers", "Concepts taught through exam-style questions", "Competency-based learning", "Familiarity with the board exam pattern"]))}</ul></div></div></div>
  <div class="tabpanel" data-panel="centres" hidden><p class="tabpanel__h">Learn in person with Smartup teachers at 9 centres across Kochi, every centre open 5–9 pm.</p>{centres_block()}</div>
</div>'''


def posters_rail():
    ps = [r for r in C["results"] if r["kind"] == "poster" and r["img"].startswith("result-")]
    half = len(ps) // 2
    def row(items, rev):
        cells = "".join(f'<a class="rail__p" href="media/img/{r["img"]}.webp" data-lb="rail" data-cap="{E(r["alt"])}">{img(r["img"], r["alt"], w=960, h=1280)}</a>' for r in items)
        return f'<div class="rail{" rail--rev" if rev else ""}"><div class="rail__track">{cells}{cells.replace("data-lb=", "tabindex=" + chr(34) + "-1" + chr(34) + " aria-hidden=" + chr(34) + "true" + chr(34) + " data-lb=")}</div></div>'
    return f'<div class="rails" aria-label="Result posters">{row(ps[:half], False)}{row(ps[half:], True)}</div>'


# ------------------------------------------------------------------ pages
def p_home():
    hi = [("result-2026-sslc-107", "SSLC · 2026", "107 students with Full A+", "100% pass in SSLC 2026"),
          ("results-aysha-palakki", "Class 10 · 2026", "Aysha Palakki", "96%"),
          ("results-archana", "Plus Two · 2026", "Archana K.A", "1159/1200 · Full A+"),
          ("timeline-2020-results", "Plus One · 2020", "Abhishek N", "97.1%")]
    hic = "".join(f'<article class="hl" data-r>{lb(n, a, "home-results", img(n, a, w=960, h=1280), "hl__ph")}<div><small>{k}</small><b>{t}</b><span>{s}</span></div></article>'
                  for n, k, t, s, a in [(h[0], h[1], h[2], h[3], next((r["alt"] for r in C["results"] if r["img"] == h[0]), h[2])) for h in hi])
    life = [("life-talent-eve-stage", "Talent Eve", "Graduating students in gowns on the Talent Eve stage"), ("timeline-2025-shoot-the-drugs", "Shoot the Drugs", "Shoot the Drugs champions on the field"),
            ("timeline-2026-cwc-18", "Coffee With Chairman", "Coffee With Chairman, 18th edition"), ("life-talent-eve-dance", "Arts &amp; culture", "Students performing a dance at Talent Eve"), ("timeline-2025-tour", "Study tours", "Smartup students on a study tour, 2025")]
    bento = "".join(f'<a class="bento__i b{i}" href="life.html" data-r>{img(n, a)}<span>{t}</span></a>' for i, (n, t, a) in enumerate(life))
    return f'''
<section class="hero" id="top" aria-labelledby="hero-t">
  <div class="wrap hero__in">
    <div class="hero__copy">
      <p class="pill" data-in><span class="pill__dot"></span>Tuitions • CBSE &amp; State Board • 8 to +2</p>
      <h1 id="hero-t" class="hero__t"><span class="ln"><span>Make parents</span></span><span class="ln"><span><em>proud.</em></span></span></h1>
      <p class="hero__sub" data-in>Tuitions in Kochi and online for CBSE and Kerala State Board — live classes with mentorship, regular tests and updates for parents.</p>
      <div class="hero__btns" data-in>
        <a class="btn btn--primary btn--lg" href="demo.html" data-magnetic>Find your program {ic("arrow", 18)}</a>
        <a class="btn btn--glass btn--lg" href="story.html">Our story</a>
      </div>
      <p class="hero__trust" data-in><span class="avs">{"".join(f'<img src="media/img/{n}.webp" alt="" width="40" height="40" loading="lazy">' for n in ["faculty-liya-justin", "faculty-anjali-anand", "faculty-abhiram", "faculty-rohith-krishna-a"])}</span><span><b>35 teachers &amp; mentors</b> across 9 centres in Kochi</span></p>
    </div>
    <div class="collage" aria-hidden="true">
      <div class="collage__ring"></div>
      <figure class="cph cph--main" data-depth="14">{img("life-talent-eve-award", "", w=960, h=1440, eager=True)}</figure>
      <figure class="cph cph--poster" data-depth="-22">{img("result-2026-sslc-107", "", eager=True)}</figure>
      <figure class="cph cph--small" data-depth="26">{img("timeline-2026-cwc-18", "", w=960, h=640)}</figure>
      <div class="collage__owl" data-depth="-10">{OWL(150)}</div>
      <div class="chip chip--a" data-depth="30">{ic("trophy", 16)}<b>107</b> Full A+ · SSLC 2026</div>
      <div class="chip chip--b" data-depth="-28"><span class="dot dot--live"></span>9 centres · open 5–9 pm</div>
    </div>
  </div>
  <a class="scroll-cue" href="#stats" aria-label="Scroll down"><i></i></a>
</section>

<section class="stats" id="stats" aria-label="Smartup in numbers"><div class="wrap stats__in">
  <div class="stat" data-r><b><span data-count="12">12</span>+</b><span>Years of teaching</span><small>Since 2014</small></div>
  <div class="stat" data-r><b data-count="9">9</b><span>Centres in Kochi</span><small>October 2026</small></div>
  <div class="stat" data-r><b><span data-count="30000" data-fmt="in">30,000</span>+</b><span>Students reached</span><small>Since 2014</small></div>
  <div class="stat" data-r><b data-count="107">107</b><span>Full A+ in SSLC</span><small>SSLC 2026</small></div>
</div></section>

<div class="ribbon" aria-hidden="true"><div class="ribbon__track">{"".join(f"<span>{x}</span>" for x in ["CBSE", "Kerala State Board", "Classes 8 to +2", "Smartup Pro 1:1", "Smartup Trio 1:3", "Smartup Power", "9 centres in Kochi", "AI learning app", "Make parents proud"] * 2)}</div></div>

<section class="sec" id="programs" aria-labelledby="pr-t"><div class="wrap">
  {head_sec("Find your program", 'Programs for <em>CBSE and State Board.</em>', "Live online classes with mentorship, regular tests and updates for parents.", row=f'<a class="lnk" href="courses.html">All course details {ic("arrow", 16)}</a>')}
  {programs_block()}
</div></section>

<section class="sec sec--tint" id="results" aria-labelledby="re-t"><div class="wrap">
  {head_sec("Results", 'Results our students <em>earned.</em>', "Every figure names its exam and year.", row=f'<a class="lnk" href="results.html">See all results {ic("arrow", 16)}</a>')}
  <div class="hls">{hic}</div>
</div>{posters_rail()}</section>

<section class="sec" id="voices" aria-labelledby="vo-t"><div class="wrap">
  {head_sec("Student &amp; parent testimonials", 'In their <em>own words.</em>', "Students and parents on what changed after joining Smartup.", row=f'<a class="lnk" href="testimonials.html">More testimonials {ic("arrow", 16)}</a>')}
  <div class="vids">{vid("video-student-testimonial", "Students, in their own words")}{vid("video-student-and-parent", "A student and parent share their experience")}{vid("video-two-students", "Two students on learning at Smartup")}</div>
</div></section>

<section class="sec dark" id="alumni" aria-labelledby="al-t"><div class="wrap dark__split">
  <div class="dark__copy">{head_sec("Alumni", 'Back on the <em>Talent Eve stage.</em>', "Former Smartup students — now doctors, engineers and lecturers — share their journeys.", light=True)}
    <a class="btn btn--sun btn--lg" href="alumni.html" data-magnetic>All alumni journeys {ic("arrow", 18)}</a></div>
  <div class="vids vids--dark">{vid("video-story-7", "A Smartup journey")}{vid("video-story-mix", "Smartup stories")}{vid("video-story-mix-3", "More Smartup stories")}</div>
</div></section>

<section class="sec" id="life" aria-labelledby="li-t"><div class="wrap">
  {head_sec("Life @ Smartup", 'More than <em>marks.</em>', "Award nights, tournaments, mentoring with the Chairman and trips together.", row=f'<a class="lnk" href="life.html">See Life @ Smartup {ic("arrow", 16)}</a>')}
  <div class="bento">{bento}</div>
</div></section>

<section class="sec sec--tint" id="connect" aria-labelledby="co-t"><div class="wrap connect">
  <div>{head_sec("Connect with us", 'Talk to the <em>Smartup team.</em>', "Questions about classes, fees or centres? We are here 5–9 pm.")}</div>
  <div class="tiles">
    <a class="tile2" href="{PHONE_T}" data-r><span>{ic("phone", 22)}</span><small>Call us</small><b>{PHONE}</b></a>
    <a class="tile2" href="mailto:{EMAIL}" data-r><span>{ic("mail", 22)}</span><small>Email</small><b>{EMAIL}</b></a>
    <a class="tile2" href="contact.html" data-r><span>{ic("pin", 22)}</span><small>Visit a centre</small><b>9 Offline Centres in Kochi</b></a>
    <a class="tile2" href="careers.html" data-r><span>{ic("briefcase", 22)}</span><small>Teach with Smartup</small><b>12 openings for teachers and mentors</b></a>
  </div>
</div></section>
{cta_band()}'''


def p_story():
    rows = ""
    for i, t in enumerate(C["timeline"]):
        if t["year"] == "Next":
            continue
        media = "".join(lb(m["img"], m["alt"], "y" + t["year"], img(m["img"], m["alt"]), "tl__ph") for m in t["imgs"][:3])
        stat = f'<p class="tl__stat"><b>{E(t["stat"].split(" ")[0])}</b> {E(" ".join(t["stat"].split(" ")[1:]))}</p>' if t["stat"] else ""
        link = f'<a class="lnk" href="{E(t["link"])}" target="_blank" rel="noopener">Read the coverage {ic("arrow", 14)}</a>' if t["link"] else ""
        rows += f'''<li class="tl__row" data-r><div class="tl__year"><span>{t["year"]}</span></div><div class="tl__body"><h3>{E(t["title"])}</h3><p>{E(t["story"])}</p>{stat}{link}</div><div class="tl__media tl__media--{len(t["imgs"][:3])}">{media}</div></li>'''
    leaders = "".join(f'<a class="ldr" href="founders.html" data-r>{img(n, a, w=960, h=1280)}<span><b>{t}</b><small>{r}</small></span></a>' for n, t, r, a in [
        ("leader-mohamed-rayees", "Mohamed Rayees", "Chairman and CEO", "Mohamed Rayees speaking at Talent Eve"), ("leader-dhanesh-narayanan-achari", "Dhanesh Narayanan Achari", "Co-Founder and Vice Chairman", "Dhanesh Narayanan Achari speaking at Talent Eve"),
        ("leader-mohamed-shihas", "Mohamed Shihas K. Y.", "Founder and Director", "Mohamed Shihas K. Y. at Talent Eve"), ("leader-shanu", "Shanu K. Y.", "Co-Founder and Director", "Shanu K. Y. speaking at Talent Eve")])
    return hero("Our Story", '<span class="ln"><span>From 63 students</span></span><span class="ln"><span>to <em>30,000+.</em></span></span>',
                "Smartup opened its first branch in Kochi in 2014. Twelve years on, we teach at 9 centres and online — and the goal is still the same: make parents proud.",
                f'<div class="phero__btns" data-in><a class="btn btn--primary btn--lg" href="#timeline">Year by year {ic("down", 18)}</a><a class="btn btn--glass btn--lg" href="founders.html">Meet the founders</a></div>',
                f'<div class="phero__art phero__art--stack" aria-hidden="true">{img("timeline-2014-branch", "", w=960, h=540, eager=True, cls="s1")}{img("timeline-2026-talent-eve", "", w=960, h=640, eager=True, cls="s2")}<div class="phero__owl">{OWL(110)}</div></div>') + f'''
<section class="stats stats--flat" aria-label="Smartup in numbers"><div class="wrap stats__in">
  <div class="stat" data-r><b data-count="2014">2014</b><span>First branch</span><small>63 students</small></div>
  <div class="stat" data-r><b data-count="9">9</b><span>Centres today</span><small>Across Kochi</small></div>
  <div class="stat" data-r><b><span data-count="30000" data-fmt="in">30,000</span>+</b><span>Students reached</span><small>Since 2014</small></div>
  <div class="stat" data-r><b data-count="18">18</b><span>Coffee With Chairman</span><small>Editions</small></div>
</div></section>
<section class="sec" id="timeline" aria-labelledby="tl-t"><div class="wrap">
  {head_sec("12 years, year by year", 'A timeline of <em>firsts.</em>')}
  <ol class="tl"><svg class="tl__line" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 4 1000"><path d="M2 0V1000"/></svg>{rows}</ol>
</div></section>
<section class="sec"><div class="wrap"><div class="vision" data-r>
  <div class="vision__owl" aria-hidden="true">{OWL(150)}</div>
  <p class="kicker kicker--light">Next · Vision 2030</p>
  <h2 class="split">500+ Smartup-mentored professionals <em>on one stage.</em></h2>
  <p>Mentoring students beyond Class 12, through higher education and into careers — and bringing 500+ Smartup-mentored professionals together on one stage in 2030.</p>
</div></div></section>
<section class="sec sec--tint"><div class="wrap">
  {head_sec("Leadership", 'The people <em>behind Smartup.</em>', row=f'<a class="lnk" href="founders.html">Read their stories {ic("arrow", 16)}</a>')}
  <div class="ldrs">{leaders}</div>
  <blockquote class="mission" data-r><p><b>Our mission.</b> Offer the best, complete and easy-access learning opportunities to students by bridging the gap between hard work and excellence, through dedicated, knowledgeable teachers and interactive classes using advanced technology.</p></blockquote>
</div></section>
{cta_band()}'''


def p_results():
    years = sorted({r["year"] for r in C["results"]}, reverse=True)
    groups = ""
    order = ["Class 10 (CBSE)", "Plus Two", "Plus One", "SSLC"]
    for y in years:
        rs = [r for r in C["results"] if r["year"] == y]
        summ = [r for r in rs if r["kind"] == "summary"]
        sm = "".join(f'<article class="sum" data-board="State Board" data-r>{lb(r["img"], r["alt"], "sum" + y, img(r["img"], r["alt"]), "sum__ph")}<div><small>SSLC · {y}</small><h3>{E(r["name"])}</h3><p>{E(r["meta"])}</p></div></article>' for r in summ)
        exams = ""
        for ex in order:
            ps = [r for r in rs if r["exam"] == ex and r["kind"] != "summary"]
            if not ps:
                continue
            cells = "".join(f'<figure class="pst" data-r>{lb(r["img"], r["alt"], "g" + y + ex, img(r["img"], r["alt"]), "pst__ph")}<figcaption><b>{E(r["name"])}</b><span>{E(r["score"])}</span>{"<small>" + E(r["meta"]) + "</small>" if r["meta"] else ""}</figcaption></figure>' for r in ps)
            exams += f'<div class="exam" data-board="{ps[0]["board"]}"><h4>{ex.replace(" (CBSE)", "")} · {y} <span>{len(ps)} student{"s" if len(ps) > 1 else ""}</span></h4><div class="psts">{cells}</div></div>'
        groups += f'<section class="ygrp" data-year="{y}"><h3 class="ygrp__h"><span>{y}</span></h3>{f"<div class=sums>{sm}</div>" if sm else ""}{exams}</section>'
    chips = '<button type="button" class="chip2 on" data-y="all">All years</button>' + "".join(f'<button type="button" class="chip2" data-y="{y}">{y}</button>' for y in years)
    bchips = '<button type="button" class="chip2 on" data-b="all">All boards</button><button type="button" class="chip2" data-b="State Board">State Board</button><button type="button" class="chip2" data-b="CBSE">CBSE</button>'
    toppers = "".join(yt(v) for v in C["videos"] if v["cat"] == "Toppers Talk")
    return hero("Results", '<span class="ln"><span>Results our</span></span><span class="ln"><span>students <em>earned.</em></span></span>', "Every result names its exam and year, as published by Smartup. Tap a poster to see it in full.",
                f'<ul class="bigfacts" data-in><li><b data-count="107">107</b><span>Full A+ · SSLC 2026</span></li><li><b data-count="175">175</b><span>Distinction &amp; above · SSLC 2026</span></li><li><b data-count="127">127</b><span>Full A+ · SSLC 2023</span></li></ul>',
                f'<div class="phero__art phero__art--fan" aria-hidden="true">{img("results-archana", "", w=900, h=1600, eager=True, cls="f1")}{img("result-2026-sslc-107", "", eager=True, cls="f2")}{img("results-aysha-palakki", "", eager=True, cls="f3")}</div>') + f'''
<section class="sec sec--top"><div class="wrap">
  <div class="filters" data-r><div class="chips" data-filter="year">{chips}</div><div class="chips" data-filter="board">{bchips}</div></div>
  <div class="results">{groups}</div><p class="nores" hidden>No published results for this year and board. Try another filter.</p>
</div></section>
<section class="sec sec--tint"><div class="wrap">
  {head_sec("Toppers Talk", 'Hear it from <em>our toppers.</em>')}
  <div class="yts">{toppers}</div>
</div></section>
{cta_band("Your child could be <em>next.</em>")}'''


def p_courses():
    rows = [("Student diagnosis and personalised learning plan", 1, 0, 0), ("Strictly follows your school syllabus", 1, 1, 0), ("Competency-based learning", 1, 1, 1), ("Experienced teaching panel", 1, 1, 1),
            ("In-house teaching panel", 1, 0, 0), ("AI-integrated learning app and LMS", 1, 1, 1), ("Daily, weekly and monthly evaluations", 1, 1, 1), ("Academic counselling panel", 1, 0, 0), ("WhatsApp learning groups and resources", 1, 1, 1)]
    cell = lambda v: f'<td class="{"y" if v else "n"}">{ic("check" if v else "dash", 18)}<span class="sr">{"Yes" if v else "No"}</span></td>'
    table = "".join(f"<tr data-r><th scope=row>{t}</th>{cell(a)}{cell(b)}{cell(c)}</tr>" for t, a, b, c in rows)
    table += f'<tr data-r><th scope="row">Mentorship</th><td class="y">1:1</td><td class="y">1:3</td><td class="y">Included</td></tr><tr data-r><th scope="row">Parent meetings</th><td>Monthly</td><td>Every two months</td><td>Quarterly</td></tr>'
    return hero("Courses", '<span class="ln"><span>Programs built around</span></span><span class="ln"><span><em>every student.</em></span></span>', "CBSE and Kerala State Board, classes 8 to +2 — online, or at one of our centres in Kochi.",
                f'<div class="phero__btns" data-in><a class="btn btn--primary btn--lg" href="#cbse">CBSE programs</a><a class="btn btn--glass btn--lg" href="#state">State Board</a></div>',
                f'<div class="phero__art phero__art--orb" aria-hidden="true"><div class="orb"><div class="orb__ring"></div><div class="orb__ring r2"></div><div class="orb__glow"></div><div class="orb__owl">{OWL(240)}</div>'
                f'<div class="orbit"><span class="sat s1">{ic("user", 16)}Pro 1:1</span><span class="sat s2">{ic("users", 16)}Trio 1:3</span><span class="sat s3">{ic("layers", 16)}Power</span><span class="sat s4">{ic("book", 16)}State Board</span></div></div></div>') + f'''
<section class="sec sec--top" id="cbse"><div class="wrap">
  {head_sec("CBSE online programs", 'Three ways to learn, <em>compared line by line.</em>')}
  <div class="cmp" data-r><table><thead><tr><th scope="col"><span class="sr">Feature</span></th>
    <th scope="col"><small>Personal attention</small><b>Smartup Pro</b><span class="cmp__r">1:1</span></th>
    <th scope="col" class="hot"><small>Learn together</small><b>Smartup Trio</b><span class="cmp__r">1:3</span></th>
    <th scope="col"><small>Shared momentum</small><b>Smartup Power</b><span class="cmp__r">Micro batch</span></th></tr></thead>
    <tbody>{table}</tbody>
    <tfoot><tr><td></td><td><a class="btn btn--primary btn--sm" href="demo.html?program=pro">Ask about Pro</a></td><td><a class="btn btn--primary btn--sm" href="demo.html?program=trio">Ask about Trio</a></td><td><a class="btn btn--primary btn--sm" href="demo.html?program=power">Ask about Power</a></td></tr></tfoot></table></div>
</div></section>
<section class="sec sec--tint"><div class="wrap two">
  <div>{head_sec("How long each class is", 'Class length <em>by level.</em>')}
    <div class="lens">
      <div class="len" data-r><span>Class 8</span><i style="--w:75%"></i><b>1 hr 30 min</b></div>
      <div class="len" data-r><span>Classes 9 and 10</span><i style="--w:87.5%"></i><b>1 hr 45 min</b></div>
      <div class="len" data-r><span>Plus One and Plus Two</span><i style="--w:100%"></i><b>2 hr</b></div></div></div>
  <div class="split90" data-r><h3>A 1 hr 30 min class, step by step</h3>
    <div class="stack"><i style="--f:60" class="k1"></i><i style="--f:10" class="k2"></i><i style="--f:5" class="k3"></i><i style="--f:15" class="k4"></i></div>
    <ul class="legend"><li><i class="k1"></i>Teaching and concept delivery<b>1 hr</b></li><li><i class="k2"></i>Daily quiz or poll (DCC)<b>10 min</b></li><li><i class="k3"></i>Correction<b>5 min</b></li><li><i class="k4"></i>Doubts and discussion<b>15 min</b></li></ul></div>
</div></section>
<section class="sec"><div class="wrap">
  {head_sec("For parents", 'You always know <em>how your child is doing.</em>')}
  <div class="cards">
    <article class="card" data-r><span class="card__i">{ic("cal", 26)}</span><h3>Weekly update</h3><p class="card__k">Smartup Pro and Trio</p><ul class="mini">{"".join(f"<li>{x}</li>" for x in ["Attendance", "Topics completed", "Homework status", "Test performance and improvement"])}</ul></article>
    <article class="card" data-r><span class="card__i">{ic("chart", 26)}</span><h3>Monthly report</h3><p class="card__k">Every programme</p><ul class="mini">{"".join(f"<li>{x}</li>" for x in ["Marks", "Improvement", "Strengths", "Weak areas", "Teacher remarks", "Next month's target"])}</ul></article>
    <article class="card" data-r><span class="card__i">{ic("users", 26)}</span><h3>Mentors</h3><p class="card__k">Follow-up, attendance, homework, motivation and parent communication</p><ul class="mini">{"".join(f"<li>{x}</li>" for x in ["Smartup Pro: 1:1 Mentorship", "Smartup Trio: 1:3 Mentorship", "Smartup Power: mentorship included"])}</ul></article>
  </div>
</div></section>
<section class="sec dark" id="state"><div class="wrap">
  {head_sec("State Board program", 'Question-oriented teaching by <em>experienced Smartup teachers.</em>', light=True)}
  <div class="sb">
    <article class="sb__c" data-r><h3>Teaching method</h3><ul class="ticks">{"".join(f"<li>{ic('check', 18)}{x}</li>" for x in ["Concept delivery through exam-based questions", "Chapter-wise explanation of SCERT texts", "Previous Year Questions in every class", "Board-exam-oriented teaching"])}</ul></article>
    <article class="sb__c" data-r><h3>Each class, about 2 hr</h3><ol class="clock">{"".join(f"<li><b>{a}</b><span>{b}</span></li>" for a, b in [("1 hr 30 min", "Teaching session"), ("5 min", "Break"), ("10 min", "Daily quiz (DCC)"), ("15 min", "Doubt clearance")])}</ol></article>
    <article class="sb__c" data-r><h3>Daily practice</h3><ul class="ticks">{"".join(f"<li>{ic('check', 18)}{x}</li>" for x in ["A daily workout of PYQs, expected board questions and SCERT exercises, due the next day", "Step-by-step solutions for every workout", "WhatsApp learning groups with notes, MCQs and exam tips", "A quarterly grand test with rank analysis and a performance report"])}</ul></article>
    <article class="sb__c" data-r><h3>Before the exams</h3><ul class="ticks">{"".join(f"<li>{ic(i, 18)}{x}</li>" for i, x in [("yt", "Sure-shot questions, live on YouTube"), ("spark", "Most-expected questions and important derivations, live"), ("target", "PYQ marathon sessions"), ("replay", "Rapid revision classes, recorded"), ("moon", "Late Night Express revision on the app")])}</ul></article>
  </div>
  <p class="center"><a class="btn btn--sun btn--lg" href="demo.html?program=state" data-magnetic>Ask about State Board {ic("arrow", 18)}</a></p>
</div></section>
<section class="sec"><div class="wrap">
  {head_sec("In a classroom", '9 offline centres <em>across Kochi.</em>', "Learn in person with Smartup teachers. Every centre is open 5–9 pm.")}
  {centres_block()}
</div></section>
{cta_band()}'''


def p_app():
    screens = [("home", "Home", "Pick up the last lesson and see how practice is going."), ("courses", "Courses", "CBSE and Kerala State courses for every class."), ("lessons", "Lessons", "Every chapter laid out, with videos and live classes."),
               ("practice", "Practice", "Short question sets for each topic, plus review and history."), ("analysis", "Analysis", "Effort across videos, live classes and practice, and where you stand.")]
    phones = "".join(f'<figure class="phone" data-r><div class="phone__f">{img(n, "Smartup Learning app — " + t + " screen", w=480, h=1019, folder="app")}</div><figcaption><b>{t}</b><span>{d}</span></figcaption></figure>' for n, t, d in screens)
    stores = f'<div class="stores" data-in><a class="store" href="{PLAY}" target="_blank" rel="noopener">{ic("gplay", 24)}<span><small>Get it on</small><b>Google Play</b></span></a><a class="store" href="{APPSTORE}" target="_blank" rel="noopener">{ic("apple", 24)}<span><small>Download on the</small><b>App Store</b></span></a></div>'
    feats = [("note", "Notes from every class", "Class notes are shared through the app, so revision starts where the lesson ended."), ("replay", "Recorded classes", "Catch up on recorded classes within the week, at your own pace."),
             ("moon", "Late Night Express", "Quick revision sessions on the app before board exams."), ("spark", "AI-integrated learning and LMS", "Tracks practice and progress alongside live classes and daily quizzes.")]
    return hero("Smartup App", '<span class="ln"><span>Your classes, notes</span></span><span class="ln"><span>and revision <em>in one place.</em></span></span>',
                "Smartup Learning is our AI-integrated learning app and LMS, used by students in every program.", stores,
                f'<div class="phero__art phero__art--phones" aria-hidden="true"><div class="ph3 p1"><div class="phone__f">{img("courses", "", w=480, h=1019, folder="app", eager=True)}</div></div><div class="ph3 p2"><div class="phone__f">{img("home", "", w=480, h=1019, folder="app", eager=True)}</div></div><div class="ph3 p3"><div class="phone__f">{img("analysis", "", w=480, h=1019, folder="app", eager=True)}</div></div><div class="phero__owl">{OWL(96)}</div></div>') + f'''
<section class="sec sec--top"><div class="wrap">
  {head_sec("What students use it for", 'Built for <em>everyday learning.</em>')}
  <div class="cards cards--4">{"".join(f'<article class="card" data-r><span class="card__i">{ic(i, 26)}</span><h3>{t}</h3><p>{d}</p></article>' for i, t, d in feats)}</div>
</div></section>
<section class="sec sec--tint"><div class="wrap">
  {head_sec("Inside the app", 'Five screens, <em>one habit.</em>', row='<div class="hs__nav"><button type="button" class="rnd" data-hs="-1" aria-label="Scroll left">' + ic("left", 20) + '</button><button type="button" class="rnd" data-hs="1" aria-label="Scroll right">' + ic("right", 20) + '</button></div>')}
  <div class="hs" tabindex="0" aria-label="App screens">{phones}</div>
  <p class="center" data-r>Get Smartup Learning on Android and iPhone.</p>{stores.replace('data-in', 'data-r style="justify-content:center"')}
</div></section>
<section class="sec"><div class="wrap"><div class="quest" data-r>
  <div class="quest__copy"><p class="kicker">Free for students</p><h2 class="split">Try <em>Smartup Quest.</em></h2><p>A free learning challenge for Classes 5 to 10 that shows where your child stands in each subject.</p><a class="btn btn--primary btn--lg" href="quest.html" data-magnetic>Start Smartup Quest {ic("arrow", 18)}</a></div>
  <div class="quest__art" aria-hidden="true"><span class="hearts">{ic("heart", 22) * 5}</span><span class="lvls"><i>F</i><i>5</i><i>6</i><i>7</i><i>8</i><i>9</i><i>10</i></span>{OWL(120)}</div>
</div></div></section>'''


def p_contact():
    return hero("Centres &amp; contact", '<span class="ln"><span>Visit us, call us,</span></span><span class="ln"><span><em>ask us anything.</em></span></span>', "9 centres across Kochi, all open 5–9 pm. Centres near each other share one phone number — call the number above your centre, or open its map for directions.",
                f'<div class="phero__btns" data-in><a class="btn btn--primary btn--lg" href="{PHONE_T}">{ic("phone", 18)} {PHONE}</a><a class="btn btn--glass btn--lg" href="mailto:{EMAIL}">{ic("mail", 18)} Email us</a></div>',
                f'<div class="phero__art phero__art--map" aria-hidden="true"><div class="map">{"".join(f"<i class=pin style=--x:{x}%;--y:{y}%><b>{n}</b></i>" for n, x, y in [("Edappally", 62, 12), ("Vennala", 78, 30), ("Kadavanthra", 58, 44), ("Eraveli", 28, 52), ("Fort Kochi", 14, 40), ("Thoppumpady", 36, 64), ("Moolamkuzhi", 22, 76), ("Chullickal", 44, 80), ("Palluruthy", 30, 90)])}</div><div class="phero__owl">{OWL(90)}</div></div>') + f'''
<section class="sec sec--top"><div class="wrap">
  {head_sec("Our centres", 'Nine centres, <em>three numbers.</em>')}
  {centres_block()}
</div></section>
<section class="sec sec--tint"><div class="wrap two">
  <div>{head_sec("Talk to our team", 'We answer <em>every day, 5–9 pm.</em>')}
    <div class="tiles tiles--2">
      <a class="tile2" href="{PHONE_T}" data-r><span>{ic("phone", 22)}</span><small>Main line</small><b>{PHONE}</b></a>
      <a class="tile2" href="tel:+917356072079" data-r><span>{ic("phone", 22)}</span><small>Office</small><b>+91 73560 72079</b></a>
      <a class="tile2" href="tel:+917994436060" data-r><span>{ic("phone", 22)}</span><small>Office</small><b>+91 79944 36060</b></a>
      <a class="tile2" href="mailto:{EMAIL}" data-r><span>{ic("mail", 22)}</span><small>Email</small><b>{EMAIL}</b></a>
    </div></div>
  <article class="office" data-r>{img("timeline-2026-new-office", "Opening of Smartup's new office, 2026", w=960, h=1280)}<div><p class="kicker">Registered office</p><h3>Smartup Eduventures Private Limited</h3><p>Thomson Building, Cheruparambath Road, Kadavanthra, Ernakulam 682020, Kerala</p><a class="btn btn--primary" href="{MAPS}J94zDDBt6BUJRHPbA" target="_blank" rel="noopener">{ic("pin", 18)} Open in Maps</a></div></article>
</div></section>
{cta_band("Prefer to start with <em>a free class?</em>")}'''


def p_demo():
    centres = "".join(f"<option>{n}</option>" for _, _, cs in CENTRES for n, _ in cs)
    return f'''<section class="sec demo" aria-labelledby="dm-t"><div class="wrap demo__in">
  <div class="demo__copy">
    <p class="kicker" data-in>Find your program</p>
    <h1 id="dm-t" class="phero__t"><span class="ln"><span>Find the</span></span><span class="ln"><span><em>right program.</em></span></span></h1>
    <p class="phero__sub" data-in>Tell us about the student. We will call you back, suggest the program that fits and set up a free demo class.</p>
    <ol class="how" data-in>
      <li><span>1</span><div><b>Send the form</b><small>Or call us, 5–9 pm.</small></div></li>
      <li><span>2</span><div><b>We call you back</b><small>Within a day, to fix a time that suits you.</small></div></li>
      <li><span>3</span><div><b>Join the free class</b><small>Online or at a centre near you.</small></div></li>
    </ol>
    <div class="talk" data-in><b>Rather talk first?</b><a class="btn btn--glass" href="{PHONE_T}">{ic("phone", 18)} Call {PHONE}</a><a class="lnk" href="contact.html">Or call your nearest centre {ic("arrow", 14)}</a></div>
  </div>
  <form class="form" id="demoForm" novalidate data-form="demo" data-r>
    <div class="form__owl" aria-hidden="true">{OWL(76)}</div>
    <div class="form__body">
      <h2 class="form__h">Tell us about the student</h2>
      <div class="fld"><label for="dName">Student's name</label><input id="dName" name="name" autocomplete="name" maxlength="80" required><small class="fld__e">Please enter the student's name.</small></div>
      <div class="fld"><label for="dPhone">Mobile number</label><input id="dPhone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="+91" required><small class="fld__h">We call this number to fix the demo.</small><small class="fld__e">Enter a valid mobile number.</small></div>
      <div class="row2">
        <div class="fld"><label for="dClass">Class</label><select id="dClass" name="cls" required><option value="">Choose…</option><option>Class 8</option><option>Class 9</option><option>Class 10</option><option>Plus One (Class 11)</option><option>Plus Two (Class 12)</option></select><small class="fld__e">Choose a class.</small></div>
        <div class="fld"><label for="dBoard">Board</label><select id="dBoard" name="board" required><option value="">Choose…</option><option>CBSE</option><option>State Board</option><option>Other</option></select><small class="fld__e">Choose a board.</small></div>
      </div>
      <fieldset class="fld"><legend>Program <span class="muted">(optional)</span></legend><div class="opts" id="dProgram">
        {"".join(f'<label class="opt"><input type="radio" name="program" value="{v}"{" checked" if i == 0 else ""}><span>{t}</span></label>' for i, (v, t) in enumerate([("", "Not sure yet"), ("pro", "Smartup Pro"), ("trio", "Smartup Trio"), ("power", "Smartup Power"), ("state", "State Board programme")]))}</div></fieldset>
      <div class="row2">
        <div class="fld"><label for="dMode">Online or at a centre?</label><select id="dMode" name="mode" required><option value="">Choose…</option><option>Online</option><option>At a centre</option></select><small class="fld__e">Choose one.</small></div>
        <div class="fld"><label for="dCentre">Preferred centre <span class="muted">(optional)</span></label><select id="dCentre" name="centre"><option value="">Choose if learning at a centre</option>{centres}</select></div>
      </div>
      <div class="fld"><label for="dTime">Preferred time <span class="muted">(optional)</span></label><input id="dTime" name="time" maxlength="60" placeholder="e.g. weekdays after 6 pm"></div>
      <div class="hp" aria-hidden="true"><label for="dHp">Leave this empty</label><input id="dHp" name="website" tabindex="-1" autocomplete="off"></div>
      <p class="form__fine">We use these details only to reply to you. <a href="privacy.html">How we handle your data</a>.</p>
      <p class="form__err" role="alert" hidden></p>
      <button class="btn btn--primary btn--lg btn--block" type="submit" data-magnetic>Book my free demo {ic("arrow", 18)}</button>
    </div>
    <div class="form__done" aria-live="polite">
      <div class="done__mark"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg></div>
      <h3>Thank you!</h3><p class="done__t">Our team will call you within a day to fix a time for the demo class.</p>
      <div class="done__btns"><a class="btn btn--glass" href="{PHONE_T}">{ic("phone", 16)} Call {PHONE}</a><a class="btn btn--wa" data-wa href="{WA}" target="_blank" rel="noopener">{ic("wa", 16)} Continue on WhatsApp</a></div>
      <p class="form__fine">Your request went straight to the Smart Up marketing team’s portal.<br>Demo: sign in to the <a href="../portal/">portal</a> as <code>marketing1</code> / <code>marketing1</code> on this device to see it.</p>
      <button type="button" class="btn btn--ghost btn--sm" data-again>Send another</button>
    </div>
  </form>
</div></section>'''


def p_founders():
    L = [("leader-mohamed-rayees", "Chairman and CEO", "Mohamed Rayees", "Mohamed Rayees is the Chairman and CEO of Smartup, with over a decade of experience in education and student development. He leads initiatives that combine quality education, meaningful mentorship and opportunities for students to build confidence, discipline and life skills — including Coffee With Chairman (CWC), Talent Eve and Shoot the Drugs. His Vision 2030 commits Smartup to mentoring students beyond Class 12, through higher education and into careers.", "Mohamed Rayees speaking at Talent Eve", 1440),
         ("leader-dhanesh-narayanan-achari", "Co-Founder and Vice Chairman", "Dhanesh Narayanan Achari", "Dhanesh Narayanan Achari is the Co-Founder and Vice Chairman of Smartup. He holds an M.Sc. in Mathematics and a B.Ed., and is committed to advancing quality education.", "Dhanesh Narayanan Achari speaking at Talent Eve", 640),
         ("leader-mohamed-shihas", "Founder and Director", "Mohamed Shihas K. Y.", "Mohamed Shihas K. Y. is the Founder and Director of Smartup, with over a decade of experience in the education industry. He leads strategic growth, business development and digital expansion, driving Smartup's vision to become a leading K–12 education provider across India and the GCC.", "Mohamed Shihas K. Y. at Talent Eve", 1440),
         ("leader-shanu", "Co-Founder and Director", "Shanu K. Y.", "Shanu K. Y. is the Co-Founder and Director of Smartup. With a Bachelor of Commerce, he is dedicated to strategic development, operational excellence and innovative approaches to quality education.", "Shanu K. Y. speaking at Talent Eve", 1296)]
    rows = "".join(f'<article class="fdr{" fdr--rev" if i % 2 else ""}" data-r><div class="fdr__ph" data-parallax>{img(n, a, w=960, h=h)}</div><div class="fdr__copy"><p class="kicker">{r}</p><h2>{t}</h2><p>{b}</p></div></article>' for i, (n, r, t, b, a, h) in enumerate(L))
    ini = [("timeline-2026-cwc-18", "Coffee With Chairman", "Mentoring sessions where students meet the Chairman to talk about goals, discipline and confidence.", "Coffee With Chairman, 18th edition"),
           ("life-talent-eve-stage", "Talent Eve", "Our award ceremony and arts festival, recognising achievement and talent in every batch.", "Graduating students in gowns on the Talent Eve stage"),
           ("timeline-2025-shoot-the-drugs", "Shoot the Drugs", "A sports tournament that carries an anti-drug message to students and their families.", "Shoot the Drugs champions on the field")]
    return hero("Founders", '<span class="ln"><span>The people</span></span><span class="ln"><span>behind <em>Smartup.</em></span></span>', "Meet the four people who lead Smartup, from its first classroom in Kochi to the centres it runs today.", "",
                f'<div class="phero__art phero__art--quad" aria-hidden="true">{"".join(img(n, "", w=960, h=1280, eager=True) for n, *_ in L)}</div>') + f'''
<section class="sec sec--top"><div class="wrap fdrs">{rows}</div></section>
<section class="sec sec--tint"><div class="wrap">
  {head_sec("Initiatives led by our Chairman", 'Building <em>confidence, discipline and life skills.</em>', row=f'<a class="lnk" href="life.html">See Life @ Smartup {ic("arrow", 16)}</a>')}
  <div class="inis">{"".join(f'<article class="ini" data-r>{lb(n, a, "ini", img(n, a, w=960, h=640), "ini__ph")}<h3>{t}</h3><p>{d}</p></article>' for n, t, d, a in ini)}</div>
</div></section>
<section class="sec"><div class="wrap"><div class="vision" data-r><div class="vision__owl" aria-hidden="true">{OWL(150)}</div><p class="kicker kicker--light">Vision 2030</p><h2 class="split">Mentoring <em>beyond Class 12.</em></h2><p>Keep mentoring students beyond Class 12, through higher education and into careers — and bring 500+ professionals mentored by Smartup together on one stage in 2030.</p></div>
  <blockquote class="mission" data-r><p><b>Our mission.</b> Offer the best, complete and easy-access learning opportunities to students by bridging the gap between hard work and excellence, through dedicated, knowledgeable teachers and interactive classes using advanced technology.</p></blockquote></div></section>
<section class="sec sec--tint"><div class="wrap">
  {head_sec("From the Chairman", 'Talks and <em>messages.</em>')}
  <div class="yts">{"".join(yt(v) for v in C["videos"] if v["cat"] == "From the Chairman")}</div>
</div></section>
{cta_band()}'''


def p_faculty():
    groups = []
    for f in C["faculty"]:
        if f["group"] not in groups:
            groups.append(f["group"])
    chips = '<button type="button" class="chip2 on" data-g="all">Everyone <span>' + str(len(C["faculty"])) + '</span></button>' + "".join(f'<button type="button" class="chip2" data-g="{E(g)}">{E(g)} <span>{sum(1 for f in C["faculty"] if f["group"] == g)}</span></button>' for g in groups)
    cards = "".join(f'''<article class="tch" data-g="{E(f["group"])}" data-r><div class="tch__ph">{img(f["img"], "Portrait of " + f["name"], w=480, h=600)}<span class="tch__ring"></span></div><h3>{E(f["name"])}</h3><p class="tch__role">{E(f.get("role", ""))}</p>{"<p class=tch__q>" + E(f["qual"]) + "</p>" if f.get("qual") else ""}{"<p class=tch__n>" + ic("spark", 12) + E(f["note"]) + "</p>" if f.get("note") else ""}</article>''' for f in C["faculty"])
    return hero("Faculty", '<span class="ln"><span>Teachers who know</span></span><span class="ln"><span>the boards <em>by heart.</em></span></span>', "Subject specialists, mentors and an academic team — the people your child learns with every day.",
                f'<ul class="bigfacts" data-in><li><b data-count="{len(C["faculty"])}">{len(C["faculty"])}</b><span>Teachers &amp; mentors</span></li><li><b data-count="{len(groups)}">{len(groups)}</b><span>Departments</span></li><li><b data-count="9">9</b><span>Centres</span></li></ul>',
                f'<div class="phero__art phero__art--grid" aria-hidden="true">{"".join(img(f["img"], "", w=480, h=600, eager=True) for f in C["faculty"][13:22])}</div>') + f'''
<section class="sec sec--top"><div class="wrap">
  <div class="filters" data-r><div class="chips" data-filter="group">{chips}</div></div>
  <div class="tchs">{cards}</div>
</div></section>
<section class="sec sec--tint"><div class="wrap"><div class="band band--light" data-r><div class="band__copy"><h2 class="split">Want to <em>teach with us?</em></h2><p>12 openings for teachers, teaching assistants and mentors.</p></div><div class="band__btns"><a class="btn btn--primary btn--lg" href="careers.html">See openings {ic("arrow", 18)}</a></div></div></div></section>'''


def p_life():
    cats = []
    for l in C["life"]:
        if l["cat"] not in cats:
            cats.append(l["cat"])
    chips = '<button type="button" class="chip2 on" data-c="all">All</button>' + "".join(f'<button type="button" class="chip2" data-c="{E(c)}">{E(c)}</button>' for c in cats)
    arts = ""
    for i, l in enumerate(C["life"]):
        shots = "".join(lb(s["img"], s["alt"], "life" + str(i), img(s["img"], s["alt"]), "ev__ph") for s in l["shots"][:6])
        ytb = "".join(yt({"id": v, "t": l["title"]}, "ev__yt") for v in l["yt"])
        n = len(l["shots"][:6]) + len(l["yt"])
        arts += f'<article class="ev ev--n{min(n, 7)}" data-c="{E(l["cat"])}" data-r><header class="ev__h"><p class="kicker">{E(l["cat"])} · {E(l["meta"].replace(l["cat"] + " · ", ""))}</p><h2>{E(l["title"])}</h2><p>{E(l["text"])}</p></header><div class="ev__g">{shots}{ytb}</div></article>'
    return hero("Life @ Smartup", '<span class="ln"><span>Award nights, matchdays</span></span><span class="ln"><span>and <em>flower carpets.</em></span></span>', "Events and activities that build confidence, discipline and friendships — beyond the classroom.", "",
                f'<div class="phero__art phero__art--polaroids" aria-hidden="true">{img("life-talent-eve-guitar", "", w=960, h=1440, eager=True, cls="q1")}{img("timeline-2019-onam", "", w=960, h=720, eager=True, cls="q2")}{img("life-std-march", "", w=960, h=1285, eager=True, cls="q3")}<div class="phero__owl">{OWL(90)}</div></div>') + f'''
<section class="sec sec--top"><div class="wrap">
  <div class="filters" data-r><div class="chips" data-filter="cat">{chips}</div></div>
  <div class="evs">{arts}</div>
</div></section>
{cta_band()}'''


def p_videos():
    cats = []
    for v in C["videos"]:
        if v["cat"] not in cats:
            cats.append(v["cat"])
    chips = '<button type="button" class="chip2 on" data-v="all">All</button>' + "".join(f'<button type="button" class="chip2" data-v="{E(c)}">{E(c)} <span>{sum(1 for v in C["videos"] if v["cat"] == c)}</span></button>' for c in cats)
    secs = "".join(f'<section class="vgrp" data-v="{E(c)}"><h2 class="vgrp__h">{E(c)}</h2><div class="yts{" yts--short" if c == "Short lessons" else ""}">{"".join(yt(v) for v in C["videos"] if v["cat"] == c)}</div></section>' for c in cats)
    return hero("Videos", '<span class="ln"><span>Learn with Smartup</span></span><span class="ln"><span><em>on YouTube.</em></span></span>', "Live classes, question paper workouts and short lessons from our teachers — free for every student.",
                f'<div class="phero__btns" data-in><a class="btn btn--primary btn--lg" href="{SOCIAL["yt"]}" target="_blank" rel="noopener">{ic("yt", 18)} Smartup Educations</a><a class="btn btn--glass btn--lg" href="{SOCIAL["yt2"]}" target="_blank" rel="noopener">{ic("yt", 18)} Smartup CBSE</a></div>',
                f'<div class="phero__art phero__art--tv" aria-hidden="true"><div class="tv"><img src="https://i.ytimg.com/vi/{C["videos"][0]["id"]}/hqdefault.jpg" alt="" width="480" height="360"><span class="yt__play">{ic("play", 26)}</span></div><div class="phero__owl">{OWL(96)}</div></div>') + f'''
<section class="sec sec--top"><div class="wrap">
  <div class="filters" data-r><div class="chips" data-filter="vcat">{chips}</div></div>
  {secs}
</div></section>'''


def p_testimonials():
    return hero("Testimonials", '<span class="ln"><span>Hear it from students</span></span><span class="ln"><span>and <em>parents.</em></span></span>', "What changed after joining Smartup, told by the people it changed for.", "") + f'''
<section class="sec sec--top"><div class="wrap">
  {head_sec("Student stories", 'Students talk about their classes, <em>their teachers and their results.</em>')}
  <div class="vids">{vid("video-student-testimonial", "Students, in their own words")}{vid("video-student-and-parent", "A student and parent share their experience")}{vid("video-two-students", "Two students on learning at Smartup")}</div>
</div></section>
<section class="sec sec--tint"><div class="wrap">
  {head_sec("What parents say", 'Parents, <em>in their own words.</em>')}
  <div class="yts yts--mix">{"".join(yt(v) for v in C["parentVideos"])}</div>
</div></section>
{cta_band()}'''


def p_alumni():
    cards = "".join(f'<article class="alm" data-r>{lb(a["img"], a["alt"], "alumni", img(a["img"], a["alt"], w=960, h=1280), "alm__ph")}<div class="alm__c"><h3>{E(a["name"])}</h3><p>{E(a["meta"])}</p></div></article>' for a in C["alumni"])
    return hero("Alumni", '<span class="ln"><span>Where Smartup</span></span><span class="ln"><span>students <em>go.</em></span></span>', "Our students carry Smartup with them into higher education and careers.",
                f'<div class="phero__btns" data-in><a class="btn btn--primary btn--lg" href="mailto:{EMAIL}?subject=My%20Smartup%20alumni%20story">Share your alumni story {ic("arrow", 18)}</a></div>') + f'''
<section class="sec sec--top"><div class="wrap">
  {head_sec("Alumni journeys", 'Doctors, engineers, <em>lecturers.</em>')}
  <div class="alms">{cards}</div>
</div></section>
<section class="sec dark"><div class="wrap">
  {head_sec("Alumni on video", 'Former students back on <em>the Talent Eve stage.</em>', light=True)}
  <div class="vids vids--dark">{vid("video-story-7", "A Smartup journey")}{vid("video-story-mix", "Smartup stories")}{vid("video-story-mix-3", "More Smartup stories")}</div>
</div></section>
<section class="sec"><div class="wrap"><div class="vision" data-r><div class="vision__owl" aria-hidden="true">{OWL(150)}</div><p class="kicker kicker--light">Vision 2030</p><h2 class="split">500+ Smartup-mentored professionals <em>on one stage.</em></h2><p>Vision 2030: keep mentoring students beyond Class 12, through higher education and into careers — and bring 500+ professionals mentored by Smartup together on one stage in 2030.</p>
  <a class="btn btn--sun btn--lg" href="mailto:{EMAIL}?subject=My%20Smartup%20alumni%20story">Share your alumni story {ic("arrow", 18)}</a></div></div></section>'''


ROLES = [("Full time", [("Physics teacher", "")]), ("Part time", [("Chemistry teacher", "Eraveli"), ("Biology teacher", "Eraveli"), ("Hindi teacher", "Moolamkuzhi"), ("Malayalam teacher", "Moolamkuzhi"), ("Assistant Maths teacher", "Edappally and Vennala")]),
         ("Teaching assistant", [("Maths teaching assistant", ""), ("Physics teaching assistant", ""), ("Chemistry teaching assistant", "")]), ("Other", [("Academic counsellor (offline)", ""), ("Junior staff", ""), ("Mentor", "")])]


def p_careers():
    roles = "".join(f'<div class="rgrp" data-r><h3>{g} <span>{len(rs)}</span></h3><ul>' + "".join(f'<li><div><b>{r}</b>{"<small>" + ic("pin", 14) + l + "</small>" if l else ""}</div><a class="btn btn--ghost btn--sm" href="#apply" data-role="{E(r)}">Apply {ic("arrow", 14)}</a></li>' for r, l in rs) + "</ul></div>" for g, rs in ROLES)
    opts = "".join(f"<option>{r}</option>" for _, rs in ROLES for r, _ in rs) + "<option>Other</option>"
    return hero("Careers", '<span class="ln"><span>Teach with</span></span><span class="ln"><span><em>Smartup.</em></span></span>', "Join a team of teachers and mentors helping thousands of students across Kochi.",
                f'<ul class="bigfacts" data-in><li><b data-count="12">12</b><span>Open roles</span></li><li><b data-count="9">9</b><span>Centres</span></li><li><b data-count="35">35</b><span>Teachers &amp; mentors</span></li></ul>',
                f'<div class="phero__art phero__art--stack" aria-hidden="true">{img("timeline-2021-interactive-panel", "", w=960, h=1024, eager=True, cls="s1")}{img("timeline-2015-teachers-day", "", w=960, h=544, eager=True, cls="s2")}<div class="phero__owl">{OWL(100)}</div></div>') + f'''
<section class="sec sec--top"><div class="wrap two two--wide">
  <div class="roles">{roles}</div>
  <form class="form" id="apply" novalidate data-form="careers" data-r>
    <div class="form__owl" aria-hidden="true">{OWL(76)}</div>
    <div class="form__body">
      <h2 class="form__h">Apply for a role</h2>
      <div class="fld"><label for="cName">Your name</label><input id="cName" name="name" autocomplete="name" maxlength="80" required><small class="fld__e">Please enter your name.</small></div>
      <div class="row2"><div class="fld"><label for="cPhone">Mobile number</label><input id="cPhone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" required><small class="fld__e">Enter a valid mobile number.</small></div>
        <div class="fld"><label for="cEmail">Email</label><input id="cEmail" name="email" type="email" autocomplete="email" maxlength="120" required><small class="fld__e">Enter a valid email.</small></div></div>
      <div class="fld"><label for="cRole">Role</label><select id="cRole" name="role" required><option value="">Choose…</option>{opts}</select><small class="fld__e">Choose a role.</small></div>
      <div class="fld"><label for="cExp">Teaching experience <span class="muted">(optional)</span></label><input id="cExp" name="exp" maxlength="80"></div>
      <div class="fld"><label for="cCv">Link to your CV <span class="muted">(optional)</span></label><input id="cCv" name="cv" type="url" maxlength="300" placeholder="https://"><small class="fld__h">Share a Google Drive or LinkedIn link. We can't accept file uploads.</small></div>
      <div class="fld"><label for="cMsg">Message <span class="muted">(optional)</span></label><textarea id="cMsg" name="msg" rows="3" maxlength="800"></textarea></div>
      <div class="hp" aria-hidden="true"><label for="cHp">Leave this empty</label><input id="cHp" name="website" tabindex="-1" autocomplete="off"></div>
      <p class="form__fine">We use these details only to reply to you. <a href="privacy.html">How we handle your data</a>.</p>
      <p class="form__err" role="alert" hidden></p>
      <button class="btn btn--primary btn--lg btn--block" type="submit" data-magnetic>Send my application {ic("arrow", 18)}</button>
    </div>
    <div class="form__done" aria-live="polite"><div class="done__mark"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg></div>
      <h3>Thank you!</h3><p class="done__t">Our team will review your application and contact you if there is a match.</p><a class="btn btn--glass" href="{PHONE_T}">{ic("phone", 16)} Call {PHONE}</a>
      <p class="form__fine">Applications reach the Smart Up admins in the portal (the AI keeps job applications out of the admissions queue).</p><button type="button" class="btn btn--ghost btn--sm" data-again>Send another</button></div>
  </form>
</div></section>
<section class="sec sec--tint"><div class="wrap"><div class="band band--light" data-r><div class="band__copy"><h2>Prefer <em>email?</em></h2><p>Email your CV to <a href="mailto:{EMAIL}">{EMAIL}</a> with the role in the subject line, or call {PHONE}.</p></div><div class="band__btns"><a class="btn btn--primary btn--lg" href="mailto:{EMAIL}?subject=Application%3A%20">{ic("mail", 18)} Email your CV</a></div></div></div></section>'''


FAQ = [("Admissions", [("Which classes and boards do you teach?", "Smartup teaches classes 8 to 12 (Plus One and Plus Two) for CBSE and Kerala State Board students, at 9 centres in Kochi and online."),
                       ("How do I book a free demo class?", f'Call <a href="{PHONE_T}">{PHONE}</a> or visit your nearest centre between 5 and 9 pm. Our team will arrange a free demo class for your child — or <a href="demo.html">send the form</a>.'),
                       ("How can I find out about fees and admissions?", f'Call <a href="{PHONE_T}">{PHONE}</a> or contact your nearest centre. The team will explain the relevant programme, fees, payment options and current batch availability.')]),
       ("Programmes", [("What is the difference between Smartup Pro, Trio and Power?", "Smartup Pro is one-to-one, with a student diagnosis, a personalised learning plan, mentorship and monthly parent meetings. Smartup Trio teaches three students together, with mentorship, regular evaluations and parent meetings every two months. Smartup Power is a micro batch with competency-based learning, daily, weekly and monthly evaluations, and quarterly parent meetings."),
                       ("How long is each class?", "In our CBSE programmes, Class 8 sessions run 1 hour 30 minutes, Classes 9 and 10 run 1 hour 45 minutes, and Plus One and Plus Two run 2 hours. State Board sessions run about 2 hours. Each session includes teaching, a short daily quiz, corrections and time for doubts."),
                       ("Do you follow my school's syllabus?", "Yes. Our CBSE programmes strictly follow each student's school syllabus, and State Board classes are built around SCERT texts and board-style questions."),
                       ("Can I join a State Board batch?", "Yes. Contact your nearest centre for the subjects, timings and formats available for your class.")]),
       ("Parents", [("How will I know how my child is doing?", "Parents in Smartup Pro and Trio receive a weekly update on attendance, topics completed, homework and test performance. Every programme sends a monthly report with marks, improvement, strengths, weak areas, teacher remarks and next month's target."),
                    ("Will my child have a mentor?", "Yes. Mentors follow up on attendance, homework and motivation, and keep parents informed. In Smartup Pro each mentor looks after up to 10 students; in Smartup Trio, up to 20.")]),
       ("Centres and online", [("Where are your centres and when are they open?", 'Chullickal, Kadavanthra, Eraveli, Thoppumpady, Palluruthy, Moolamkuzhi, Fort Kochi, Vennala and Edappally. All centres are open from 5 to 9 pm. <a href="contact.html">Directions to every centre</a>.'),
                               ("Can my child study online?", "Yes. Our CBSE and State Board programmes run online, with an AI-integrated learning app and LMS, WhatsApp learning groups and live exam-preparation sessions on YouTube."),
                               ("Is there a Smartup app?", 'Yes. The <a href="app.html">Smartup Learning app</a> is on the App Store and Google Play. Students use it for class notes, recorded classes and revision sessions.')]),
       ("Student life", [("What are Coffee With Chairman, Talent Eve and Shoot the Drugs?", 'Coffee With Chairman (CWC) is a mentoring programme led by our Chairman, Mohamed Rayees. Talent Eve is our award ceremony and arts festival. Shoot the Drugs is a sports tournament that spreads awareness against drug abuse. <a href="life.html">See Life @ Smartup</a>.')])]


def p_ask():
    chips = '<button type="button" class="chip2 on" data-t="all">All topics</button>' + "".join(f'<button type="button" class="chip2" data-t="{E(g)}">{E(g)}</button>' for g, _ in FAQ)
    qa = "".join(f'<div class="qgrp" data-t="{E(g)}"><h3>{E(g)}</h3>' + "".join(f'<details class="q" data-r><summary>{E(q)}<i>{ic("plus", 18)}</i></summary><div class="q__a"><p>{a}</p></div></details>' for q, a in qs) + "</div>" for g, qs in FAQ)
    return hero("Ask Smartup", '<span class="ln"><span>Questions,</span></span><span class="ln"><span><em>answered.</em></span></span>', "Search the questions parents and students ask most. Can't find yours? Ask us directly.",
                f'<label class="search" data-in>{ic("search", 20)}<span class="sr">Search questions</span><input id="qSearch" type="search" placeholder="Search questions — fees, centres, class length…" autocomplete="off"></label>') + f'''
<section class="sec sec--top"><div class="wrap faq2">
  <div><div class="filters" data-r><div class="chips" data-filter="topic">{chips}</div></div><div class="qa2">{qa}</div><p class="noq" hidden>No questions match. Ask us below.</p></div>
  <aside class="side">
    <form class="form" id="askForm" novalidate data-form="ask" data-r>
      <div class="form__owl" aria-hidden="true">{OWL(72)}</div>
      <div class="form__body"><h2 class="form__h">Ask your question</h2><p class="muted">Our team replies by phone or email, usually within a day.</p>
        <div class="fld"><label for="aName">Your name</label><input id="aName" name="name" autocomplete="name" maxlength="80" required><small class="fld__e">Please enter your name.</small></div>
        <div class="fld"><label for="aPhone">Mobile number</label><input id="aPhone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" required><small class="fld__e">Enter a valid mobile number.</small></div>
        <div class="fld"><label for="aEmail">Email <span class="muted">(optional)</span></label><input id="aEmail" name="email" type="email" autocomplete="email" maxlength="120"><small class="fld__e">Enter a valid email or leave it empty.</small></div>
        <div class="fld"><label for="aQ">Your question</label><textarea id="aQ" name="q" rows="4" maxlength="800" required></textarea><small class="fld__e">Please type your question.</small></div>
        <div class="hp" aria-hidden="true"><label for="aHp">Leave this empty</label><input id="aHp" name="website" tabindex="-1" autocomplete="off"></div>
        <p class="form__fine">We use these details only to reply to you. <a href="privacy.html">How we handle your data</a>.</p>
        <p class="form__err" role="alert" hidden></p>
        <button class="btn btn--primary btn--lg btn--block" type="submit" data-magnetic>Send my question {ic("arrow", 18)}</button></div>
      <div class="form__done" aria-live="polite"><div class="done__mark"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg></div><h3>Thank you!</h3><p class="done__t">Our team will reply by phone or email, usually within a day.</p><a class="btn btn--glass" href="{PHONE_T}">{ic("phone", 16)} Call {PHONE}</a><p class="form__fine">Sent to the Smart Up marketing team’s portal.</p><button type="button" class="btn btn--ghost btn--sm" data-again>Ask another</button></div>
    </form>
    <div class="next" data-r><h3>What happens next</h3><ul class="ticks ticks--d">{"".join(f"<li>{ic('check', 18)}{x}</li>" for x in ["We read every question. A counsellor, not a bot.", "We reply within a day by phone, or by email if you prefer.", "Good questions help others. We may add common questions and our answers to this page, never with your name."])}</ul>
      <p><b>Prefer to talk?</b> Our team answers every day, 5–9 pm.</p><div class="done__btns"><a class="btn btn--primary btn--sm" href="{PHONE_T}">{ic("phone", 16)} Call {PHONE}</a><a class="btn btn--ghost btn--sm" href="mailto:{EMAIL}">{ic("mail", 16)} Email your question</a></div></div>
  </aside>
</div></section>'''


def p_blog():
    def body(a):
        out, ul = "", []
        for b in a["blocks"]:
            if b[0] == "li":
                ul.append(f"<li>{E(b[1])}</li>")
                continue
            if ul:
                out += "<ul>" + "".join(ul) + "</ul>"; ul = []
            out += {"h2": lambda: f"<h3>{E(b[1])}</h3>", "h3": lambda: f"<h4>{E(b[1])}</h4>", "p": lambda: f"<p>{E(b[1])}</p>", "dt": lambda: f"<p><b>{E(b[1])}:</b> {E(b[2])}</p>"}[b[0]]()
        return out + ("<ul>" + "".join(ul) + "</ul>" if ul else "")
    covers = {"home-tuition-or-online-tuition": "timeline-2021-interactive-panel", "board-exam-90-day-plan": "timeline-2019-results", "how-parents-can-help-in-exam-season": "life-talent-eve-award", "daily-practice-beats-cramming": "timeline-2015-teachers-day"}
    first = BLOG[0]
    feat = f'''<article class="post post--feat" data-r><a class="post__ph" href="#{first["slug"]}" data-post="{first["slug"]}">{img(covers[first["slug"]], "", w=960, h=1024)}</a><div class="post__c"><p class="kicker">{E(first["cat"])}</p><h2><a href="#{first["slug"]}" data-post="{first["slug"]}">{E(first["title"])}</a></h2><p>{E(first["blocks"][1][1])}</p><p class="post__m">{E(first["date"])} · Smartup Academic Team · {E(first["read"])}</p><button type="button" class="btn btn--primary" data-post="{first["slug"]}">Read article {ic("arrow", 16)}</button></div></article>'''
    rest = "".join(f'''<article class="post" data-r><a class="post__ph" href="#{a["slug"]}" data-post="{a["slug"]}">{img(covers[a["slug"]], "", w=960, h=640)}</a><div class="post__c"><p class="kicker">{E(a["cat"])}{' <span class="tag">Sample — to be replaced</span>' if a["sample"] else ""}</p><h3><a href="#{a["slug"]}" data-post="{a["slug"]}">{E(a["title"])}</a></h3><p class="post__m">{E(a["date"])} · {E(a["read"])}</p></div></article>''' for a in BLOG[1:])
    arts = "".join(f'<template id="post-{a["slug"]}"><article class="reader"><p class="kicker">{E(a["cat"])}</p><h2>{E(a["title"])}</h2><p class="post__m">{E(a["date"])} · Smartup Academic Team · {E(a["read"])}</p>{"<p class=tag>Sample — to be replaced</p>" if a["sample"] else ""}{body(a)}<p class="reader__cta">Want a plan for your child? Our teachers can help. <a class="btn btn--primary btn--sm" href="demo.html">Find your program</a></p></article></template>' for a in BLOG)
    return hero("Blog", '<span class="ln"><span>Ideas for better</span></span><span class="ln"><span><em>exam days.</em></span></span>', "Exam preparation, study tips and guidance for parents from the Smartup academic team.", "") + f'''
<section class="sec sec--top"><div class="wrap">{feat}<div class="posts">{rest}</div></div>{arts}</section>
{cta_band()}'''


def p_quest():
    return hero("Smartup Quest · Free", '<span class="ln"><span>A little challenge.</span></span><span class="ln"><span><em>A big discovery.</em></span></span>', "Discover your strengths, one question at a time. Classes 5–10 · Four subjects · No timer.",
                f'<div class="phero__btns" data-in><a class="btn btn--primary btn--lg" href="https://www.smartuplearning.in/assessment/" target="_blank" rel="noopener" data-magnetic>Let’s play {ic("arrow", 18)}</a><a class="btn btn--glass btn--lg" href="#how">How it works</a></div>',
                f'<div class="phero__art phero__art--quest" aria-hidden="true"><div class="qcard"><span class="hearts">{ic("heart", 20) * 5}</span><p class="qcard__q">Choose one answer</p><span class="qopt">A</span><span class="qopt on">B</span><span class="qopt">C</span><span class="qopt">D</span><span class="dots5"><i></i><i></i><i></i><i></i><i></i></span></div><div class="phero__owl">{OWL(110)}</div></div>') + f'''
<section class="sec sec--top" id="how"><div class="wrap">
  {head_sec("Your quest, in three steps", 'Start with Foundation. <em>See how far you can go.</em>')}
  <div class="cards">
    <article class="card" data-r><span class="card__i card__i--hearts">{ic("heart", 22)}</span><h3>Five hearts, one journey</h3><p>A wrong answer uses one life. Hearts carry over when you level up.</p></article>
    <article class="card" data-r><span class="card__i">{ic("check", 26)}</span><h3>Five right to level up</h3><p>Collect five correct answers in each level. They don’t have to be in a row.</p></article>
    <article class="card" data-r><span class="card__i">{ic("up", 24)}</span><h3>Start small, climb higher</h3><p>Begin at Foundation and play up to your class. No timer — take your time.</p></article>
  </div>
</div></section>
<section class="sec sec--tint"><div class="wrap">
  {head_sec("Choose your challenge", 'Four subjects to <em>explore.</em>')}
  <div class="subs">{"".join(f'<div class="sub" data-r><span>{ic(i, 30)}</span><b>{t}</b></div>' for i, t in [("chart", "Mathematics"), ("spark", "Physics"), ("layers", "Chemistry"), ("heart", "Biology")])}</div>
  <p class="center muted" data-r>One attempt per subject, saved against your number. Results are indicative and do not replace a teacher's assessment. The live challenge runs on smartuplearning.in.</p>
  <p class="center" data-r><a class="btn btn--primary btn--lg" href="https://www.smartuplearning.in/assessment/" target="_blank" rel="noopener">Start with Foundation {ic("arrow", 18)}</a></p>
</div></section>'''


def p_community():
    ch = [("Smartup Educations", "Results, events, student life and free State Board classes.", [("fb", "Facebook", SOCIAL["fb"]), ("ig", "Instagram", SOCIAL["ig"]), ("yt", "YouTube", SOCIAL["yt"])]),
          ("Smartup CBSE", "Classes, tips and updates for CBSE students.", [("fb", "Facebook", SOCIAL["fb2"]), ("ig", "Instagram", SOCIAL["ig2"]), ("yt", "YouTube", SOCIAL["yt2"])]),
          ("Smartup", "Company news and teaching careers.", [("li", "LinkedIn", SOCIAL["li"])])]
    cards = "".join(f'<article class="chn" data-r><h3>{t}</h3><p>{d}</p><div class="chn__l">' + "".join(f'<a href="{u}" target="_blank" rel="noopener" class="soc soc--{i}">{ic(i, 18)}{n}</a>' for i, n, u in ls) + "</div></article>" for t, d, ls in ch)
    return hero("Community", '<span class="ln"><span>Join the Smartup</span></span><span class="ln"><span><em>community.</em></span></span>', "Follow us for free classes, study tips, results and student life. Enrolled students also get WhatsApp learning groups with notes, MCQs and exam tips.", "") + f'''
<section class="sec sec--top"><div class="wrap">
  {head_sec("Our channels", 'Wherever you <em>scroll.</em>')}
  <div class="chns">{cards}<article class="chn chn--wa" data-r><h3>WhatsApp learning groups</h3><p>Enrolled students get notes, MCQs and exam tips in their batch's group. Ask your centre or mentor for the link.</p><div class="chn__l"><a class="soc" href="contact.html">{ic("pin", 18)}Find your centre</a></div></article></div>
</div></section>
{cta_band()}'''


def p_privacy():
    secs = [("Who we are", f'This website is run by Smartup Eduventures Private Limited, registered office: Thomson Building, Cheruparambath Road, Kadavanthra, Ernakulam 682020, Kerala. For any question or complaint about how we handle your details, write to <a href="mailto:{EMAIL}">{EMAIL}</a> or call <a href="{PHONE_T}">{PHONE}</a>, and we will reply.'),
            ("What this website does", "This website tells you about Smartup programs, results and centres. It does not create student accounts or take payments."),
            ("When you fill in a form", "The forms on this website save what you type so our team can reply:<ul><li><b>Free demo class:</b> the student's name, a mobile number, class, board, the program if you choose one, online or centre, preferred centre and preferred time.</li><li><b>Job application:</b> your name, mobile number, email, the role, your experience, your message and any CV link you share.</li><li><b>Ask Smartup:</b> your name, mobile number, email (if you give one) and your question.</li></ul>Only the Smartup team can see these details, through the password-protected Smart Up portal. We use them only to reply to you and arrange what you asked for. We do not sell them or use them for advertising. We keep them while we need them for your enquiry, and delete them when you ask.<br><br>A student under 18 should ask a parent or guardian before sending a form. After you send a form you can choose <b>Continue on WhatsApp</b>; this opens WhatsApp with a message you can edit before sending, and WhatsApp's own privacy policy then applies. If our answer to your question could help others, we may add the question and answer to our public FAQ, without your name or contact details."),
            ("Smartup Quest", "When a student begins a Smartup Quest challenge, we save the student's name, phone number, class, chosen subject, answers, progress and result. The team can use these records to discuss learning support. Students should involve a parent or guardian before sharing details. Challenge results are indicative and do not replace a teacher's assessment."),
            ("Cookies and storage", "This website does not use advertising or analytics cookies. In this redesign concept, a form you send is held in your browser's storage until the Smart Up portal collects it."),
            ("Videos and other services", "When a page shows a YouTube video, its preview picture loads from YouTube's image server (i.ytimg.com). The YouTube player itself loads from youtube-nocookie.com only when you tap play, and Google's privacy policy then applies. Map, social media and app store links open those services, which have their own privacy policies. Photos and videos are hosted with this website."),
            ("Your choices", f'To see, correct or delete the details you have shared with us, contact Smartup at <a href="mailto:{EMAIL}">{EMAIL}</a> or <a href="{PHONE_T}">{PHONE}</a>.')]
    toc = "".join(f'<a href="#p{i}">{t}</a>' for i, (t, _) in enumerate(secs))
    body = "".join(f'<section id="p{i}" data-r><h2>{t}</h2><p>{b}</p></section>' for i, (t, b) in enumerate(secs))
    return hero("Privacy", "<span class=ln><span>Privacy</span></span>", "Last updated 14 October 2026.", "") + f'<section class="sec sec--top"><div class="wrap legal"><nav class="legal__toc" aria-label="On this page"><b>On this page</b>{toc}</nav><div class="legal__body">{body}</div></div></section>'


PAGES = [
    ("index.html", "Smartup — Tuitions in Kochi for CBSE & State Board", "Make parents proud. Tuitions in Kochi and online for CBSE and Kerala State Board, classes 8 to +2. 9 centres, 107 Full A+ in SSLC 2026.", p_home, True),
    ("story.html", "Our Story · Smartup", "From 63 students in 2014 to 30,000+ students and 9 centres across Kochi — the Smartup story, year by year.", p_story, False),
    ("results.html", "Results · Smartup", "107 Full A+ in SSLC 2026, 175 distinctions, and toppers in CBSE Class 10, Plus One and Plus Two.", p_results, False),
    ("courses.html", "Courses · Smartup", "Smartup Pro 1:1, Trio 1:3 and Power for CBSE, plus the State Board programme — classes 8 to +2, online or at 9 centres in Kochi.", p_courses, False),
    ("app.html", "Smartup App · Smartup", "Smartup Learning — the AI-integrated learning app and LMS: notes, recorded classes, Late Night Express and analysis.", p_app, False),
    ("contact.html", "Centres & contact · Smartup", "9 Smartup centres across Kochi, all open 5–9 pm. Phone numbers, directions and our registered office.", p_contact, False),
    ("demo.html", "Find your program · Smartup", "Tell us about the student. We will call you back within a day and set up a free demo class.", p_demo, False),
    ("founders.html", "Founders · Smartup", "Mohamed Rayees, Dhanesh Narayanan Achari, Mohamed Shihas K. Y. and Shanu K. Y. — the people behind Smartup.", p_founders, False),
    ("faculty.html", "Faculty · Smartup", "Meet the 35 teachers, mentors and academic team members at Smartup.", p_faculty, False),
    ("life.html", "Life @ Smartup", "Talent Eve, Shoot the Drugs, Coffee With Chairman, celebrations, study tours and camps.", p_life, False),
    ("videos.html", "YouTube classes · Smartup", "Free live classes, question paper workouts, short lessons and Toppers Talk from Smartup teachers.", p_videos, False),
    ("testimonials.html", "Testimonials · Smartup", "Students and parents on what changed after joining Smartup.", p_testimonials, False),
    ("alumni.html", "Alumni · Smartup", "Where Smartup students go — doctors, engineers, lecturers and more.", p_alumni, False),
    ("careers.html", "Teach with Smartup · Careers", "12 openings for teachers, teaching assistants and mentors across Kochi.", p_careers, False),
    ("ask.html", "Ask Smartup · Questions, answered", "Answers to the questions parents and students ask most — and a form to ask your own.", p_ask, False),
    ("blog.html", "Blog · Smartup", "Exam preparation, study tips and guidance for parents from the Smartup academic team.", p_blog, False),
    ("quest.html", "Smartup Quest · Free challenge", "A free learning challenge for Classes 5 to 10 that shows where your child stands in each subject.", p_quest, False),
    ("community.html", "Community · Smartup", "Follow Smartup for free classes, study tips, results and student life.", p_community, False),
    ("privacy.html", "Privacy · Smartup", "How Smartup handles the details you share through this website.", p_privacy, False),
]

if __name__ == "__main__":
    for slug, title, desc, fn, boot in PAGES:
        with open(os.path.join(ROOT, slug), "w", encoding="utf-8") as f:
            f.write(page(slug, title, desc, fn(), boot=boot))
        print("wrote", slug)
