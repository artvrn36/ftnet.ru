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
