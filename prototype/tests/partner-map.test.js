'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { partnerMapModel, partnerMapCatalog } = require('../assets/site.js');
const regionPayload = require('../assets/russia-regions.js');

const prototypeRoot = path.resolve(__dirname, '..');

function readPage(relativePath) {
  return fs.readFileSync(path.join(prototypeRoot, relativePath), 'utf8');
}

function parsePathRings(pathData) {
  return Array.from(pathData.matchAll(/M([^Z]+)Z/g), (match) => {
    const values = match[1].match(/-?\d+(?:\.\d+)?/g).map(Number);
    return Array.from({ length: values.length / 2 }, (_, index) => [
      values[index * 2],
      values[index * 2 + 1]
    ]);
  });
}

function pointOnSegment(point, start, end) {
  const cross = (point[0] - start[0]) * (end[1] - start[1]) -
    (point[1] - start[1]) * (end[0] - start[0]);
  if (Math.abs(cross) > 1e-9) return false;
  return point[0] >= Math.min(start[0], end[0]) - 1e-9 &&
    point[0] <= Math.max(start[0], end[0]) + 1e-9 &&
    point[1] >= Math.min(start[1], end[1]) - 1e-9 &&
    point[1] <= Math.max(start[1], end[1]) + 1e-9;
}

function pointStrictlyInsideEvenOddPath(point, pathData) {
  const rings = parsePathRings(pathData);
  let inside = false;

  for (const ring of rings) {
    for (let current = 0, previous = ring.length - 1;
      current < ring.length;
      previous = current, current += 1) {
      const start = ring[previous];
      const end = ring[current];
      if (pointOnSegment(point, start, end)) return false;
      if (
        (end[1] > point[1]) !== (start[1] > point[1]) &&
        point[0] < (
          (start[0] - end[0]) * (point[1] - end[1]) /
          (start[1] - end[1]) + end[0]
        )
      ) {
        inside = !inside;
      }
    }
  }

  return inside;
}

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

test('only compact viewports align the map stage when a region opens', () => {
  assert.equal(partnerMapModel.shouldAlignStage(390), true);
  assert.equal(partnerMapModel.shouldAlignStage(980), true);
  assert.equal(partnerMapModel.shouldAlignStage(981), false);
  assert.equal(partnerMapModel.shouldAlignStage(1440), false);
});

