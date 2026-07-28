# FTNET Real Subject Boundary Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the seven hand-drawn macroregions on `prototype/partners/map.html` with 85 interactive Russian Admin-1 contours generated from Natural Earth 5.1.1 while keeping the prototype local, accessible, and free of runtime map services.

**Architecture:** A dependency-free Node generator converts a pinned Natural Earth GeoJSON file into a compact, deterministic local JavaScript asset. The existing shared `site.js` creates SVG paths, the region list, demo markers, selection state, and the information panel from that asset; commercial demo data stays in a separate lookup keyed by stable region ID.

**Tech Stack:** Static HTML5, hand-written CSS, vanilla ES5-compatible browser JavaScript, Node.js built-in modules and `node:test`; no package manager, GIS library, framework, backend, or runtime network request.

## Global Constraints

- Canonical design: `docs/superpowers/specs/2026-07-28-ftnet-real-region-map-design.md`.
- Source layer: Natural Earth `ne_10m_admin_1_states_provinces`, tag `v5.1.1`.
- Pinned GeoJSON URL: `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.1/geojson/ne_10m_admin_1_states_provinces.geojson`.
- Pinned source SHA-256: `22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5`.
- Source input is temporary and must not be committed; only `prototype/assets/russia-regions.js` is a runtime asset.
- Filter only features with `properties.adm0_a3 === "RUS"`.
- Exclude `RU-X01~` only: Natural Earth describes it as `RUS-99 (Russia minor island)`, not as an Admin-1 subject.
- Expected generated subject count after that exclusion is exactly `85`.
- Override only `RU-ALT` from the source's duplicate `name_ru` to `Алтайский край`; retain `RU-AL` as `Республика Алтай`.
- Preserve all other Natural Earth names, identifiers, and default de facto territorial assignments without manual geopolitical correction.
- Use `iso_3166_2` as the runtime ID. The pinned source therefore retains `UA-43` and `UA-40` for the two features assigned by Natural Earth to `adm0_a3 === "RUS"`.
- Projection: Albers equal-area conic, standard parallels `52°` and `64°`, central meridian `105°`, latitude of origin `0°`.
- Fit projected geometry into `viewBox="0 0 1120 520"` with `24` SVG units of outer margin.
- Simplify final SVG coordinates with Douglas–Peucker tolerance `0.15`; keep closed rings, polygon parts, and islands.
- Auto-fit uses `36` SVG units of internal padding and clamps scale to `1×–4×`.
- Generated asset must be deterministic and no larger than `512000` bytes. If the limit cannot be met, stop for visual review instead of deleting subjects or islands.
- Runtime globals: `window.FTPartnerMapRegions` is the region array and `window.FTPartnerMapRegionMeta` is source metadata.
- CommonJS contract: `require("../assets/russia-regions.js")` returns `{ meta, regions }`.
- All user-facing names remain Russian.
- Keep the permanent warning `Условная схема · демонстрационные данные · не для навигации`.
- Do not add real partner addresses, statuses, service zones, franchise availability, claims, tracking, storage, or form submission.
- Preserve direct `file://` viewing and relative paths.
- Preserve the four forms as `onsubmit="return false"`.
- Do not create a branch, commit, push, or deploy without a separate explicit owner request.
- Preserve all pre-existing uncommitted and untracked files, especially `PROJECT_STATUS 2.md`.

## File Structure

**Create**

- `scripts/build-russia-regions.js` — pure projection, simplification, validation, serialization, and CLI generation.
- `prototype/assets/russia-regions.js` — generated runtime geometry and metadata.
- `prototype/tests/fixtures/natural-earth-russia-sample.geojson` — small synthetic fixture covering filters, overrides, Polygon, MultiPolygon, and antimeridian handling.
- `prototype/tests/russia-regions-generator.test.js` — generator unit and determinism tests.
- `prototype/tests/russia-regions-data.test.js` — assertions against the pinned generated asset.

**Modify**

- `prototype/partners/map.html` — replace seven hard-coded paths/options/markers with empty generated layers and load the data asset.
- `prototype/assets/site.js` — create paths/options/markers from the generated catalog and render panel data from a separate demo lookup.
- `prototype/assets/site.css` — tune real subject boundaries, selected/focus states, markers, and the missing-data message.
- `prototype/tests/partner-map.test.js` — replace seven-macroregion assumptions with the generated catalog and dynamic DOM contract.
- `prototype/README.md` — document the source, refresh command, generated asset, and checks.
- `docs/ARCHITECTURE.md` — document the local generated geometry layer.
- `docs/DECISIONS.md` — record the pinned Natural Earth/de facto decision and its limitations.
- `docs/PROJECT_STATUS.md` — record actual implementation and remaining production-data risks.
- `AGENTS.md` — document the generator and complete Node test command.
- `docs/superpowers/specs/2026-07-28-ftnet-real-region-map-design.md` — change implementation status only after verification succeeds.

---

### Task 1: Build and test the dependency-free geometry generator

**Files:**

