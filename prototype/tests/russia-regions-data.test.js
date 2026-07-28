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
