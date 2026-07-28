'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { partnerMapModel } = require('../assets/site.js');

const prototypeRoot = path.resolve(__dirname, '..');

function readPage(relativePath) {
  return fs.readFileSync(path.join(prototypeRoot, relativePath), 'utf8');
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
  ].join('\n');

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

test('every demonstration region remains inside the viewport after auto-fit', () => {
  const html = readPage('partners/map.html');
  const viewBoxMatch = html.match(
    /<svg[\s\S]*?data-map-viewport[\s\S]*?viewBox="([^"]+)"/
  );
  assert.ok(viewBoxMatch, 'map SVG must declare a viewBox');
  const [viewX, viewY, viewWidth, viewHeight] = viewBoxMatch[1]
    .trim()
    .split(/\s+/)
    .map(Number);
  const centerX = viewX + viewWidth / 2;
  const centerY = viewY + viewHeight / 2;
  const regionTags = Array.from(
    html.matchAll(/<path\s+class="partner-map-region"([\s\S]*?)\/>/g),
    (match) => match[1]
  );

  assert.equal(regionTags.length, 7);

  regionTags.forEach((tag) => {
    const attribute = (name) => {
      const match = tag.match(new RegExp(`${name}="([^"]*)"`));
      return match ? match[1] : '';
    };
    const coordinates = Array.from(
      attribute('d').matchAll(/-?\d+(?:\.\d+)?/g),
      (match) => Number(match[0])
    );
    const xValues = coordinates.filter((value, index) => index % 2 === 0);
    const yValues = coordinates.filter((value, index) => index % 2 === 1);
    const scale = Number(attribute('data-focus-scale'));
    const maxX = viewWidth / 2 * (scale - 1);
    const maxY = viewHeight / 2 * (scale - 1);
    const requestedX = Number(attribute('data-focus-x'));
    const requestedY = Number(attribute('data-focus-y'));
    const x = Math.max(-maxX, Math.min(maxX, requestedX));
    const y = Math.max(-maxY, Math.min(maxY, requestedY));
    const fittedX = (value) => centerX + x + (value - centerX) * scale;
    const fittedY = (value) => centerY + y + (value - centerY) * scale;
    const box = {
      left: fittedX(Math.min(...xValues)),
      top: fittedY(Math.min(...yValues)),
      right: fittedX(Math.max(...xValues)),
      bottom: fittedY(Math.max(...yValues))
    };
    const regionId = attribute('data-region-id');

    assert.ok(
      box.left >= viewX &&
        box.top >= viewY &&
        box.right <= viewX + viewWidth &&
        box.bottom <= viewY + viewHeight,
      `${regionId} auto-fit box must stay inside the viewport: ${JSON.stringify(box)}`
    );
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
