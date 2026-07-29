'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  buildRegionDataset,
  DEFAULT_CLI_CONSTRAINTS,
  renderAsset,
  runCli
} = require('../../scripts/build-russia-regions.js');

const fixturePath = path.join(
  __dirname,
  'fixtures/natural-earth-russia-sample.geojson'
);
const fixtureBytes = fs.readFileSync(fixturePath);
const fixture = JSON.parse(fixtureBytes.toString('utf8'));
const fixtureSha256 = crypto.createHash('sha256').update(fixtureBytes).digest('hex');

function createCliFixture(testContext, outputContents) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ftnet-regions-cli-'));
  const inputPath = path.join(directory, 'source.geojson');
  const outputPath = path.join(directory, 'output.js');
  fs.writeFileSync(inputPath, fixtureBytes);
  if (outputContents !== undefined) {
    fs.writeFileSync(outputPath, outputContents, 'utf8');
  }
  testContext.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return { inputPath, outputPath };
}

function orientation(a, b, c) {
  const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(cross) < 1e-9) return 0;
  return cross > 0 ? 1 : -1;
}

function pointOnSegment(a, b, point) {
  return point[0] >= Math.min(a[0], b[0]) - 1e-9 &&
    point[0] <= Math.max(a[0], b[0]) + 1e-9 &&
    point[1] >= Math.min(a[1], b[1]) - 1e-9 &&
    point[1] <= Math.max(a[1], b[1]) + 1e-9;
}

function segmentsIntersect(a, b, c, d) {
  const first = orientation(a, b, c);
  const second = orientation(a, b, d);
  const third = orientation(c, d, a);
  const fourth = orientation(c, d, b);
  if (first !== second && third !== fourth) return true;
  return (first === 0 && pointOnSegment(a, b, c)) ||
    (second === 0 && pointOnSegment(a, b, d)) ||
    (third === 0 && pointOnSegment(c, d, a)) ||
    (fourth === 0 && pointOnSegment(c, d, b));
}

function assertRoundedPathIsValid(pathData) {
  pathData.match(/M[^M]+?Z/g).forEach((ringData) => {
    const values = ringData.match(/-?\d+(?:\.\d+)?/g).map(Number);
    const ring = Array.from({ length: values.length / 2 }, (_, index) => [
      values[index * 2],
      values[index * 2 + 1]
    ]);
    const edgeCount = ring.length - 1;
    for (let first = 0; first < edgeCount; first += 1) {
      for (let second = first + 1; second < edgeCount; second += 1) {
        if (second === first + 1 || (first === 0 && second === edgeCount - 1)) continue;
        assert.ok(!segmentsIntersect(
          ring[first], ring[first + 1], ring[second], ring[second + 1]
        ));
      }
    }
  });
}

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

test('CLI production constraints remain pinned and immutable', () => {
  assert.equal(Object.isFrozen(DEFAULT_CLI_CONSTRAINTS), true);
  assert.deepEqual(DEFAULT_CLI_CONSTRAINTS, {
    expectedSourceSha256:
      '22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5',
    expectedRegionCount: 85,
    maxGeneratedBytes: 512000
  });
});

test('CLI refuses a wrong source hash without creating or replacing output', (t) => {
  [undefined, 'preserve existing output'].forEach((outputContents) => {
    const { inputPath, outputPath } = createCliFixture(t, outputContents);
    assert.throws(
      () => runCli([inputPath, outputPath]),
      /SHA-256.*expected 22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5/
    );

    if (outputContents === undefined) {
      assert.equal(fs.existsSync(outputPath), false);
    } else {
      assert.equal(fs.readFileSync(outputPath, 'utf8'), outputContents);
    }
  });
});

test('CLI refuses an unexpected region count before writing output', (t) => {
  const sentinel = 'preserve count output';
  const { inputPath, outputPath } = createCliFixture(t, sentinel);

  assert.throws(
    () => runCli([inputPath, outputPath], {
      expectedSourceSha256: fixtureSha256,
      expectedRegionCount: 4,
      maxGeneratedBytes: 512000
    }),
    /region count.*expected 4.*received 3/i
  );
  assert.equal(fs.readFileSync(outputPath, 'utf8'), sentinel);
});

test('CLI refuses an asset over its byte budget before writing output', (t) => {
  const sentinel = 'preserve budget output';
  const { inputPath, outputPath } = createCliFixture(t, sentinel);

  assert.throws(
    () => runCli([inputPath, outputPath], {
      expectedSourceSha256: fixtureSha256,
      expectedRegionCount: 3,
      maxGeneratedBytes: 1
    }),
    /byte budget.*maximum 1/i
  );
  assert.equal(fs.readFileSync(outputPath, 'utf8'), sentinel);
});

