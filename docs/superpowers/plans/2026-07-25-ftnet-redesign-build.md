# FTNET.RU Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete set of static HTML/CSS prototype pages for the redesigned FTNET site, implementing the concept, architecture, and copy from the design doc, styled with the `style.md` design system, ready to port into Tilda.

**Architecture:** Static HTML pages sharing one hand-written stylesheet (`assets/site.css`) that ports the `style.md` landing layer verbatim (tokens, atmosphere, components). Two visual "tracks" (`/partners/*`, `/fleet/*`) share the shell but use different accent components. Each page is self-contained HTML with real Russian copy inline — the prototype doubles as the copy deck and as the source for Tilda Zero Blocks / HTML blocks.

**Tech Stack:** Plain HTML5 + CSS (no build step, no framework), Google Fonts (Oswald, Golos Text, JetBrains Mono), vanilla JS for reveal-on-scroll + bar fills (IntersectionObserver). Target platform for final delivery: Tilda.

## Global Constraints

- **Palette (exact):** `--paper:#F0F0F0`, `--silver:#C1C1C1`, `--graphite:#605E5A`, `--red:#D21616`, `--red-deep:#B61616`. No other chromatic colors in the landing layer.
- **Fonts:** Oswald (display, uppercase, 600-700), Golos Text (body), JetBrains Mono (labels/eyebrows/numbers, tracking .12–.28em, uppercase).
- **Red is accent only** — CTA, numbers, active/important states. Never a background fill except the deliberate final-CTA / stamp / logo-mark cases in `style.md`.
- **Atmosphere required on every page:** fixed grid (`body::before`, 64px, radial mask) + film grain (`body::after`, SVG fractalNoise, opacity .045).
- **Content column:** `--maxw:1240px`, side padding 32px (20px mobile). Section vertical rhythm 120px desktop / 80px ≤560px.
- **Motion:** reveal via IntersectionObserver adding `.in`; curve `cubic-bezier(.2,.7,.2,1)`; must respect `prefers-reduced-motion`.
- **Brand:** single FTNET, no sub-brands. Global header carries the audience switcher «Партнёрам» / «Транспортным компаниям».
- **Language:** all user-facing copy in Russian.
- **Real numbers are unknown** — every metric (years, partners, cities, vehicles, investment, payback) is a visually-marked placeholder (`data-placeholder` + `«_»` style token in copy) to be replaced after fact-gathering. Do NOT invent factual claims presented as real.
- **Files live under** `prototype/` in the project root; shared assets under `prototype/assets/`.

---

## File Structure

```
prototype/
├── assets/
│   ├── site.css          # full design system ported from style.md
│   └── site.js           # reveal observer + bar-fill + mobile nav
├── index.html            # Главная (holding landing, the fork)
├── partners/
│   ├── index.html        # /partners/ fork (Франшиза vs Дистрибуция)
│   ├── franchise/
│   │   ├── index.html    # franchise landing (3 portraits entry)
│   │   ├── business.html # portrait 1
│   │   ├── expert.html   # portrait 2
│   │   ├── investor.html # portrait 3
│   │   ├── economics.html
│   │   ├── map.html
│   │   └── apply.html
│   ├── distribution/index.html
│   └── apply.html        # общая заявка на партнёрство
├── fleet/
│   ├── index.html        # platform overview (3 modules)
│   ├── monitoring.html
│   ├── digital-fleet.html
│   ├── eco-driving.html
│   ├── pricing.html
│   ├── cases.html
│   └── demo.html
├── about.html
├── projects.html
├── career.html
├── contacts.html
└── _preview.html         # index of all prototype pages for review
```

Header and footer markup is duplicated per page (static site, no server includes) but generated from one canonical block kept identical across pages — a single source snippet in Task 2 that every later task copies verbatim, adjusting only the active-nav marker and relative asset paths.

Relative paths: pages one level deep (`partners/index.html`) reference `../assets/site.css`; two levels deep (`partners/franchise/business.html`) reference `../../assets/site.css`. Every task states the correct depth.

---

## Task 1: Design-system stylesheet + JS

**Files:**
- Create: `prototype/assets/site.css`
- Create: `prototype/assets/site.js`

**Interfaces:**
- Produces: CSS classes consumed by every later task — `.wrap`, `.sec`, `.sec-head`, `.tag` (+ `.num`), `.btn` (+ `.ghost`,`.big`,`.invert`,`.arrow`), `.logo`(+`.mark`), `nav`/`.nav-in`/`.nav-links`, `.grid-lines`/`.job`, `.doubt`, `.val`, `.panel`(+`.panel-bar`,`.dots`), `.ghost-num`, `.stamp`, `table.rate`(+`.score`,`.pill`,`.pill.warn`,`.row`,`.alert`), `.blk`/`.bar`, `.reveal`, `.invert-sec` (dark section), `.fork`/`.fork-card` (homepage/route fork), `.final-cta`, `.footer`. JS auto-inits reveal + bars on `DOMContentLoaded`.