- Create: `scripts/build-russia-regions.js`
- Create: `prototype/tests/fixtures/natural-earth-russia-sample.geojson`
- Create: `prototype/tests/russia-regions-generator.test.js`

**Interfaces:**

- Consumes: a GeoJSON `FeatureCollection` with Natural Earth Admin-1 properties and Polygon/MultiPolygon geometry.
- Produces: `buildRegionDataset(featureCollection, options) -> { meta, regions }`.
- Produces: `renderAsset(payload) -> string`.
- Produces: CLI `node scripts/build-russia-regions.js <input.geojson> <output.js>`.
- Each region is `{ id, name, path, bbox: [minX,minY,maxX,maxY], focus: { x,y,scale } }`.

- [ ] **Step 1: Add a compact GeoJSON fixture with all normalization cases**

Use the following feature roles in
`prototype/tests/fixtures/natural-earth-russia-sample.geojson`:

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": {
        "adm0_a3": "RUS",
        "iso_3166_2": "RU-AL",
        "name_ru": "Республика Алтай",
        "note": null,
        "ne_id": 1
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [[[84, 49], [90, 49], [90, 53], [84, 53], [84, 49]]]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "adm0_a3": "RUS",
        "iso_3166_2": "RU-ALT",
        "name_ru": "Республика Алтай",
        "note": null,
        "ne_id": 2
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [[[78, 50], [87, 50], [87, 55], [78, 55], [78, 50]]]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "adm0_a3": "RUS",
        "iso_3166_2": "RU-SAK",
        "name_ru": "Сахалинская область",
        "note": null,
        "ne_id": 3
      },
      "geometry": {
        "type": "MultiPolygon",
        "coordinates": [
          [[[142, 46], [145, 46], [145, 54], [142, 54], [142, 46]]],
          [[[179, 65], [-179, 65], [-179, 67], [179, 67], [179, 65]]]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "adm0_a3": "RUS",
        "iso_3166_2": "RU-X01~",
        "name_ru": null,
        "note": "RUS-99 (Russia minor island)",
        "ne_id": 4
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [[[67, 68], [68, 68], [68, 69], [67, 69], [67, 68]]]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "adm0_a3": "KAZ",
        "iso_3166_2": "KZ-ALM",
        "name_ru": "Алматинская область",
        "note": null,
        "ne_id": 5
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [[[75, 42], [80, 42], [80, 46], [75, 46], [75, 42]]]
      }
    }
  ]
}
```

- [ ] **Step 2: Write failing tests for filtering, naming, projection, and determinism**

Create `prototype/tests/russia-regions-generator.test.js` with these explicit
contracts:

```js
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  buildRegionDataset,
  renderAsset
} = require('../../scripts/build-russia-regions.js');

const fixture = JSON.parse(fs.readFileSync(
  path.join(__dirname, 'fixtures/natural-earth-russia-sample.geojson'),
  'utf8'
));

test('generator filters non-Russian and non-subject features', () => {
  const payload = buildRegionDataset(fixture, { sourceVersion: 'test' });
  assert.deepEqual(
    payload.regions.map((region) => region.id),
    ['RU-ALT', 'RU-AL', 'RU-SAK']
  );
  assert.equal(payload.meta.count, 3);
});

test('generator applies the explicit Altai name correction', () => {
  const payload = buildRegionDataset(fixture, { sourceVersion: 'test' });
  const names = Object.fromEntries(
    payload.regions.map((region) => [region.id, region.name])
  );
  assert.equal(names['RU-ALT'], 'Алтайский край');
  assert.equal(names['RU-AL'], 'Республика Алтай');
});

test('every generated region has finite in-view geometry and focus', () => {
  const payload = buildRegionDataset(fixture, { sourceVersion: 'test' });
  payload.regions.forEach((region) => {
    assert.match(region.path, /^M/);
    assert.match(region.path, /Z$/);
    assert.doesNotMatch(region.path, /NaN|Infinity/);
    assert.equal(region.bbox.length, 4);
    region.bbox.forEach((value, index) => {
      assert.ok(Number.isFinite(value));
      assert.ok(value >= 0);
      assert.ok(value <= (index % 2 === 0 ? 1120 : 520));
    });
    assert.ok(region.focus.scale >= 1 && region.focus.scale <= 4);
    assert.ok(Number.isFinite(region.focus.x));
    assert.ok(Number.isFinite(region.focus.y));
  });
});

test('serialization is byte-for-byte deterministic', () => {
  const first = renderAsset(
    buildRegionDataset(fixture, { sourceVersion: 'test', sourceSha256: 'abc' })
  );
  const second = renderAsset(
    buildRegionDataset(fixture, { sourceVersion: 'test', sourceSha256: 'abc' })
  );
  assert.equal(first, second);
});

