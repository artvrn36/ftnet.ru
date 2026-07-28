# FTNET Partner Map Prototype Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Создать локальный интерактивный прототип страницы `/partners/map/` по утверждённой спецификации и перенести на него существующие входы раздела франшизы.

**Architecture:** Страница остаётся автономным HTML-документом и использует локальный SVG с демонстрационными регионами и точками. Общий `site.js` получает изолированный контроллер карты, который экспортирует чистые функции для Node-проверок и инициализирует DOM только при наличии `[data-partner-map]`; общий CSS получает отдельный блок `partner-map-*`.

**Tech Stack:** HTML5, inline SVG, hand-written CSS, vanilla JavaScript, встроенный `node:test`; без package manager, framework, backend, API и внешней картографии.

## Global Constraints

- Страница прототипа: `prototype/partners/map.html`; production URL и redirect не определяются.
- Карта, геометрия, точки и содержимое панели явно помечаются как демонстрационные данные.
- На странице постоянно видна формулировка «Условная схема · демонстрационные данные · не для навигации».
- Нельзя показывать единый радиус 30 км, реальные статусы, адреса и доступность форматов.
- Работа через `file://` обязательна; сетевые запросы, геолокация и хранилища запрещены.
- На `map.html` не подключаются Google Fonts и другие внешние ресурсы; используются CSS fallback-шрифты.
- Масштабирование колёсиком работает только с `Ctrl`/`Cmd`, чтобы карта не перехватывала прокрутку.
- Выбор региона доступен мышью, касанием, `Enter`/`Space` и через список; стрелки перемещают карту, `Escape` и видимая кнопка закрывают панель.
- Выбранное состояние различается цветом, толщиной контура, `aria-pressed` и текстом панели.
- `prefers-reduced-motion` отключает анимацию, но не интерактивность.
- Старый файл `prototype/partners/franchise/map.html` сохраняется, но входящие ссылки переводятся на новую карту.
- Формы остаются заглушками с `onsubmit="return false"`.
- Коммиты, ветки и публикация не выполняются без отдельного запроса владельца.

---

### Task 1: Контракт поведения карты через Node-проверки

**Files:**
- Create: `prototype/tests/partner-map.test.js`
- Modify: `prototype/assets/site.js`

**Interfaces:**
- Produces: `module.exports.partnerMapModel` с методами `createState()`, `zoom(state, factor)`, `pan(state, dx, dy)`, `fitRegion(state, focus)`, `resetViewport(state)`, `selectRegion(state, regionId)`, `closePanel(state)`.
- Produces in browser: guarded initialization for `[data-partner-map]` without changing pages that do not contain a map.

- [ ] **Step 1: Write the failing state-model test**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { partnerMapModel } = require('../assets/site.js');

test('zoom clamps the map scale between 1 and 4', () => {
  const state = partnerMapModel.createState();
  assert.equal(partnerMapModel.zoom(state, 20).scale, 4);
  assert.equal(partnerMapModel.zoom(state, 0.01).scale, 1);
});

test('selecting and closing a region updates the visible panel state', () => {
  const selected = partnerMapModel.selectRegion(
    partnerMapModel.createState(),
    'moscow'
  );
  assert.equal(selected.selectedRegionId, 'moscow');
  assert.equal(selected.panelOpen, true);

  const closed = partnerMapModel.closePanel(selected);
  assert.equal(closed.selectedRegionId, null);
  assert.equal(closed.panelOpen, false);
});

test('panning preserves scale and shifts the viewport', () => {
  const state = partnerMapModel.zoom(partnerMapModel.createState(), 2);
  const moved = partnerMapModel.pan(state, 24, -16);
  assert.deepEqual(moved, {
    scale: 2,
    x: 24,
    y: -16,
    selectedRegionId: null,
    panelOpen: false
  });
});