test('Escape closes only an open map panel', () => {
  const closed = partnerMapModel.createState();
  const open = partnerMapModel.selectRegion(closed, 'moscow');

  assert.equal(partnerMapModel.shouldClosePanelForKey(open, 'Escape'), true);
  assert.equal(partnerMapModel.shouldClosePanelForKey(open, 'Enter'), false);
  assert.equal(partnerMapModel.shouldClosePanelForKey(closed, 'Escape'), false);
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

test('the map page provides the local accessible prototype contract', () => {
  const html = readPage('partners/map.html');

  assert.match(html, /data-partner-map/);
  assert.match(html, /data-region-select/);
  assert.match(html, /data-map-panel/);
  assert.match(html, /<noscript>/);
  assert.match(html, /Условная схема · демонстрационные данные · не для навигации/);
  assert.doesNotMatch(html, /30\s*км|свободн|занят|брониру/i);
  assert.doesNotMatch(html, /https?:\/\//);
  assert.doesNotMatch(
    html,
    /rel=["'](?:preconnect|dns-prefetch|prefetch|preload|modulepreload)["']/i
  );
});

test('map page loads local geometry before the shared controller', () => {
  const html = readPage('partners/map.html');
  const dataIndex = html.indexOf('../assets/russia-regions.js');
  const controllerIndex = html.indexOf('../assets/site.js');
  assert.ok(dataIndex >= 0);
  assert.ok(controllerIndex > dataIndex);
  assert.match(html, /data-map-region-layer/);
  assert.match(html, /data-map-marker-layer/);
  assert.match(html, /data-map-error/);
  assert.doesNotMatch(html, /id=["']map-shadow["']/);
  assert.doesNotMatch(html, /data-focus-(?:x|y|scale)=/);
  assert.doesNotMatch(
    html,
    /data-region-id="(?:northwest|moscow|volga|south|ural|siberia|far-east)"/
  );
});

test('catalog and demo points reference real generated IDs', () => {
  const ids = new Set(regionPayload.regions.map((region) => region.id));
  assert.equal(partnerMapCatalog.sortRegions(regionPayload.regions).length, 85);
  partnerMapCatalog.demoRegionIds.forEach((id) => assert.ok(ids.has(id), id));
});

test('every demo marker anchor is strictly inside its real subject path', () => {
  partnerMapCatalog.demoRegionIds.forEach((id) => {
    const region = regionPayload.regions.find((item) => item.id === id);
    const anchor = partnerMapCatalog.markerAnchor(region);

    assert.ok(anchor, `${id} must have an explicit demo anchor`);
    assert.ok(Number.isFinite(anchor.x), `${id} anchor x must be finite`);
    assert.ok(Number.isFinite(anchor.y), `${id} anchor y must be finite`);
    assert.ok(
      pointStrictlyInsideEvenOddPath([anchor.x, anchor.y], region.path),
      `${id} marker must be strictly inside its path`
    );
  });

  assert.equal(
    partnerMapCatalog.markerAnchor({ id: 'RU-XXX', bbox: [0, 0, 2, 2] }),
    null,
    'non-demo records must not silently fall back to their bbox center'
  );
});

test('catalog validates the generated metadata and record count together', () => {
  assert.equal(
    partnerMapCatalog.isValidPayload(regionPayload.meta, regionPayload.regions),
    true
  );
  assert.equal(
    partnerMapCatalog.isValidPayload(null, regionPayload.regions),
    false
  );
  assert.equal(
    partnerMapCatalog.isValidPayload({ count: 84 }, regionPayload.regions),
    false
  );
  assert.equal(
    partnerMapCatalog.isValidPayload(
      regionPayload.meta,
      regionPayload.regions.slice(0, -1)
    ),
    false
  );
});

test('invalid map payload hides the SVG before revealing the fallback', () => {
  const source = fs.readFileSync(path.join(prototypeRoot, 'assets/site.js'), 'utf8');
  const validationBranch = source.match(
    /if \(\s*!regionLayer\s*\|\|\s*!partnerMapCatalog\.isValidPayload\(regionMeta, regionDefinitions\)\s*\) \{[\s\S]*?\n    \}/
  );
  const validationIndex = source.indexOf(
    'partnerMapCatalog.isValidPayload(regionMeta, regionDefinitions)'
  );
  const creationIndex = source.indexOf('regionDefinitions.forEach');

  assert.ok(validationBranch, 'invalid payload branch must use catalog validation');
  assert.match(
    validationBranch[0],
    /viewport\.hidden = true;[\s\S]*?errorMessage\.hidden = false;/
  );
  assert.ok(validationIndex >= 0 && validationIndex < creationIndex);
});

test('all primary partner map entries point to the new page', () => {
  assert.match(readPage('partners/index.html'), /href="map\.html"/);

  [
    'partners/franchise/index.html',
    'partners/franchise/economics.html',
    'partners/franchise/apply.html'
  ].forEach((relativePath) => {
    assert.match(readPage(relativePath), /href="\.\.\/map\.html"/);
  });

  const preview = readPage('_preview.html');
  assert.match(preview, /href="partners\/map\.html"/);
  assert.doesNotMatch(preview, /href="partners\/franchise\/map\.html"/);
});

test('the map page and shared controller do not add network or storage APIs', () => {
  const sources = [
    readPage('partners/map.html'),
    fs.readFileSync(path.join(prototypeRoot, 'assets/site.js'), 'utf8')
  ].join('\n').replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');

  [
    /https?:\/\//i,
    /\bfetch\s*\(/i,
    /XMLHttpRequest/i,
    /WebSocket/i,
    /EventSource/i,
    /sendBeacon/i,
    /\bgeolocation\b/i,
    /\b(?:localStorage|sessionStorage|indexedDB)\b/i
  ].forEach((prohibited) => {
    assert.doesNotMatch(sources, prohibited);
  });
});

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

test('map dimensions and pointer translation follow the SVG viewport contract', () => {
  const source = fs.readFileSync(path.join(prototypeRoot, 'assets/site.js'), 'utf8');

  assert.match(source, /viewport\.viewBox && viewport\.viewBox\.baseVal/);
  assert.doesNotMatch(source, /var viewportWidth = 1120|var viewportHeight = 520/);
  assert.match(
    source,
    /Math\.min\(\s*screenWidth \/ viewWidth,\s*screenHeight \/ viewHeight\s*\)/
  );
  assert.match(source, /partnerMapModel\.screenDeltaToViewBox/);
  assert.doesNotMatch(source, /screenD[xy] \* viewport(?:Width|Height)/);
});

test('screen drag uses one uniform SVG scale on letterboxed viewports', () => {
  const delta = partnerMapModel.screenDeltaToViewBox(
    10,
    10,
    532,
    390,
    1120,
    520
  );

  assert.ok(Math.abs(delta.x - 21.0526315789) < 0.000001);
  assert.ok(Math.abs(delta.y - 21.0526315789) < 0.000001);
  assert.deepEqual(
    partnerMapModel.screenDeltaToViewBox(10, 10, 0, 390, 1120, 520),
    { x: 0, y: 0 }
  );
});

test('pointer capture starts only after the drag threshold', () => {
  const source = fs.readFileSync(path.join(prototypeRoot, 'assets/site.js'), 'utf8');
  const pointerDown = source.match(
    /viewport\.addEventListener\('pointerdown',[\s\S]*?\n    \}\);/
  );

  assert.ok(pointerDown, 'pointerdown handler must exist');
  assert.doesNotMatch(pointerDown[0], /setPointerCapture/);
  assert.match(source, /drag\.moved = true;[\s\S]*?setPointerCapture/);
});

test('the light map panel has visible focus and accessible close dimensions', () => {
  const css = fs.readFileSync(path.join(prototypeRoot, 'assets/site.css'), 'utf8');

  assert.match(
    css,
    /\.partner-map-panel button:focus-visible,[\s\S]*?outline:3px solid var\(--red\)/
  );
  assert.match(
    css,
    /\.partner-map-panel-head button\s*\{[^}]*min-width:44px;[^}]*min-height:44px/
  );
});

test('compact map keeps the selected region in a fixed non-modal bottom sheet', () => {
  const css = fs.readFileSync(path.join(prototypeRoot, 'assets/site.css'), 'utf8');
  const html = readPage('partners/map.html');
  const controller = fs.readFileSync(
    path.join(prototypeRoot, 'assets/site.js'),
    'utf8'
  );
  const compactMedia = css.match(
    /@media \(max-width:980px\)\{([\s\S]*?)\n\}/
  );
  const compactLandscapeMedia = css.match(
    /@media \(max-width:980px\) and \(max-height:500px\)\{([\s\S]*?)\n\}/
  );
  const desktopPanel = css.match(/\.partner-map-panel\{([^}]*)\}/);

  assert.ok(compactMedia, 'compact map breakpoint must exist');
  assert.ok(compactLandscapeMedia, 'compact landscape breakpoint must exist');
  assert.ok(desktopPanel, 'desktop map panel styles must exist');
  assert.match(
    compactMedia[1],
    /\.partner-map-shell\{[^}]*--partner-map-sheet-height:min\(72svh,620px,max\(260px,calc\(100svh - 320px\)\)\)/
  );
  assert.match(
    compactMedia[1],
    /\.partner-map-panel\{[^}]*position:fixed;[^}]*max-height:var\(--partner-map-sheet-height\)/
  );
  assert.match(
    compactMedia[1],
    /\.partner-map-panel\{[^}]*z-index:40;[^}]*overflow-y:auto/
  );
  assert.match(
    compactMedia[1],
    /\.partner-map-shell\.has-selection\{[^}]*padding-bottom:calc\(var\(--partner-map-sheet-height\) \+ 24px\)/
  );
  assert.match(
    compactLandscapeMedia[1],
    /\.partner-map-shell\{[^}]*--partner-map-sheet-height:min\(72svh,180px\)/
  );
  assert.match(
    compactLandscapeMedia[1],
    /\.partner-map-stage\{[^}]*grid-template-rows:max-content minmax\(360px,54svh\)/
  );
  assert.doesNotMatch(
    desktopPanel[1],
    /position:fixed/,
    'desktop panel must remain in the map grid'
  );
  assert.doesNotMatch(html, /aria-modal=|role=["']dialog["']/);
  assert.match(
    controller,
    /partnerMapModel\.shouldAlignStage\(window\.innerWidth\)[\s\S]*?window\.scrollTo/
  );
  assert.match(
    controller,
    /document\.addEventListener\('keydown',[\s\S]*?partnerMapModel\.shouldClosePanelForKey\(state, event\.key\)/
  );
  assert.doesNotMatch(
    controller,
    /root\.addEventListener\('keydown',[\s\S]*?Escape/
  );
});

test('real subject contours keep visible focus, selection and reduced motion', () => {
  const css = fs.readFileSync(path.join(prototypeRoot, 'assets/site.css'), 'utf8');

  assert.match(css, /\.partner-map-region\{[^}]*stroke-width:1/);
  assert.match(css, /\.partner-map-region:hover,.partner-map-region:focus-visible\{[^}]*stroke-width:2/);
  assert.match(css, /\.partner-map-region\.is-selected\{[^}]*stroke-width:4/);
  assert.match(css, /\.partner-map-error\{/);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)[\s\S]*\.partner-map-region/);
});

test('the map page keeps the shared font tokens and local fallbacks', () => {
  const css = fs.readFileSync(path.join(prototypeRoot, 'assets/site.css'), 'utf8');

  assert.doesNotMatch(css, /\.partner-map-page\s*\{[^}]*font-family/);
  assert.doesNotMatch(
    css,
    /\.partner-map-page h1,[^{]*\{[^}]*font-family/
  );
});

test('no prototype page links to the preserved legacy map', () => {
  const legacyMap = path.resolve(prototypeRoot, 'partners/franchise/map.html');
  const htmlFiles = [];

  function collectHtml(directory) {
    fs.readdirSync(directory, { withFileTypes: true }).forEach((entry) => {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) collectHtml(fullPath);
      else if (entry.name.endsWith('.html')) htmlFiles.push(fullPath);
    });
  }

  collectHtml(prototypeRoot);

  htmlFiles.forEach((file) => {
    const html = fs.readFileSync(file, 'utf8');
    Array.from(html.matchAll(/href=["']([^"']+)["']/gi), (match) => match[1])
      .filter((href) => !/^(?:https?:|mailto:|tel:|#|javascript:)/i.test(href))
      .forEach((href) => {
        const target = path.resolve(
          path.dirname(file),
          href.split('#')[0].split('?')[0]
        );
        assert.notEqual(
          target,
          legacyMap,
          `${path.relative(prototypeRoot, file)} must not link to the legacy map`
        );
      });
  });
});