test('missing IDs, Russian names and unsupported geometry fail generation', () => {
  const missingId = structuredClone(fixture);
  missingId.features[0].properties.iso_3166_2 = '';
  assert.throws(() => buildRegionDataset(missingId), /iso_3166_2/);

  const missingName = structuredClone(fixture);
  missingName.features[0].properties.name_ru = '';
  assert.throws(() => buildRegionDataset(missingName), /русское название/);

  const invalidGeometry = structuredClone(fixture);
  invalidGeometry.features[0].geometry.type = 'Point';
  assert.throws(() => buildRegionDataset(invalidGeometry), /Polygon/);
});
```

- [ ] **Step 3: Run the generator tests and verify the expected initial failure**

Run:

```bash
node --test prototype/tests/russia-regions-generator.test.js
```

Expected: FAIL because `scripts/build-russia-regions.js` does not exist.

- [ ] **Step 4: Implement source normalization and the Albers projection**

Start `scripts/build-russia-regions.js` with fixed constants and exported pure
functions:

```js
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const VIEWBOX = Object.freeze({ width: 1120, height: 520, margin: 24 });
const SIMPLIFY_TOLERANCE = 0.15;
const FOCUS_PADDING = 36;
const NAME_OVERRIDES = Object.freeze({ 'RU-ALT': 'Алтайский край' });
const EXCLUDED_IDS = new Set(['RU-X01~']);

function radians(degrees) {
  return degrees * Math.PI / 180;
}