test('CLI writes only after all injected fixture constraints pass', (t) => {
  const { inputPath, outputPath } = createCliFixture(t);

  runCli([inputPath, outputPath], {
    expectedSourceSha256: fixtureSha256,
    expectedRegionCount: 3,
    maxGeneratedBytes: 512000
  });

  assert.equal(fs.existsSync(outputPath), true);
  assert.match(fs.readFileSync(outputPath, 'utf8'), /FTPartnerMapRegions/);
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

test('generator retains a valid fitted ring when simplification creates a crossing', () => {
  const feature = (id, name, coordinates) => ({
    type: 'Feature',
    properties: { adm0_a3: 'RUS', iso_3166_2: id, name_ru: name },
    geometry: { type: 'Polygon', coordinates: [coordinates] }
  });
  const extentAnchor = (id, name, coordinate) => feature(id, name, [
    coordinate,
    [coordinate[0] + 0.01, coordinate[1]],
    [coordinate[0], coordinate[1] + 0.01],
    coordinate
  ]);
  const collection = {
    type: 'FeatureCollection',
    features: [
      feature('RU-NEN', 'Ненецкий автономный округ', [
        [44.214163, 66.408149],
        [64.941091, 69.219957],
        [65.037914, 69.27105],
        [64.911638, 69.180139],
        [64.774165, 69.137537],
        [44.214163, 66.408149]
      ]),
      extentAnchor('UA-40', 'Севастополь', [33.645356, 44.425116]),
      extentAnchor('RU-KAM', 'Камчатский край', [168.110362, 54.503485]),
      extentAnchor('RU-PRI', 'Приморский край', [130.699962, 42.295111]),
      extentAnchor('RU-MUR', 'Мурманская область', [36.593598, 80.158759])
    ]
  };

  assert.doesNotThrow(() => buildRegionDataset(collection));
});

test('generator rejects a self-crossing source ring even when simplification hides it', () => {
  const feature = (id, name, coordinates) => ({
    type: 'Feature',
    properties: { adm0_a3: 'RUS', iso_3166_2: id, name_ru: name },
    geometry: { type: 'Polygon', coordinates: [coordinates] }
  });
  const extentAnchor = (id, name, coordinate) => feature(id, name, [
    coordinate,
    [coordinate[0] + 0.01, coordinate[1]],
    [coordinate[0], coordinate[1] + 0.01],
    coordinate
  ]);
  const collection = {
    type: 'FeatureCollection',
    features: [
      feature('RU-XXX', 'Пересекающийся регион', [
        [60, 50],
        [61, 50],
        [61, 51],
        [60, 51],
        [60, 50.5],
        [60.01, 50.51],
        [60, 50.51],
        [60.01, 50.5],
        [60, 50]
      ]),
      extentAnchor('UA-40', 'Севастополь', [33.645356, 44.425116]),
      extentAnchor('RU-KAM', 'Камчатский край', [168.110362, 54.503485]),
      extentAnchor('RU-PRI', 'Приморский край', [130.699962, 42.295111]),
      extentAnchor('RU-MUR', 'Мурманская область', [36.593598, 80.158759])
    ]
  };

  assert.throws(() => buildRegionDataset(collection), /самопересечение/);
});

test('generator does not emit a rounding-created crossing for a close Arctic boundary', () => {
  const feature = (id, name, coordinates) => ({
    type: 'Feature',
    properties: { adm0_a3: 'RUS', iso_3166_2: id, name_ru: name },
    geometry: { type: 'Polygon', coordinates: [coordinates] }
  });
  const extentAnchor = (id, name, coordinate) => feature(id, name, [
    coordinate,
    [coordinate[0] + 0.01, coordinate[1]],
    [coordinate[0], coordinate[1] + 0.01],
    coordinate
  ]);
  const collection = {
    type: 'FeatureCollection',
    features: [
      feature('RU-ARK', 'Архангельская область', [
        [56.98699, 74.690497],
        [56.973318, 74.690497],
        [56.944835, 74.707343],
        [56.555675, 74.683661],
        [56.98699, 74.690497]
      ]),
      extentAnchor('UA-40', 'Севастополь', [33.645356, 44.425116]),
      extentAnchor('RU-KAM', 'Камчатский край', [168.110362, 54.503485]),
      extentAnchor('RU-PRI', 'Приморский край', [130.699962, 42.295111]),
      extentAnchor('RU-MUR', 'Мурманская область', [36.593598, 80.158759])
    ]
  };

  const region = buildRegionDataset(collection).regions.find((item) => item.id === 'RU-ARK');
  assertRoundedPathIsValid(region.path);
});