- [ ] **Step 1: Write `site.css` — tokens + base + atmosphere**

Port verbatim from `style.md` §9.1 (`:root` tokens), §5 (both `body::before` grid and `body::after` grain), base resets, heading/`.mono`/`.red`/`::selection` rules. Add `--maxw:1240px`, `.wrap`, `.sec`, `.sec-head`.

- [ ] **Step 2: Write `site.css` — components**

Port from `style.md` §6: `.logo`+`.mark`, `nav`, `.nav-links a`, `.btn` family, `.tag`, `.ghost-num`, cards (`.doubt`,`.val`), grid-lines pattern (`.grid-lines`/`.job`), `.panel`+`.panel-bar`+`.dots`, `table.rate`+`.pill`, `.blk`+`.bar`, `.stamp`, final CTA + footer. Add two composed helpers not in style.md but built from its primitives:
  - `.invert-sec` — section wrapper applying the inversion rule (`background:var(--graphite); color:var(--paper)`; dividers `rgba(240,240,240,.16)`; red stays).
  - `.fork` / `.fork-card` — two-up large route cards (built on the `.job`/grid-lines look) used on Главная and `/partners/`.

- [ ] **Step 3: Write `site.css` — motion + responsive**

Port `.reveal`/`.reveal.in`, `prefers-reduced-motion` block, and the responsive breakpoints (§8): multi-column grids → 1 col ≤980px, hide `.nav-links` ≤980px (show `.nav-toggle`), reduce rhythm ≤560px.

- [ ] **Step 4: Write `site.js`**

IntersectionObserver (threshold .14, rootMargin `0px 0px -8% 0px`) adds `.in` to `.reveal, .blk`; hero stagger on load (delay `120 + i*130`ms for `[data-stagger] > *`); `.bar i` width from `--w` when `.blk` enters; mobile `.nav-toggle` toggles `.nav-links.open`. Guard all behavior behind `matchMedia('(prefers-reduced-motion: reduce)')`.

- [ ] **Step 5: Verify**

Open `prototype/assets/site.css` in editor; confirm all class names in the Interfaces block exist. No build to run. Checklist: every palette token present; both atmosphere pseudo-layers present; `prefers-reduced-motion` present.

- [ ] **Step 6: Commit** (if git initialized)

```bash
git add prototype/assets/
git commit -m "feat(proto): design-system stylesheet + JS from style.md"
```

---

## Task 2: Global shell (canonical header + footer)

**Files:**
- Create: `prototype/index.html` (homepage — hosts the canonical shell; body filled in Task 3)

**Interfaces:**
- Consumes: `assets/site.css`, `assets/site.js` (Task 1).
- Produces: the canonical `<head>` (fonts + stylesheet link + meta viewport), canonical `<nav>` (logo, audience switcher «Партнёрам»/«Транспортным компаниям», common links «О компании»/«Контакты», phone CTA), and canonical `.footer` (graphite bg, mono meta, columns). Every later task copies these three blocks verbatim, changing only: active-nav class, `<title>`/meta, and `../` depth on asset + link hrefs.

- [ ] **Step 1: Write canonical `<head>`**

Include Google Fonts link from `style.md` §3, `<link rel="stylesheet" href="assets/site.css">`, `<meta name="viewport">`, `<title>FTNET — транспортные технологии</title>`, meta description.

- [ ] **Step 2: Write canonical `<nav>`**

Logo (`.logo` + `.mark` "FT"). Primary switcher: two mono links «Партнёрам» → `/partners/`, «Транспортным компаниям» → `/fleet/`. Secondary: «О компании» → `/about`, «Контакты» → `/contacts`. Phone CTA `.btn` (placeholder number, `data-placeholder`). `.nav-toggle` burger for mobile.

- [ ] **Step 3: Write canonical `.footer`**

Graphite background, columns: FTNET / Партнёрам / Транспортным компаниям / Контакты. Mono meta line right-aligned. Reuse everywhere.

- [ ] **Step 4: Add `<script src="assets/site.js" defer>` before `</body>`**

- [ ] **Step 5: Verify** — page opens in browser, header/footer render, fonts load, atmosphere visible.

- [ ] **Step 6: Commit**

---

## Task 3: Главная (`/`)

**Files:**
- Modify: `prototype/index.html` (fill `<main>` between the Task 2 shell)

**Interfaces:**
- Consumes: shell (Task 2), `.fork`/`.fork-card`, `.ghost-num`, `.invert-sec`, `.tag`, `.reveal`.

