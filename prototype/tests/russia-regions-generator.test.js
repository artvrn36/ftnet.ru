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

test('generator rejects malformed iso_3166_2 values', () => {
  const malformedId = structuredClone(fixture);
  malformedId.features[0].properties.iso_3166_2 = 'not-an-iso-id';
  assert.throws(() => buildRegionDataset(malformedId), /iso_3166_2/);
});

test('generator accepts source-preserved Ukrainian and standard Russian subject IDs', () => {
  const ids = ['RU-AD', 'UA-40', 'UA-43'];
  const sourcePreservedIds = {
    type: 'FeatureCollection',
    features: ids.map((id, index) => {
      const longitude = 70 + index * 4;
      return {
        type: 'Feature',
        properties: {
          adm0_a3: 'RUS',
          iso_3166_2: id,
          name_ru: `Тестовый регион ${index + 1}`
        },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [longitude, 50],
            [longitude + 1, 50],
            [longitude + 1, 51],
            [longitude, 51],
            [longitude, 50]
          ]]
        }
      };
    })
  };

  const payload = buildRegionDataset(sourcePreservedIds);
  assert.deepEqual(payload.regions.map((region) => region.id).sort(), ids);
});

test('generator calculates global extent without spreading a large coordinate array', () => {
  const featureCount = 30000;
  const largeCollection = {
    type: 'FeatureCollection',
    features: Array.from({ length: featureCount }, (_, index) => {
      const longitude = 60 + (index % 200) * 0.3;
      const latitude = 45 + Math.floor(index / 200) * 0.1;
      return {
        type: 'Feature',
        properties: {
          adm0_a3: 'RUS',
          iso_3166_2: `RU-${index.toString(36).toUpperCase().padStart(3, '0')}`,
          name_ru: `Регион ${index}`
        },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [longitude, latitude],
            [longitude + 0.1, latitude],
            [longitude + 0.1, latitude + 0.05],
            [longitude, latitude + 0.05],
            [longitude, latitude]
          ]]
        }
      };
    })
  };

  const payload = buildRegionDataset(largeCollection);
  assert.equal(payload.regions.length, featureCount);
  payload.regions.forEach((region) => {
    assert.ok(region.bbox[0] >= 0 && region.bbox[2] <= 1120);
    assert.ok(region.bbox[1] >= 0 && region.bbox[3] <= 520);
  });
});

test('projection metadata declares latitude origin zero', () => {
  const payload = buildRegionDataset(fixture, { sourceVersion: 'test' });
  assert.equal(payload.meta.projection.latitudeOrigin, 0);
});