test('fitting a region and resetting the viewport preserve selection', () => {
  const selected = partnerMapModel.selectRegion(
    partnerMapModel.createState(),
    'moscow'
  );
  const fitted = partnerMapModel.fitRegion(selected, {
    x: -120,
    y: 48,
    scale: 2.2
  });
  assert.equal(fitted.scale, 2.2);
  assert.equal(fitted.selectedRegionId, 'moscow');

  const reset = partnerMapModel.resetViewport(fitted);
  assert.deepEqual(reset, {
    scale: 1,
    x: 0,
    y: 0,
    selectedRegionId: 'moscow',
    panelOpen: true
  });
});
```

- [ ] **Step 2: Run the test and verify RED**

Run: `node --test prototype/tests/partner-map.test.js`

Expected: FAIL because `prototype/assets/site.js` does not export `partnerMapModel`.

- [ ] **Step 3: Add the minimal pure state model**

```js
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

var partnerMapModel = {
  createState: function () {
    return { scale: 1, x: 0, y: 0, selectedRegionId: null, panelOpen: false };
  },
  zoom: function (state, factor) {
    return Object.assign({}, state, { scale: clamp(state.scale * factor, 1, 4) });
  },
  pan: function (state, dx, dy) {
    return Object.assign({}, state, { x: state.x + dx, y: state.y + dy });
  },
  fitRegion: function (state, focus) {
    return Object.assign({}, state, {
      scale: clamp(focus.scale, 1, 4),
      x: focus.x,
      y: focus.y
    });
  },
  resetViewport: function (state) {
    return Object.assign({}, state, { scale: 1, x: 0, y: 0 });
  },
  selectRegion: function (state, regionId) {
    return Object.assign({}, state, {
      selectedRegionId: regionId,
      panelOpen: true
    });
  },
  closePanel: function (state) {
    return Object.assign({}, state, {
      selectedRegionId: null,
      panelOpen: false
    });
  }
};
```

The module export must be guarded:

```js
if (typeof module !== 'undefined' && module.exports) {
  module.exports.partnerMapModel = partnerMapModel;
}
```

The model and CommonJS export must be declared before any `window` or `document` access. Browser setup returns only when `document` is unavailable, then initializes navigation, map and motion behavior in that order. Absence of `[data-partner-map]` returns only from `initPartnerMap()`. Reduced motion or absent `IntersectionObserver` returns only from `initMotion()` after making all reveal/stagger elements visible.

- [ ] **Step 4: Run the test and syntax check**

Run:

```bash
node --test prototype/tests/partner-map.test.js
node --check prototype/assets/site.js
```

Expected: all four tests PASS and the syntax check exits with code `0`.

- [ ] **Step 5: Review the diff without committing**

Run: `git diff -- prototype/tests/partner-map.test.js prototype/assets/site.js`

Expected: only the state model, guarded CommonJS export and map initialization are added; existing mobile navigation and reveal behavior remain.

### Task 2: Полноэкранная страница и визуальная система карты

**Files:**
- Create: `prototype/partners/map.html`
- Modify: `prototype/assets/site.css`
- Modify: `prototype/assets/site.js`

**Interfaces:**
- Consumes: `partnerMapModel` from Task 1.
- Produces: `[data-partner-map]`, `[data-map-layer]`, `[data-region-id]`, `[data-map-panel]`, `[data-region-select]`, `[data-map-zoom]`, `[data-map-reset]`.

- [ ] **Step 1: Add a failing structural assertion**

Extend `prototype/tests/partner-map.test.js` with a filesystem test that reads `prototype/partners/map.html` and asserts:

```js
assert.match(html, /data-partner-map/);
assert.match(html, /data-region-select/);
assert.match(html, /data-map-panel/);
assert.match(html, /<noscript>/);
assert.match(html, /Условная схема · демонстрационные данные · не для навигации/);
assert.doesNotMatch(html, /30\s*км|свободн|занят|брониру/i);
assert.doesNotMatch(html, /https?:\/\//);
assert.doesNotMatch(html, /rel=["'](?:preconnect|dns-prefetch|prefetch|preload|modulepreload)["']/i);
```

- [ ] **Step 2: Run the test and verify RED**

Run: `node --test prototype/tests/partner-map.test.js`

Expected: FAIL with `ENOENT` because `prototype/partners/map.html` does not exist.

- [ ] **Step 3: Build the page**

Create one Russian-language HTML document with:

- the existing first-level FTNET shell and `../assets/...` paths;
- `<main class="partner-map-page">`;
- map title, instruction and the persistent label `Условная схема · демонстрационные данные · не для навигации`;
- local inline SVG with a recognizable simplified contour of Russia, regional boundaries, neutral partner markers and muted highway lines;
- focusable region buttons using `role="button"`, `tabindex="0"`, `aria-pressed="false"` and `data-region-id`;
- `+`, `−`, `Показать всю Россию` controls;
- a visible close button in the information panel;
- a region `<select>` as the non-pointer alternative;
- an empty panel state and selected panel fields for name, demo points, service-zone note and franchise-format note;
- CTA `Получить условия франшизы` linking to `franchise/apply.html`;
- a `<noscript>` list that identifies the prototype regions, repeats the disclaimer and contains a regular `Получить условия франшизы` link.

All example point names use `Демонстрационная точка 01/02`; all addresses, service zones and formats explicitly say that production data are not connected. Empty regions say `В прототипе точки не добавлены`, never that partners are absent. Highway lines are not numbered or named.

- [ ] **Step 4: Add scoped styles**

Append a `PARTNER MAP` section to `prototype/assets/site.css`:

- desktop `min-height` based on `100svh` minus the sticky header;
- paper/graphite/silver/red tokens already defined by the design system;
- an instrument-panel composition with a quiet toolbar and a high-contrast SVG field;
- a right information panel on desktop and an in-flow, height-limited, scrollable bottom panel below `980px`;
- visible `:focus-visible`, selected-region outline and neutral marker shapes;
- `touch-action: none` only on the SVG viewport, not the whole page;
- layout refinements at existing `980px` and `560px` breakpoints;
- transitions disabled under the existing `prefers-reduced-motion` media query.

- [ ] **Step 5: Add DOM interaction**

In the guarded map initializer:

- read region content from `data-*` attributes on each region;
- update the pure state through `partnerMapModel`;
- render SVG transform, `aria-pressed`, panel content and mobile sheet state;
- support click/tap, `Enter`, `Space`, `Escape`, select change, zoom buttons and reset;
- automatically fit the selected region using its `data-focus-x`, `data-focus-y` and `data-focus-scale`;
- support pointer drag with pointer capture, a movement threshold that suppresses the following click, and bounded pan;
- support arrow-key panning, converting screen movement to SVG coordinates at the current scale;
- support wheel zoom only when `ctrlKey` or `metaKey` is true;
- focus the panel heading after selection and return focus to the actual initiating region or select on close;
- keep the map active when reduced motion is requested.
- keep mobile navigation and map behavior active when `IntersectionObserver` is unavailable while revealing static content immediately.

- [ ] **Step 6: Run behavior and syntax checks**

Run:

```bash
node --test prototype/tests/partner-map.test.js
node --check prototype/assets/site.js
```

Expected: all tests PASS and syntax check exits with code `0`.

### Task 3: Перенос входов и документация просмотра

**Files:**
- Modify: `prototype/_preview.html`
- Modify: `prototype/partners/index.html`
- Modify: `prototype/partners/franchise/index.html`
- Modify: `prototype/partners/franchise/economics.html`
- Modify: `prototype/partners/franchise/apply.html`
- Modify: `prototype/README.md`
- Modify: `docs/PROJECT_STATUS.md`
- Modify: `AGENTS.md`

**Interfaces:**
- Consumes: `prototype/partners/map.html`.
- Produces: one primary map entry at `partners/map.html`; the old file remains unlinked.

- [ ] **Step 1: Add a failing navigation assertion**

Extend `prototype/tests/partner-map.test.js` to assert that `partners/index.html` contains `href="map.html"`, the three `franchise/*` entry pages target `href="../map.html"`, and `_preview.html` contains `href="partners/map.html"` but not `partners/franchise/map.html`.

- [ ] **Step 2: Run the test and verify RED**

Run: `node --test prototype/tests/partner-map.test.js`

Expected: FAIL because current entry pages still target `partners/franchise/map.html` or do not expose the new map.

- [ ] **Step 3: Update navigation**

- Change preview card to `partners/map.html`, title `Карта партнёров`, description `Демонстрационная интерактивная карта регионов и партнёрских точек`.
- Add a dedicated map CTA to `prototype/partners/index.html`.
- Change franchise links:
  - `franchise/index.html`: `href="../map.html"`;
  - `franchise/economics.html`: `href="../map.html"`;
  - `franchise/apply.html`: `href="../map.html"`.
- Keep `prototype/partners/franchise/map.html` unchanged and unlinked.

- [ ] **Step 4: Update prototype documentation**

Document in `prototype/README.md`:

```markdown
- `partners/map.html` — локальная интерактивная карта с демонстрационными регионами и точками.
- `node --test prototype/tests/partner-map.test.js` — проверки модели карты и структуры страницы.
- `node --check prototype/assets/site.js` — синтаксис общего JavaScript.
```

Update `docs/PROJECT_STATUS.md` so the map moves from approved design to implemented static prototype, while production data, provider, licenses, status colors and redirects stay deferred.

Update `AGENTS.md` and `prototype/README.md` with the two actual commands now supported by the project:

```bash
node --test prototype/tests/partner-map.test.js
node --check prototype/assets/site.js
```

- [ ] **Step 5: Run the complete structural check**

Run a read-only Node script over `prototype/**/*.html` that resolves every local `href`/`src`, verifies exactly one `<h1>` per page and confirms the expected CSS/JS relative paths by depth.

Expected: zero broken local targets, zero pages with missing or duplicate `<h1>`, and zero incorrect asset paths.

### Task 4: Project convention captured from the feature

**Files:**
- Create: `.conventions/gold-standards/static-interactive-page.md`
- Create: `.conventions/checks/static-prototype.md`

**Interfaces:**
- Consumes: the completed page, tests and review findings.
- Produces: reusable rules for future local interactive pages without changing runtime behavior.

- [ ] **Step 1: Capture the proven pattern**

Document the small gold standard:

- page-specific initialization is guarded by a root `data-*` hook;
- pure state functions are testable under Node;
- DOM initialization runs independently of motion preferences;
- data visible as facts are either sourced or explicitly identified as demonstration;
- `file://`, keyboard access, `prefers-reduced-motion` and no-network constraints are preserved.

- [ ] **Step 2: Add pass/fail checks**

Document that future interactive prototype pages must pass:

```bash
node --check prototype/assets/site.js
node --test prototype/tests/*.test.js
```

and the local link, one-`h1`, CSS/JS-depth, form-stub and no-network checks.

- [ ] **Step 3: Review scope**

Run: `git diff -- .conventions`

Expected: only reusable static-prototype conventions are added; no framework, build, deployment or production assumptions appear.

### Task 5: Integrated visual and interaction verification

**Files:**
- Verify only; no planned source edits.

**Interfaces:**
- Consumes: all previous tasks.
- Produces: evidence that the prototype is ready for owner review.

- [ ] **Step 1: Run automated checks**

Run:

```bash
node --test prototype/tests/partner-map.test.js
node --check prototype/assets/site.js
git diff --check
```

Expected: all tests PASS, syntax check exits `0`, and diff check has no whitespace errors.

- [ ] **Step 2: Inspect through `file://` on desktop**

Open `prototype/partners/map.html` and verify:

- the map and right panel fit under the header;
- `+`, `−`, reset, drag and `Ctrl`/`Cmd` + wheel work;
- selected regions auto-fit, arrow keys pan, reset preserves selection and the visible close control returns focus to the initiator;
- hover/focus is visible;
- clicking a region fixes selection and opens the correct demonstration content;
- `Escape` closes the selected state.

- [ ] **Step 3: Inspect at 980px and 560px**

Verify the panel becomes a bottom sheet, controls remain reachable, the region list remains usable and the map does not trap ordinary page scroll.

- [ ] **Step 4: Inspect accessibility states**

Use keyboard only to select a region with `Enter`/`Space`, close with `Escape`, observe focus movement, and emulate `prefers-reduced-motion: reduce` to confirm the map remains interactive without transitions.

- [ ] **Step 5: Inspect no-JavaScript fallback and claims**

Disable JavaScript and confirm the region list and explanation remain visible. Confirm there are no real partner names, addresses, statuses, colors with business meaning, service radii, network calls, geolocation or hidden tracking.
Confirm `map.html` has no external resource URL and creates zero HTTP(S) requests offline.
Do not click the CTA during the zero-request assertion because the existing destination page still uses Google Fonts and is outside the map page's network boundary.

- [ ] **Step 6: Owner handoff**

Open the finished local page in the in-app browser and provide the clickable absolute file link for review.
