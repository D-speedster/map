import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TSP_ANNOTATION_OPTIONS,
  TSP_GEOMETRY_OPTIONS,
  TSP_OVERVIEW_OPTIONS,
  validateAndBuildTspRequest,
} from '../src/lib/tsp-validation.js';

const samplePoints = [
  { lon: '51.3890', lat: '35.6892' },
  { lon: '51.4210', lat: '35.7329' },
  { lon: '51.4012', lat: '35.7011' },
];

const defaultOptions = {
  roundtrip: true,
  source: 'any',
  destination: 'any',
  steps: false,
  annotations: 'false',
  geometries: 'polyline',
  overview: 'simplified',
};

test('اعتبارسنجی هر هشت ترکیب roundtrip / source / destination', () => {
  const cases = [
    { roundtrip: true, source: 'first', destination: 'last', expected: true },
    { roundtrip: true, source: 'first', destination: 'any', expected: true },
    { roundtrip: true, source: 'any', destination: 'last', expected: true },
    { roundtrip: true, source: 'any', destination: 'any', expected: true },
    { roundtrip: false, source: 'first', destination: 'last', expected: true },
    { roundtrip: false, source: 'first', destination: 'any', expected: false },
    { roundtrip: false, source: 'any', destination: 'last', expected: false },
    { roundtrip: false, source: 'any', destination: 'any', expected: false },
  ];

  for (const c of cases) {
    const res = validateAndBuildTspRequest({
      ...defaultOptions,
      points: samplePoints,
      roundtrip: c.roundtrip,
      source: c.source,
      destination: c.destination,
    });
    assert.equal(
      res.isValid,
      c.expected,
      `Combination (${c.roundtrip}, ${c.source}, ${c.destination}) expected ${c.expected}`
    );
  }
});

test('حداقل تعداد نقاط و اعتبارسنجی مختصات', () => {
  assert.equal(
    validateAndBuildTspRequest({ ...defaultOptions, points: [samplePoints[0]] }).isValid,
    false
  );
  assert.equal(
    validateAndBuildTspRequest({
      ...defaultOptions,
      points: [
        { lon: -180, lat: -90 },
        { lon: 180, lat: 90 },
      ],
    }).isValid,
    true
  );
  assert.equal(
    validateAndBuildTspRequest({
      ...defaultOptions,
      points: [
        { lon: 181, lat: 35.68 },
        { lon: 51.4, lat: 35.7 },
      ],
    }).isValid,
    false
  );
  assert.equal(
    validateAndBuildTspRequest({
      ...defaultOptions,
      points: [
        { lon: 51.38, lat: -91 },
        { lon: 51.4, lat: 35.7 },
      ],
    }).isValid,
    false
  );
  assert.equal(
    validateAndBuildTspRequest({
      ...defaultOptions,
      points: [
        { lon: '', lat: 35.68 },
        { lon: 51.4, lat: null },
      ],
    }).isValid,
    false
  );
});

test('تمام مقادیر مجاز Query، انتقال صحیح false و ساخت URL و مختصات', () => {
  for (const annotation of TSP_ANNOTATION_OPTIONS) {
    for (const geometry of TSP_GEOMETRY_OPTIONS) {
      for (const overview of TSP_OVERVIEW_OPTIONS) {
        const res = validateAndBuildTspRequest({
          points: samplePoints,
          roundtrip: false,
          source: 'first',
          destination: 'last',
          steps: false,
          annotations: annotation,
          geometries: geometry,
          overview,
        });
        assert.equal(res.isValid, true);
        assert.ok(res.resolvedPath.startsWith('/vrp/tsp/v1/driving/51.389,35.6892;51.421,35.7329;51.4012,35.7011?'));
        assert.ok(res.resolvedPath.includes('roundtrip=false'));
        assert.ok(res.resolvedPath.includes('steps=false'));
        assert.ok(res.resolvedPath.includes(`annotations=${annotation}`));
        assert.ok(res.resolvedPath.includes(`geometries=${geometry}`));
        assert.ok(res.resolvedPath.includes(`overview=${overview}`));
      }
    }
  }

  // مقادیر نامعتبر Enum
  assert.equal(
    validateAndBuildTspRequest({ ...defaultOptions, points: samplePoints, annotations: 'true,nodes' })
      .isValid,
    false
  );
  assert.equal(
    validateAndBuildTspRequest({ ...defaultOptions, points: samplePoints, geometries: 'wkt' })
      .isValid,
    false
  );
  assert.equal(
    validateAndBuildTspRequest({ ...defaultOptions, points: samplePoints, overview: 'compact' })
      .isValid,
    false
  );
});

test('عدم افشای API Key در مسیر ساخته‌شده TSP', () => {
  const secretToken = 'SECRET_TSP_KEY_555';
  const res = validateAndBuildTspRequest({
    ...defaultOptions,
    points: samplePoints,
  });
  assert.equal(res.isValid, true);
  assert.equal(res.resolvedPath.includes(secretToken), false);
  assert.equal(res.resolvedPath.includes('x-api-key'), false);
});

test('TSP: پارامترهای اختیاری مطابق مستندات Map.ir پیش‌فرض می‌گیرند (نمونه‌ی مستندات)', async () => {
  const { validateAndBuildTspRequest } = await import('../src/lib/tsp-validation.js');
  const v = validateAndBuildTspRequest({
    points: [
      { lon: 51.389, lat: 35.6892 },
      { lon: 51.42, lat: 35.7 },
      { lon: 51.45, lat: 35.72 },
    ],
    roundtrip: true,
    source: 'first',
    geometries: 'geojson',
  });
  assert.equal(v.isValid, true, JSON.stringify(v.errors));
  assert.equal(
    v.resolvedPath,
    '/vrp/tsp/v1/driving/51.389,35.6892;51.42,35.7;51.45,35.72?roundtrip=true&source=first&destination=any&steps=false&annotations=false&geometries=geojson&overview=simplified'
  );
  // ترکیب ناممکن طبق جدول مستندات
  assert.equal(validateAndBuildTspRequest({ points: [{ lon: 51, lat: 35 }, { lon: 51.1, lat: 35.1 }], roundtrip: false }).isValid, false);
});