function normalizedLongitudeDelta(longitude, centralMeridian) {
  let delta = radians(longitude - centralMeridian);
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

function albersRaw(position) {
  const phi = radians(position[1]);
  const phi1 = radians(52);
  const phi2 = radians(64);
  const n = (Math.sin(phi1) + Math.sin(phi2)) / 2;
  const c = Math.cos(phi1) ** 2 + 2 * n * Math.sin(phi1);
  const rho = Math.sqrt(c - 2 * n * Math.sin(phi)) / n;
  const rho0 = Math.sqrt(c) / n;
  const theta = n * normalizedLongitudeDelta(position[0], 105);
  return [rho * Math.sin(theta), rho0 - rho * Math.cos(theta)];
}
```

`buildRegionDataset` must perform these operations in this order:

1. Assert `featureCollection.type === "FeatureCollection"`.
2. Keep `adm0_a3 === "RUS"` and remove only IDs in `EXCLUDED_IDS`.
3. Require non-empty `iso_3166_2`.
4. Use `NAME_OVERRIDES[id] || name_ru`, normalize to NFC, and reject blank,
   English-only, duplicate IDs, and duplicate final names.
5. Accept only `Polygon` and `MultiPolygon`; normalize both to an array of
   polygon rings.
6. Project every coordinate with `albersRaw`.
7. Compute the global projected extent, choose one uniform fit scale, and
   invert Y so all output points fit inside the `24`-unit margin.
8. Simplify each fitted ring with Douglas–Peucker tolerance `0.15`; explicitly
   restore the first point as the last point.
9. If simplification leaves fewer than three unique vertices, retain the
   unsimplified fitted ring for that part.
10. Reject a ring containing non-finite coordinates, zero area, or
    non-adjacent segment intersections.
11. Round path coordinates, `bbox`, and focus values to two decimal places.
12. Calculate focus with:

```js
const regionWidth = maxX - minX;
const regionHeight = maxY - minY;
const scale = Math.min(
  4,
  Math.max(
    1,
    Math.min(
      (VIEWBOX.width - FOCUS_PADDING * 2) / regionWidth,
      (VIEWBOX.height - FOCUS_PADDING * 2) / regionHeight
    )
  )
);
const regionCenterX = (minX + maxX) / 2;
const regionCenterY = (minY + maxY) / 2;
const focus = {
  x: round2((VIEWBOX.width / 2 - regionCenterX) * scale),
  y: round2((VIEWBOX.height / 2 - regionCenterY) * scale),
  scale: round2(scale)
};
```

13. Sort with `name.localeCompare(other.name, "ru")`, using `id` as a
    deterministic tie-breaker.
14. Return metadata with `source`, `sourceVersion`, `sourceSha256`,
    projection parameters, simplification tolerance, excluded IDs, overrides,
    and the generated count.

- [ ] **Step 5: Implement stable JavaScript serialization and the CLI**

`renderAsset` must emit a readable generated-file header and one payload shared
by browser and Node:

```js
function renderAsset(payload) {
  const json = JSON.stringify(payload);
  return [
    '/* Generated by scripts/build-russia-regions.js. Do not edit manually. */',
    "'use strict';",
    '(function (root, factory) {',
    '  var payload = factory();',
    '  if (typeof module !== "undefined" && module.exports) module.exports = payload;',
    '  if (root) {',
    '    root.FTPartnerMapRegionMeta = payload.meta;',
    '    root.FTPartnerMapRegions = payload.regions;',
    '  }',
    '})(typeof window !== "undefined" ? window : null, function () {',
    '  return ' + json + ';',
    '});',
    ''
  ].join('\n');
}
```

The CLI must:

- require exactly two positional arguments;
- resolve both paths;
- parse UTF-8 JSON;
- calculate SHA-256 from the exact input bytes with `node:crypto`;
- call `buildRegionDataset` using `sourceVersion: "5.1.1"`;
- write the result only after all validations pass;
- print count, byte size, output path, source hash, exclusions, and overrides;
- set `process.exitCode = 1` and print a single actionable error on failure.

- [ ] **Step 6: Run generator unit tests and syntax checks**

Run:

```bash
node --test prototype/tests/russia-regions-generator.test.js
node --check scripts/build-russia-regions.js
```

Expected: all generator tests PASS and both scripts parse successfully.

- [ ] **Step 7: Stop at the review checkpoint**

Review only the five intended generator/fixture files in `git diff`. Do not
commit them unless the owner separately authorizes a commit.

---

### Task 2: Generate and lock the real 85-subject runtime asset

**Files:**

- Create: `prototype/assets/russia-regions.js`
- Create: `prototype/tests/russia-regions-data.test.js`

**Interfaces:**

- Consumes: the Task 1 CLI and pinned Natural Earth GeoJSON.
- Produces: CommonJS `{ meta, regions }` and browser globals
  `FTPartnerMapRegionMeta`, `FTPartnerMapRegions`.
- Guarantees: exactly 85 sorted, unique, valid region objects in 1120×520.

- [ ] **Step 1: Write the failing generated-data contract test**

Create `prototype/tests/russia-regions-data.test.js`:

```js
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const assetPath = path.join(__dirname, '../assets/russia-regions.js');
const payload = require(assetPath);

test('pinned Natural Earth asset exposes the expected metadata', () => {
  assert.equal(payload.meta.source, 'Natural Earth');
  assert.equal(payload.meta.sourceVersion, '5.1.1');
  assert.equal(
    payload.meta.sourceSha256,
    '22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5'
  );
  assert.equal(payload.meta.count, 85);
  assert.deepEqual(payload.meta.excludedIds, ['RU-X01~']);
});

test('all generated subject records are unique and complete', () => {
  const ids = new Set();
  const names = new Set();
  assert.equal(payload.regions.length, 85);

  payload.regions.forEach((region) => {
    assert.ok(region.id);
    assert.ok(/[А-Яа-яЁё]/.test(region.name));
    assert.ok(!ids.has(region.id), `duplicate id ${region.id}`);
    assert.ok(!names.has(region.name), `duplicate name ${region.name}`);
    ids.add(region.id);
    names.add(region.name);
    assert.match(region.path, /^M/);
    assert.match(region.path, /Z$/);
    assert.equal(region.bbox.length, 4);
    assert.ok(region.bbox[0] >= 0 && region.bbox[2] <= 1120);
    assert.ok(region.bbox[1] >= 0 && region.bbox[3] <= 520);
    assert.ok(region.focus.scale >= 1 && region.focus.scale <= 4);
  });

  assert.equal(
    payload.regions.find((region) => region.id === 'RU-ALT').name,
    'Алтайский край'
  );
  assert.equal(
    payload.regions.find((region) => region.id === 'RU-AL').name,
    'Республика Алтай'
  );
});

test('generated asset remains within the reviewed runtime budget', () => {
  assert.ok(fs.statSync(assetPath).size <= 512000);
});
```

- [ ] **Step 2: Run the data test and verify the expected initial failure**

Run:

```bash
node --test prototype/tests/russia-regions-data.test.js
```

Expected: FAIL because `prototype/assets/russia-regions.js` does not exist.

- [ ] **Step 3: Download the pinned source into a temporary directory**

Run:

```bash
mkdir -p /tmp/ftnet-natural-earth
curl -fL --max-time 180 \
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.1/geojson/ne_10m_admin_1_states_provinces.geojson" \
  -o /tmp/ftnet-natural-earth/ne_10m_admin_1_states_provinces.geojson
shasum -a 256 /tmp/ftnet-natural-earth/ne_10m_admin_1_states_provinces.geojson
```

Expected hash:

```text
22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5
```

Stop if the hash differs; do not generate from a silently changed source.

- [ ] **Step 4: Generate the runtime asset**

Run:

```bash
node scripts/build-russia-regions.js \
  /tmp/ftnet-natural-earth/ne_10m_admin_1_states_provinces.geojson \
  prototype/assets/russia-regions.js
```

Expected report: `85` regions, exclusion `RU-X01~`, override
`RU-ALT → Алтайский край`, matching source SHA-256, and output size no greater
than `512000` bytes.

- [ ] **Step 5: Prove deterministic output**

Run:

```bash
node scripts/build-russia-regions.js \
  /tmp/ftnet-natural-earth/ne_10m_admin_1_states_provinces.geojson \
  /tmp/ftnet-natural-earth/russia-regions-second.js
cmp prototype/assets/russia-regions.js \
  /tmp/ftnet-natural-earth/russia-regions-second.js
```

Expected: `cmp` exits `0` with no output.

- [ ] **Step 6: Run all geometry tests**

Run:

```bash
node --test \
  prototype/tests/russia-regions-generator.test.js \
  prototype/tests/russia-regions-data.test.js
node --check prototype/assets/russia-regions.js
```

Expected: all tests PASS; generated JavaScript parses successfully.

- [ ] **Step 7: Stop at the review checkpoint**

Inspect the generated metadata and file size. Do not commit the source
GeoJSON, temporary second output, or generated asset without separate owner
authorization.

---

### Task 3: Replace hard-coded macroregions with the generated catalog

**Files:**

- Modify: `prototype/partners/map.html:35-285`
- Modify: `prototype/assets/site.js:5-358`
- Modify: `prototype/tests/partner-map.test.js:7-176`

**Interfaces:**

- Consumes: `window.FTPartnerMapRegions` and
  `window.FTPartnerMapRegionMeta` from Task 2.
- Produces: `partnerMapCatalog` with
  `sortRegions(regions)`, `demoFor(regionId)`, and
  `markerAnchor(region)`.
- Produces: one SVG `.partner-map-region` per catalog record, one `<option>`
  per catalog record, and one non-interactive marker per subject with demo
  points.

- [ ] **Step 1: Update tests to require the generated runtime contract**

At the top of `prototype/tests/partner-map.test.js`, import both assets:

```js
const { partnerMapModel, partnerMapCatalog } = require('../assets/site.js');
const regionPayload = require('../assets/russia-regions.js');
```

Replace the hard-coded seven-path auto-fit test with:

```js
test('every generated subject remains inside the viewport after auto-fit', () => {
  const centerX = 560;
  const centerY = 260;

  regionPayload.regions.forEach((region) => {
    const state = partnerMapModel.fitRegion(
      partnerMapModel.createState(),
      region.focus
    );
    const maxX = centerX * Math.max(0, state.scale - 1);
    const maxY = centerY * Math.max(0, state.scale - 1);
    const boundedX = Math.max(-maxX, Math.min(maxX, state.x));
    const boundedY = Math.max(-maxY, Math.min(maxY, state.y));
    const fittedX = (value) => centerX + boundedX +
      (value - centerX) * state.scale;
    const fittedY = (value) => centerY + boundedY +
      (value - centerY) * state.scale;
    const box = {
      left: fittedX(region.bbox[0]),
      top: fittedY(region.bbox[1]),
      right: fittedX(region.bbox[2]),
      bottom: fittedY(region.bbox[3])
    };

    assert.ok(box.left >= -0.01, `${region.id} left edge`);
    assert.ok(box.top >= -0.01, `${region.id} top edge`);
    assert.ok(box.right <= 1120.01, `${region.id} right edge`);
    assert.ok(box.bottom <= 520.01, `${region.id} bottom edge`);
  });
});
```

Add structural and catalog assertions:

```js
test('map page loads local geometry before the shared controller', () => {
  const html = readPage('partners/map.html');
  const dataIndex = html.indexOf('../assets/russia-regions.js');
  const controllerIndex = html.indexOf('../assets/site.js');
  assert.ok(dataIndex >= 0);
  assert.ok(controllerIndex > dataIndex);
  assert.match(html, /data-map-region-layer/);
  assert.match(html, /data-map-marker-layer/);
  assert.match(html, /data-map-error/);
  assert.doesNotMatch(html, /data-focus-(?:x|y|scale)=/);
  assert.doesNotMatch(html, /data-region-id="(?:northwest|moscow|volga|south|ural|siberia|far-east)"/);
});

test('catalog and demo points reference real generated IDs', () => {
  const ids = new Set(regionPayload.regions.map((region) => region.id));
  assert.equal(partnerMapCatalog.sortRegions(regionPayload.regions).length, 85);
  partnerMapCatalog.demoRegionIds.forEach((id) => assert.ok(ids.has(id), id));
});
```

- [ ] **Step 2: Run the partner map test and verify the expected failures**

Run:

```bash
node --test prototype/tests/partner-map.test.js
```

Expected: FAIL because the page still contains hard-coded regions and
`partnerMapCatalog` is not exported.

- [ ] **Step 3: Add the pure catalog and neutral demo data to `site.js`**

Place this outside the browser IIFE so Node tests can inspect it:

```js
var partnerMapDemoData = Object.freeze({
  'RU-SPE': { points: ['Демонстрационная точка 01'] },
  'RU-MOW': { points: ['Демонстрационная точка 01', 'Демонстрационная точка 02'] },
  'RU-KDA': { points: ['Демонстрационная точка 01'] },
  'RU-TA': { points: ['Демонстрационная точка 01'] },
  'RU-SVE': { points: ['Демонстрационная точка 01', 'Демонстрационная точка 02'] },
  'RU-NVS': { points: ['Демонстрационная точка 01'] },
  'RU-PRI': { points: ['Демонстрационная точка 01'] }
});

var partnerMapCatalog = {
  demoRegionIds: Object.keys(partnerMapDemoData),
  sortRegions: function (regions) {
    return regions.slice().sort(function (left, right) {
      return left.name.localeCompare(right.name, 'ru') ||
        left.id.localeCompare(right.id);
    });
  },
  demoFor: function (regionId) {
    return partnerMapDemoData[regionId] || { points: [] };
  },
  markerAnchor: function (region) {
    return {
      x: (region.bbox[0] + region.bbox[2]) / 2,
      y: (region.bbox[1] + region.bbox[3]) / 2
    };
  }
};
```

Extend the CommonJS export:

```js
module.exports.partnerMapModel = partnerMapModel;
module.exports.partnerMapCatalog = partnerMapCatalog;
```

Do not attach partner addresses, service zones, statuses, or franchise
availability to `partnerMapDemoData`.

- [ ] **Step 4: Replace the static SVG, options, and markers in `map.html`**

Make these exact structural changes:

- Update the intro copy from “демонстрационный регион” to “субъект России”.
- Keep the permanent disclaimer unchanged.
- Keep only `<option value="">Выберите регион</option>` in the static select.
- Change the SVG accessible name to
  `Интерактивная контурная карта субъектов России`.
- Remove `.partner-map-country` and all seven static `.partner-map-region`
  paths.
- Retain the three current decorative highway paths as conditional schematic
  lines, not as real road data.
- Use this generated layer order:

```html
<g data-map-layer>
  <g data-map-region-layer></g>
  <g class="partner-map-highways" aria-hidden="true">
    <!-- the three existing schematic paths stay unchanged -->
  </g>
  <g class="partner-map-markers" data-map-marker-layer aria-hidden="true"></g>
</g>
```

- Add a hidden in-canvas failure message:

```html
<p class="partner-map-error" data-map-error hidden>
  Контуры субъектов не загрузились. Вы можете перейти к заявке на франшизу.
</p>
```

- Replace the manually duplicated `<noscript>` region list with:

```html
<noscript>
  <section class="partner-map-noscript">
    <h2>Для интерактивной карты нужен JavaScript</h2>
    <p>Без JavaScript выбор субъектов и масштабирование недоступны. Карта использует только локальные файлы и не передаёт данные внешнему картографическому сервису.</p>
    <p>Адреса, индивидуальные зоны обслуживания и доступные форматы франшизы: production-данные не подключены.</p>
    <a class="btn" href="franchise/apply.html">Получить условия франшизы</a>
  </section>
</noscript>
```

- Load the generated data before the existing controller:

```html
<script src="../assets/russia-regions.js" defer></script>
<script src="../assets/site.js" defer></script>
```

- [ ] **Step 5: Create regions, options, and demo markers before binding events**

At the start of `initPartnerMap`, read and validate the catalog:

```js
var regionDefinitions = Array.isArray(window.FTPartnerMapRegions)
  ? partnerMapCatalog.sortRegions(window.FTPartnerMapRegions)
  : [];
var regionLayer = root.querySelector('[data-map-region-layer]');
var markerLayer = root.querySelector('[data-map-marker-layer]');
var errorMessage = root.querySelector('[data-map-error]');

if (!regionLayer || !regionDefinitions.length) {
  if (errorMessage) errorMessage.hidden = false;
  if (select) select.disabled = true;
  if (status) status.textContent = 'Контуры субъектов не загрузились';
  return;
}
```

For every definition, create an SVG path with `document.createElementNS`:

```js
var svgNamespace = 'http://www.w3.org/2000/svg';
var regionElementsById = {};
var definitionsById = {};

regionDefinitions.forEach(function (definition) {
  var region = document.createElementNS(svgNamespace, 'path');
  region.setAttribute('class', 'partner-map-region');
  region.setAttribute('d', definition.path);
  region.setAttribute('role', 'button');
  region.setAttribute('tabindex', '0');
  region.setAttribute('aria-label', definition.name + ', выбрать субъект');
  region.setAttribute('aria-pressed', 'false');
  region.setAttribute('data-region-id', definition.id);
  regionLayer.appendChild(region);
  regionElementsById[definition.id] = region;
  definitionsById[definition.id] = definition;
});
```

Populate the select from the same `regionDefinitions` array. Create demo
markers only for IDs in `partnerMapCatalog.demoRegionIds`; position each at
`markerAnchor(definition)` and add a small numeric `<text>` only when the
subject has more than one demo point.

After creation, assign:

```js
var regions = regionDefinitions.map(function (definition) {
  return regionElementsById[definition.id];
});
```

This guarantees the SVG/list catalog cannot drift from separate hard-coded
region lists.

- [ ] **Step 6: Change selection and panel rendering to use data objects**

Replace DOM `data-region-name`, `data-points`, `data-address`, `data-zone`,
`data-formats`, and `data-focus-*` reads with:

```js
function definitionById(regionId) {
  return definitionsById[regionId] || null;
}

function selectRegion(regionId, initiator) {
  var definition = definitionById(regionId);
  if (!definition) return;
  lastInitiator = initiator || regionElementsById[regionId];
  state = partnerMapModel.selectRegion(state, regionId);
  state = bounded(partnerMapModel.fitRegion(state, definition.focus));
  render();
  panelTitle.focus({ preventScroll: true });
}
```

In `render`, use `definition.name` and
`partnerMapCatalog.demoFor(definition.id).points`. The three commercial
fallback values remain exactly:

```text
Адрес: production-данные не подключены
Индивидуальная зона обслуживания: production-данные не подключены
Доступные форматы франшизы: production-данные не подключены
```

When `points` is empty, render exactly
`В прототипе точки не добавлены`.

- [ ] **Step 7: Run interaction, structure, and syntax tests**

Run:

```bash
node --test \
  prototype/tests/russia-regions-data.test.js \
  prototype/tests/partner-map.test.js
node --check prototype/assets/site.js
```

Expected: all tests PASS; shared JavaScript parses successfully.

- [ ] **Step 8: Stop at the review checkpoint**

Review the HTML and controller diff for hidden network calls, duplicate data,
or real-looking partner facts. Do not commit without separate authorization.

---

### Task 4: Tune real-boundary styling and verify interaction states

**Files:**

- Modify: `prototype/assets/site.css:293-436`
- Modify: `prototype/tests/partner-map.test.js:220-241`

**Interfaces:**

- Consumes: `.partner-map-region`, `.is-selected`,
  `[data-map-marker-layer]`, and `[data-map-error]` from Task 3.
- Produces: visually distinguishable default, hover/focus, selected, marker,
  error, responsive, and reduced-motion states.

- [ ] **Step 1: Add failing CSS contract assertions**

Extend `prototype/tests/partner-map.test.js`:

```js
test('real subject contours keep visible focus, selection and reduced motion', () => {
  const css = fs.readFileSync(path.join(prototypeRoot, 'assets/site.css'), 'utf8');
  assert.match(css, /\.partner-map-region\{[^}]*stroke-width:1/);
  assert.match(css, /\.partner-map-region:hover,.partner-map-region:focus-visible\{[^}]*stroke-width:2/);
  assert.match(css, /\.partner-map-region\.is-selected\{[^}]*stroke-width:4/);
  assert.match(css, /\.partner-map-error\{/);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)[\s\S]*\.partner-map-region/);
});
```

- [ ] **Step 2: Run the focused test and verify it fails**

Run:

```bash
node --test --test-name-pattern="real subject contours" \
  prototype/tests/partner-map.test.js
