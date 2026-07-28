'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const VIEWBOX = Object.freeze({ width: 1120, height: 520, margin: 24 });
const SIMPLIFY_TOLERANCE = 0.15;
const FOCUS_PADDING = 36;
const NAME_OVERRIDES = Object.freeze({ 'RU-ALT': 'Алтайский край' });
const EXCLUDED_IDS = new Set(['RU-X01~']);
const ISO_3166_2_PATTERN = /^[A-Z]{2}-[A-Z0-9]{1,3}$/;
const DEFAULT_CLI_CONSTRAINTS = Object.freeze({
  expectedSourceSha256:
    '22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5',
  expectedRegionCount: 85,
  maxGeneratedBytes: 512000
});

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

function round2(value) {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function roundRing(ring) {
  return ring.map((point) => [round2(point[0]), round2(point[1])]);
}

function assertFeatureCollection(featureCollection) {
  if (!featureCollection || featureCollection.type !== 'FeatureCollection' ||
      !Array.isArray(featureCollection.features)) {
    throw new Error('Ожидается GeoJSON FeatureCollection');
  }
}

function normalizeFeature(feature) {
  const properties = feature && feature.properties;
  const geometry = feature && feature.geometry;
  const id = properties && typeof properties.iso_3166_2 === 'string'
    ? properties.iso_3166_2.trim()
    : '';

  if (!id) throw new Error('Не указан iso_3166_2');
  if (!ISO_3166_2_PATTERN.test(id)) {
    throw new Error(`Некорректный iso_3166_2: ${id}`);
  }

  const configuredName = NAME_OVERRIDES[id] || (properties && properties.name_ru);
  const name = typeof configuredName === 'string' ? configuredName.normalize('NFC').trim() : '';
  if (!name || !/[А-Яа-яЁё]/.test(name)) {
    throw new Error(`Не указано русское название для ${id}`);
  }

  if (!geometry || !['Polygon', 'MultiPolygon'].includes(geometry.type)) {
    throw new Error(`Геометрия ${id} должна быть Polygon или MultiPolygon`);
  }

  const polygons = geometry.type === 'Polygon'
    ? [geometry.coordinates]
    : geometry.coordinates;
  if (!Array.isArray(polygons) || !polygons.length) {
    throw new Error(`Геометрия ${id} не содержит полигонов`);
  }

  const rings = polygons.flatMap((polygon) => {
    if (!Array.isArray(polygon) || !polygon.length) {
      throw new Error(`Геометрия ${id} не содержит колец`);
    }
    return polygon.map((ring) => {
      if (!Array.isArray(ring) || ring.length < 4) {
        throw new Error(`Кольцо ${id} должно содержать не менее четырёх точек`);
      }
      return ring.map((coordinate) => {
        if (!Array.isArray(coordinate) || coordinate.length < 2 ||
            !Number.isFinite(coordinate[0]) || !Number.isFinite(coordinate[1])) {
          throw new Error(`Геометрия ${id} содержит некорректную координату`);
        }
        return [coordinate[0], coordinate[1]];
      });
    });
  });

  return { id, name, rings };
}

function ensureClosed(points) {
  const first = points[0];
  const last = points[points.length - 1];
  return first[0] === last[0] && first[1] === last[1]
    ? points.slice()
    : points.concat([[first[0], first[1]]]);
}

function uniqueVertices(ring) {
  const vertices = ring.slice(0, -1);
  return new Set(vertices.map((point) => `${point[0]},${point[1]}`)).size;
}

function pointDistanceToSegment(point, start, end) {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  if (dx === 0 && dy === 0) return Math.hypot(point[0] - start[0], point[1] - start[1]);
  const ratio = Math.max(0, Math.min(1, (
    (point[0] - start[0]) * dx + (point[1] - start[1]) * dy
  ) / (dx * dx + dy * dy)));
  return Math.hypot(point[0] - (start[0] + ratio * dx), point[1] - (start[1] + ratio * dy));
}

function simplifyOpen(points) {
  if (points.length <= 2) return points.slice();
  const start = points[0];
  const end = points[points.length - 1];
  let largestDistance = -1;
  let largestIndex = -1;

  for (let index = 1; index < points.length - 1; index += 1) {
    const distance = pointDistanceToSegment(points[index], start, end);
    if (distance > largestDistance) {
      largestDistance = distance;
      largestIndex = index;
    }
  }

  if (largestDistance <= SIMPLIFY_TOLERANCE) return [start, end];
  return simplifyOpen(points.slice(0, largestIndex + 1)).concat(
    simplifyOpen(points.slice(largestIndex)).slice(1)
  );
}

function simplifyRing(ring) {
  const openRing = ring.slice(0, -1);
  if (openRing.length < 3) return ring.slice();
  const start = openRing[0];
  let pivotIndex = 1;
  let pivotDistance = -1;
  for (let index = 1; index < openRing.length; index += 1) {
    const distance = Math.hypot(openRing[index][0] - start[0], openRing[index][1] - start[1]);
    if (distance > pivotDistance) {
      pivotDistance = distance;
      pivotIndex = index;
    }
  }
  const firstHalf = simplifyOpen(openRing.slice(0, pivotIndex + 1));
  const secondHalf = simplifyOpen(openRing.slice(pivotIndex).concat([[start[0], start[1]]]));
  const result = firstHalf.concat(secondHalf.slice(1, -1));
  return result.concat([[result[0][0], result[0][1]]]);
}

function signedArea(ring) {
  return ring.slice(0, -1).reduce((area, point, index) => {
    const next = ring[index + 1];
    return area + point[0] * next[1] - next[0] * point[1];
  }, 0) / 2;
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

function assertValidRing(ring, id) {
  if (ring.some((point) => !Number.isFinite(point[0]) || !Number.isFinite(point[1]))) {
    throw new Error(`Кольцо ${id} содержит нечисловые координаты`);
  }
  if (uniqueVertices(ring) < 3 || Math.abs(signedArea(ring)) < 1e-9) {
    throw new Error(`Кольцо ${id} имеет нулевую площадь`);
  }

  const edgeCount = ring.length - 1;
  for (let first = 0; first < edgeCount; first += 1) {
    for (let second = first + 1; second < edgeCount; second += 1) {
      if (second === first + 1 || (first === 0 && second === edgeCount - 1)) continue;
      if (segmentsIntersect(ring[first], ring[first + 1], ring[second], ring[second + 1])) {
        throw new Error(`Кольцо ${id} содержит самопересечение`);
      }
    }
  }
}

function pathForRings(rings) {
  return rings.map((ring) => {
    const commands = ring.map((point, index) => `${index === 0 ? 'M' : 'L'}${point[0]} ${point[1]}`);
    return `${commands.join('')}Z`;
  }).join('');
}

function buildRegionDataset(featureCollection, options = {}) {
  assertFeatureCollection(featureCollection);
  const sourceRegions = featureCollection.features
    .filter((feature) => feature && feature.properties && feature.properties.adm0_a3 === 'RUS')
    .filter((feature) => !EXCLUDED_IDS.has(feature.properties.iso_3166_2))
    .map(normalizeFeature);

  const ids = new Set();
  const names = new Set();
  sourceRegions.forEach((region) => {
    if (ids.has(region.id)) throw new Error(`Повторяющийся iso_3166_2: ${region.id}`);
    if (names.has(region.name)) throw new Error(`Повторяющееся русское название: ${region.name}`);
    ids.add(region.id);
    names.add(region.name);
  });

  const projectedRegions = sourceRegions.map((region) => ({
    ...region,
    rings: region.rings.map((ring) => ensureClosed(ring).map(albersRaw))
  }));
  let minRawX = Infinity;
  let maxRawX = -Infinity;
  let minRawY = Infinity;
  let maxRawY = -Infinity;
  projectedRegions.forEach((region) => {
    region.rings.forEach((ring) => {
      ring.forEach((point) => {
        minRawX = Math.min(minRawX, point[0]);
        maxRawX = Math.max(maxRawX, point[0]);
        minRawY = Math.min(minRawY, point[1]);
        maxRawY = Math.max(maxRawY, point[1]);
      });
    });
  });
  const rawWidth = maxRawX - minRawX;
  const rawHeight = maxRawY - minRawY;
  if (!Number.isFinite(rawWidth) || !Number.isFinite(rawHeight) || rawWidth <= 0 || rawHeight <= 0) {
    throw new Error('Невозможно рассчитать границы проекции');
  }
  const fitScale = Math.min(
    (VIEWBOX.width - VIEWBOX.margin * 2) / rawWidth,
    (VIEWBOX.height - VIEWBOX.margin * 2) / rawHeight
  );
  const offsetX = (VIEWBOX.width - rawWidth * fitScale) / 2;
  const offsetY = (VIEWBOX.height - rawHeight * fitScale) / 2;

  const regions = projectedRegions.map((region) => {
    const rings = region.rings.map((ring) => {
      const fitted = ring.map((point) => [
        offsetX + (point[0] - minRawX) * fitScale,
        VIEWBOX.height - offsetY - (point[1] - minRawY) * fitScale
      ]);
      assertValidRing(fitted, region.id);
      const roundedFitted = roundRing(fitted);
      const simplified = simplifyRing(fitted);
      if (uniqueVertices(simplified) >= 3) {
        try {
          assertValidRing(simplified, region.id);
          const roundedSimplified = roundRing(simplified);
          assertValidRing(roundedSimplified, region.id);
          return roundedSimplified;
        } catch (error) {
          // Preserve the already-validated fitted source ring below.
        }
      }
      assertValidRing(roundedFitted, region.id);
      return roundedFitted;
    });

    const points = rings.flat();
    const minX = round2(Math.min(...points.map((point) => point[0])));
    const minY = round2(Math.min(...points.map((point) => point[1])));
    const maxX = round2(Math.max(...points.map((point) => point[0])));
    const maxY = round2(Math.max(...points.map((point) => point[1])));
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
    return {
      id: region.id,
      name: region.name,
      path: pathForRings(rings),
      bbox: [minX, minY, maxX, maxY],
      focus: {
        x: round2((VIEWBOX.width / 2 - regionCenterX) * scale),
        y: round2((VIEWBOX.height / 2 - regionCenterY) * scale),
        scale: round2(scale)
      }
    };
  }).sort((left, right) => left.name.localeCompare(right.name, 'ru') || left.id.localeCompare(right.id));

  return {
    meta: {
      source: options.source || 'Natural Earth Admin-1',
      sourceVersion: options.sourceVersion || null,
      sourceSha256: options.sourceSha256 || null,
      projection: {
        name: 'Albers equal-area conic',
        centralMeridian: 105,
        latitudeOrigin: 0,
        standardParallels: [52, 64]
      },
      simplifyTolerance: SIMPLIFY_TOLERANCE,
      excludedIds: Array.from(EXCLUDED_IDS).sort(),
      nameOverrides: NAME_OVERRIDES,
      count: regions.length
    },
    regions
  };
}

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

function runCli(argv, constraints = DEFAULT_CLI_CONSTRAINTS) {
  if (argv.length !== 2) {
    throw new Error('Использование: node scripts/build-russia-regions.js <input.geojson> <output.js>');
  }
  const activeConstraints = Object.assign({}, DEFAULT_CLI_CONSTRAINTS, constraints);
  const inputPath = path.resolve(argv[0]);
  const outputPath = path.resolve(argv[1]);
  const input = fs.readFileSync(inputPath);
  const sourceSha256 = crypto.createHash('sha256').update(input).digest('hex');
  const payload = buildRegionDataset(JSON.parse(input.toString('utf8')), {
    source: 'Natural Earth',
    sourceVersion: '5.1.1',
    sourceSha256
  });
  const asset = renderAsset(payload);
  const generatedBytes = Buffer.byteLength(asset);

  if (sourceSha256 !== activeConstraints.expectedSourceSha256) {
    throw new Error(
      'SHA-256 invariant failed: expected ' +
      `${activeConstraints.expectedSourceSha256}, received ${sourceSha256}`
    );
  }
  if (payload.meta.count !== activeConstraints.expectedRegionCount) {
    throw new Error(
      'Region count invariant failed: expected ' +
      `${activeConstraints.expectedRegionCount}, received ${payload.meta.count}`
    );
  }
  if (generatedBytes > activeConstraints.maxGeneratedBytes) {
    throw new Error(
      'Generated byte budget invariant failed: maximum ' +
      `${activeConstraints.maxGeneratedBytes} bytes, received ${generatedBytes}`
    );
  }

  fs.writeFileSync(outputPath, asset, 'utf8');
  console.log(`Generated ${payload.meta.count} regions; ${generatedBytes} bytes; ${outputPath}`);
  console.log(`Source SHA-256: ${sourceSha256}`);
  console.log(`Exclusions: ${payload.meta.excludedIds.join(', ') || 'none'}`);
  console.log(`Overrides: ${Object.entries(payload.meta.nameOverrides).map(([id, name]) => `${id}=${name}`).join(', ') || 'none'}`);
}

if (require.main === module) {
  try {
    runCli(process.argv.slice(2));
  } catch (error) {
    process.exitCode = 1;
    console.error(`Error: ${error.message}`);
  }
}

module.exports = {
  VIEWBOX,
  SIMPLIFY_TOLERANCE,
  FOCUS_PADDING,
  NAME_OVERRIDES,
  EXCLUDED_IDS,
  ISO_3166_2_PATTERN,
  DEFAULT_CLI_CONSTRAINTS,
  radians,
  normalizedLongitudeDelta,
  albersRaw,
  buildRegionDataset,
  renderAsset,
  runCli
};
