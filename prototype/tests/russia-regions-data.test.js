'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const assetPath = path.join(__dirname, '../assets/russia-regions.js');
const payload = require(assetPath);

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

function parseRings(pathData) {
  return pathData.match(/M[^M]+?Z/g).map((ringData) => {
    const values = ringData.match(/-?\d+(?:\.\d+)?/g).map(Number);
    assert.equal(values.length % 2, 0);
    return Array.from({ length: values.length / 2 }, (_, index) => [
      values[index * 2],
      values[index * 2 + 1]
    ]);
  });
}

function assertValidRing(ring, id) {
  assert.deepEqual(ring[0], ring.at(-1), `${id} ring is not closed`);
  assert.ok(new Set(ring.slice(0, -1).map((point) => point.join(','))).size >= 3);
  const area = ring.slice(0, -1).reduce((total, point, index) => {
    const next = ring[index + 1];
    return total + point[0] * next[1] - next[0] * point[1];
  }, 0) / 2;
  assert.ok(Math.abs(area) >= 1e-9, `${id} ring has zero area`);

  const edgeCount = ring.length - 1;
  for (let first = 0; first < edgeCount; first += 1) {
    for (let second = first + 1; second < edgeCount; second += 1) {
      if (second === first + 1 || (first === 0 && second === edgeCount - 1)) continue;
      assert.ok(
        !segmentsIntersect(ring[first], ring[first + 1], ring[second], ring[second + 1]),
        `${id} has a self-crossing rounded ring`
      );
    }
  }
}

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
    assert.deepEqual(Object.keys(region).sort(), ['bbox', 'focus', 'id', 'name', 'path']);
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
    assert.ok(Number.isFinite(region.focus.x));
    assert.ok(Number.isFinite(region.focus.y));
    parseRings(region.path).forEach((ring) => assertValidRing(ring, region.id));
  });

  const sorted = [...payload.regions].sort(
    (left, right) => left.name.localeCompare(right.name, 'ru') || left.id.localeCompare(right.id)
  );
  assert.deepEqual(payload.regions, sorted);
  assert.ok(payload.regions.some((region) => region.id === 'UA-40'));
  assert.ok(payload.regions.some((region) => region.id === 'UA-43'));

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