```

Expected: FAIL because current boundaries use stroke widths `3/3/6` and no
error-message style exists.

- [ ] **Step 3: Update contour and marker styles**

Use these target properties while retaining the existing palette:

```css
.partner-map-region{
  fill:#62625f;stroke:#292a28;stroke-width:1;
  vector-effect:non-scaling-stroke;paint-order:stroke fill;
  cursor:pointer;
  transition:fill .18s var(--ease),stroke .18s var(--ease),stroke-width .18s var(--ease)
}
.partner-map-region:hover,.partner-map-region:focus-visible{
  fill:#7a7974;stroke:var(--paper);stroke-width:2;outline:none
}
.partner-map-region.is-selected{
  fill:#77736e;stroke:var(--red);stroke-width:4
}
.partner-map-markers circle{
  fill:#292a28;stroke:var(--paper);stroke-width:1.5;
  vector-effect:non-scaling-stroke
}
.partner-map-markers text{
  fill:var(--paper);font-family:var(--mono);font-size:9px;
  text-anchor:middle;dominant-baseline:central
}
.partner-map-error{
  position:absolute;inset:50% auto auto 50%;transform:translate(-50%,-50%);
  width:min(420px,calc(100% - 32px));padding:18px;
  background:var(--paper);border-left:4px solid var(--red);
  color:var(--ink);font-weight:700;text-align:center
}
```

Keep `vector-effect: non-scaling-stroke`, keyboard focus, the `44px` close
button, and the existing desktop/980px/560px layout behavior.

- [ ] **Step 4: Verify reduced motion and focused CSS contract**

Run:

```bash
node --test --test-name-pattern="real subject contours|visible focus" \
  prototype/tests/partner-map.test.js