- [ ] **Step 1: Hero** — eyebrow `.tag` «01 / FTNET», display headline about one engineering expertise in transport tech, subhead, then the **fork**: two `.fork-card`s — «Хочу построить бизнес» → `/partners/`, «Хочу управлять автопарком» → `/fleet/`. `data-stagger` on hero.
- [ ] **Step 2: Trust band** — row of `.ghost-num` metrics (years, cities, partners, vehicles) — all `data-placeholder`.
- [ ] **Step 3: «Как мы устроены»** — `.invert-sec` explaining franchise + telematics grow from one engineering base (positioning fix).
- [ ] **Step 4: География** — placeholder map block + city count.
- [ ] **Step 5: Final CTA** — red section, the same fork as two CTAs side by side.
- [ ] **Step 6: Verify** (content checklist below) **+ Commit.**

Verify checklist: fork present in both hero and final CTA; positioning section is inverted; every number is a marked placeholder; no orphaned `1С/ELMA` or standalone «видеонаблюдение» service.

---

## Task 4: `/partners/` index + `/partners/franchise/` landing

**Files:**
- Create: `prototype/partners/index.html` (depth 1 → `../assets/`)
- Create: `prototype/partners/franchise/index.html` (depth 2 → `../../assets/`)

**Interfaces:** Consumes shell, `.fork`, `.ghost-num`, `.doubt`, `.stamp`, `.tag`, `table.rate` (economics teaser).

- [ ] **Step 1: `/partners/` index** — hero «Растущий рынок транспортных технологий»; `.fork` → Франшиза / Дистрибуция; partner-network numbers (placeholders).
- [ ] **Step 2: `/partners/franchise/` hero** — economics in headline (`инвестиции от «_» ₽`, `окупаемость «_» мес` as `.ghost-num`), `.stamp` «территория свободна».
- [ ] **Step 3:** market/problem section (tachography legally required, demand grows).
- [ ] **Step 4: «Кто вы?»** — 3 portrait cards linking to `business.html` / `expert.html` / `investor.html`.
- [ ] **Step 5:** economics-of-package block + link to `economics.html`; free-territory teaser + link to `map.html`; partner cases (placeholder); FAQ; final CTA → `apply.html`.
- [ ] **Step 6: Verify + Commit.** Checklist: exactly 3 portrait links with correct hrefs; economics numbers are placeholders.

---

## Task 5: Franchise portrait pages

**Files:**
- Create: `prototype/partners/franchise/business.html`
- Create: `prototype/partners/franchise/expert.html`
- Create: `prototype/partners/franchise/investor.html`

**Interfaces:** Consumes shell, `.doubt` (objection cards), `.stamp`, CTA → `apply.html`.

- [ ] **Step 1: `business.html`** — audience: owner of adjacent heavy-truck business (СТО, roadside services). Angle: «добавьте прибыльную нишу к вашей аудитории, не начиная с нуля». `.doubt` cards = their specific objections; what FTNET gives them; relevant case (placeholder); CTA.
- [ ] **Step 2: `expert.html`** — audience: ex-employee of a tachograph workshop. Angle: «бренд, системы и стартовый капитал вместо найма». Same structure, their objections.
- [ ] **Step 3: `investor.html`** — audience: capital, no tachography experience. Angle: «готовая ниша под управление». Same structure.
- [ ] **Step 4: Verify + Commit.** Checklist: each page's copy addresses only its portrait; all three CTA → `apply.html`; each is reachable from franchise landing Step 4.

---

## Task 6: `/partners/distribution/` + franchise economics / map / apply + partners apply

**Files:**
- Create: `prototype/partners/distribution/index.html` (depth 2)
- Create: `prototype/partners/franchise/economics.html`
- Create: `prototype/partners/franchise/map.html`
- Create: `prototype/partners/franchise/apply.html`
- Create: `prototype/partners/apply.html` (depth 1)

**Interfaces:** Consumes shell, `table.rate` (equipment/packages), `.job` grid (equipment categories), form pattern (`style.md` app-layer inputs adapted to landing look), `.stamp`.

- [ ] **Step 1: `distribution/index.html`** — hero two purchase scenarios → 2 cards: **Мастерские** (opt volume they lack for factory prices) vs **Телематические интеграторы** (exclusive positions e.g. AI fuel-level sensor). Equipment category preview grid; terms; CTA → request price.
- [ ] **Step 2: `economics.html`** — investment/packages table (`table.rate`), what's included, timelines — all figures placeholders.
- [ ] **Step 3: `map.html`** — free-territory map placeholder + region list.
- [ ] **Step 4: `apply.html` (franchise) + `partners/apply.html`** — lead form: name, phone, city, portrait/interest select, message; submit is a non-wired placeholder (`<form onsubmit="return false">` note). Franchise apply pre-selects franchise; partners apply is generic.
- [ ] **Step 5: Verify + Commit.** Checklist: distribution shows exactly the 2 scenarios; forms are clearly non-wired placeholders.

---

## Task 7: `/fleet/` index + 3 module pages

**Files:**
- Create: `prototype/fleet/index.html` (depth 1)
- Create: `prototype/fleet/monitoring.html`
- Create: `prototype/fleet/digital-fleet.html`
- Create: `prototype/fleet/eco-driving.html`

**Interfaces:** Consumes shell, `.panel`+`.panel-bar` (dashboard mockups), `.job`/`.val` grids (module features), `.blk`+`.bar` (metrics in a dark section), CTA → `demo.html`.

- [ ] **Step 1: `fleet/index.html`** — hero «Полный контроль над автопарком» + `.panel` dashboard mockup; 3 module cards → the three pages; cases/numbers (vehicles under control, economy as one of several results); pricing teaser → `pricing.html`; CTA → `demo.html`.
- [ ] **Step 2: `monitoring.html`** — pain → feature grid (`.job`); dashboard mockup; integrations incl. **видео** and sensors as modules here; case; CTA.
- [ ] **Step 3: `digital-fleet.html`** — digitalization of fleet management: pain → features → mockup → case → CTA.
- [ ] **Step 4: `eco-driving.html`** — control of economical driving; framed as broader control, NOT reduced to fuel saving; `.blk`/`.bar` metrics; CTA.
- [ ] **Step 5: Verify + Commit.** Checklist: index frames 3 modules as one platform; видео lives inside monitoring; eco-driving copy avoids reducing to «экономия топлива» alone.

---

## Task 8: `/fleet/` pricing, cases, demo + common pages

**Files:**
- Create: `prototype/fleet/pricing.html`
- Create: `prototype/fleet/cases.html`
- Create: `prototype/fleet/demo.html`
- Create: `prototype/about.html`
- Create: `prototype/projects.html`
- Create: `prototype/career.html`
- Create: `prototype/contacts.html`

**Interfaces:** Consumes shell, `table.rate` (tariffs), `.val` grid (cases), form pattern (demo/contacts), placeholder map (contacts).

- [ ] **Step 1: `pricing.html`** — tariff table (`table.rate`), placeholder prices, CTA → demo.
- [ ] **Step 2: `cases.html`** — case grid (placeholders), each links deeper later.
- [ ] **Step 3: `demo.html`** — demo/calc lead form (non-wired placeholder).
- [ ] **Step 4: `about.html`, `projects.html`, `career.html`, `contacts.html`** — standard corporate content in the same style; contacts has branches/regions + placeholder map + form. No audience split. `career.html` only if kept from old site — include as a simple stub.
- [ ] **Step 5: Verify + Commit.**

---

## Task 9: Preview index + full self-review

**Files:**
- Create: `prototype/_preview.html`

- [ ] **Step 1:** `_preview.html` — a simple styled index linking every prototype page grouped by section (Главная / Партнёрам / Транспортным / Общие), so the user can click through all of it.
- [ ] **Step 2: Link-integrity pass** — open each page, confirm every internal `href` resolves to an existing file at the correct relative depth; header/footer identical everywhere; audience switcher present on all.
- [ ] **Step 3: Consistency pass** — palette/fonts identical; every metric is a marked placeholder; no `1С/ELMA/Bitrix24` and no standalone «видеонаблюдение» anywhere; both visual tracks use their intended component sets (partners→ghost-num/doubt/stamp; fleet→panel/bar/rate).
- [ ] **Step 4: Accessibility pass** — `prefers-reduced-motion` respected; images have alt; color contrast of graphite-on-paper and red-on-paper acceptable; single `<h1>` per page.
- [ ] **Step 5: Commit** final.

---

## Self-Review (author checklist, run after writing all tasks)

**Spec coverage** — every sitemap node in the design doc §4 has a creating task:
Главная(T3), /partners/(T4), /franchise/(T4), business/expert/investor(T5), economics/map/apply(T6), distribution(T6), partners/apply(T6), /fleet/(T7), monitoring/digital-fleet/eco-driving(T7), pricing/cases/demo(T8), about/projects/career/contacts(T8). ✔ complete.

**Placeholder policy** — real business numbers are unknown; the plan mandates marked placeholders rather than invented facts. This is deliberate (design doc §8 TBD), not a plan gap.

**Type/name consistency** — CSS class names in Task 1 Interfaces are the exact set referenced by Tasks 3–8. Portrait filenames (`business/expert/investor.html`) are identical in T4 links and T5 creation. Apply targets (`apply.html`) consistent across T4/T5/T6.

**Non-goals (YAGNI):** no real backend/form wiring, no CMS, no Tilda API calls in the prototype phase, no analytics wiring — those belong to the Tilda build phase (design doc §7 steps 5–7), after the user reviews these prototypes and provides real facts + API access.