```

Expected: both focused tests PASS.

- [ ] **Step 5: Perform manual `file://` interaction QA**

Open `prototype/partners/map.html` directly and verify:

1. The full real-boundary map is recognizable and fits without clipping.
2. The select contains 85 Russian names and selects the matching contour.
3. Hover/focus uses a light outline; selection uses a thicker red outline.
4. `RU-MOW`, `RU-SPE`, `RU-KDA`, `RU-TA`, `RU-SVE`, `RU-NVS`, and `RU-PRI`
   show neutral demo points; a subject without demo points shows the empty
   message.
5. `Enter` and `Space` select a focused subject; `Escape` closes the panel and
   restores focus.
6. Arrow keys pan the viewport; plus, minus, Ctrl/Cmd-wheel, drag, and reset
   retain their current behavior.
7. At widths near `980px` and `560px`, the panel stacks below the map without
   hiding toolbar controls.
8. With reduced motion enabled, contours remain visible and usable.
9. With JavaScript disabled, the fallback and franchise CTA remain visible.

Record any subject that is too small to hit reliably; confirm it remains
selectable through the list rather than enlarging or distorting its geometry.

- [ ] **Step 6: Stop at the review checkpoint**

Capture visual observations and keep any required geometry-tolerance change
separate from partner-data changes. Do not commit without explicit approval.

---

### Task 5: Update project truth and run the full verification gate

**Files:**

- Modify: `prototype/README.md`
- Modify: `docs/ARCHITECTURE.md`
- Modify: `docs/DECISIONS.md`
- Modify: `docs/PROJECT_STATUS.md`
- Modify: `AGENTS.md`
- Modify: `docs/superpowers/specs/2026-07-28-ftnet-real-region-map-design.md`

**Interfaces:**

- Consumes: verified generator, data asset, page, controller, CSS, and tests.
- Produces: reproducible source/update instructions and an evidence-backed
  project status.

- [ ] **Step 1: Document the generated asset and refresh procedure**

Update `prototype/README.md` and `AGENTS.md` to include:

```bash
node scripts/build-russia-regions.js \
  /tmp/ftnet-natural-earth/ne_10m_admin_1_states_provinces.geojson \
  prototype/assets/russia-regions.js
node --test prototype/tests/*.test.js
node --check scripts/build-russia-regions.js
node --check prototype/assets/russia-regions.js
node --check prototype/assets/site.js
```

State that:

- the full GeoJSON is not a repository or runtime dependency;
- the generated asset is pinned to Natural Earth 5.1.1 and its SHA-256;
- generation requires an explicitly downloaded matching source;
- `russia-regions.js` is not edited manually;
- the map is a prototype and not a legally official or navigational map.

- [ ] **Step 2: Record the architectural and territorial decisions**

In `docs/ARCHITECTURE.md`, add the one-way flow:

```text
temporary Natural Earth GeoJSON
    → scripts/build-russia-regions.js
    → prototype/assets/russia-regions.js
    → site.js
    → local SVG paths, select, markers and panel
```

In `docs/DECISIONS.md`, add decision `D-015` with:

- Natural Earth 5.1.1 Admin-1 as the prototype geometry source;
- default de facto representation without manual boundary editing;
- exact `RU-X01~` exclusion and `RU-ALT` name correction;
- local generated asset and no runtime provider;
- a limitation that production/legal approval remains separate.

- [ ] **Step 3: Update canonical status only with verified facts**

In `docs/PROJECT_STATUS.md`:

- replace “условная векторная схема” with the verified generated contour map;
- record exact subject count `85`, source version, local asset, and tests;
- keep real partner data, statuses, zones, real highways, provider, and
  production transfer as unimplemented;
- keep visual/cross-browser claims limited to checks actually performed.

After every automated and manual check below succeeds, change the design
specification status from `реализация не начата` to
`реализовано в локальном прототипе; production-данные не подключены`.

- [ ] **Step 4: Run every defined automated check**

Run:

```bash
node --test prototype/tests/*.test.js
node --check scripts/build-russia-regions.js
node --check prototype/assets/russia-regions.js
node --check prototype/assets/site.js
```

Expected: all tests PASS and all three JavaScript files parse successfully.

- [ ] **Step 5: Re-run structural safety checks**

Verify:

```bash
rg -n "fetch\\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|geolocation|localStorage|sessionStorage|indexedDB|https?://" \
  prototype/partners/map.html \
  prototype/assets/russia-regions.js \
  prototype/assets/site.js
rg -n 'onsubmit="return false"' prototype
```

Expected:

- no runtime network, geolocation, storage, or tracking API in the three map
  files;
- all four existing form stubs still contain `onsubmit="return false"`.

Use a read-only Node link check to resolve every local `href` and `src`, then
confirm every HTML page has exactly one `<h1>`. Any missing target, wrong CSS/JS
depth, or non-single `<h1>` is a failure.

- [ ] **Step 6: Repeat final manual visual and keyboard QA**

Repeat the Task 4 checklist on desktop, near `980px`, near `560px`, with
keyboard-only input, reduced motion, and JavaScript disabled. Record manual
checks separately from automated checks; do not describe unperformed browser
coverage as passing.

- [ ] **Step 7: Review repository scope and report Git state**

Run:

```bash
git status --short
git diff --stat
git diff -- \
  scripts/build-russia-regions.js \
  prototype/assets/russia-regions.js \
  prototype/assets/site.js \
  prototype/assets/site.css \
  prototype/partners/map.html \
  prototype/tests \
  prototype/README.md \
  docs/ARCHITECTURE.md \
  docs/DECISIONS.md \
  docs/PROJECT_STATUS.md \
  docs/superpowers/specs/2026-07-28-ftnet-real-region-map-design.md \
  AGENTS.md
```

Confirm no temporary GeoJSON, credentials, `.env`, unrelated user file, branch,
commit, push, or deployment was added.

- [ ] **Step 8: Hand off the verified result without committing**

Report:

1. exact implemented scope and boundaries;
2. changed and created files;
3. generated count, source version, source hash, and asset size;
4. automated checks actually run and results;
5. manual checks actually run and results;
6. unavailable checks;
7. remaining commercial, legal, production, and small-subject usability risks;
8. full Git status.

Only create a commit if the owner gives a separate explicit instruction after
reviewing this result.
