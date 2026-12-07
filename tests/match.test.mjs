import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MATCH_ANNOTATION_PARTS,
  MATCH_GAPS_OPTIONS,
  MATCH_GEOMETRIES_OPTIONS,
  validateAndBuildMatchRequest,
} from '../src/lib/match-validation.js';

const samplePoints = [
  { lon: '51.422681', lat: '35.732485' },
  { lon: '51.421879', lat: '35.732455' },
  { lon: '51.420913', lat: '35.732405' },
];

test('نمونه تأییدشده Postman و حذف پارامترهای اختیاری انتخاب‌نشده', () => {
  const res = validateAndBuildMatchRequest({
    points: samplePoints,
    annotations: 'true',
    steps: 'true',
  });

  assert.equal(res.isValid, true);
  assert.equal(
    res.resolvedPath,
    '/routes/match/v1/driving/51.422681,35.732485;51.421879,35.732455;51.420913,35.732405?steps=true&annotations=true'
  );

  const minimal = validateAndBuildMatchRequest({
    points: samplePoints.slice(0, 2),
  });
  assert.equal(minimal.isValid, true);
  assert.equal(
    minimal.resolvedPath,
    '/routes/match/v1/driving/51.422681,35.732485;51.421879,35.732455'
  );
});

test('اعتبارسنجی مختصات و حداقل دو نقطه', () => {
  assert.equal(
    validateAndBuildMatchRequest({ points: [{ lon: 51.42, lat: 35.73 }] }).isValid,
    false
  );
  assert.equal(
    validateAndBuildMatchRequest({
      points: [
        { lon: 181, lat: 35.73 },
        { lon: 51.42, lat: 35.73 },
      ],
    }).isValid,
    false
  );
  assert.equal(
    validateAndBuildMatchRequest({
      points: [
        { lon: 51.42, lat: -91 },
        { lon: 51.42, lat: 35.73 },
      ],
    }).isValid,
    false
  );
  assert.equal(
    validateAndBuildMatchRequest({
      points: [
        { lon: '', lat: 35.73 },
        { lon: 51.42, lat: null },
      ],
    }).isValid,
    false
  );
});

test('اعتبارسنجی timestamps: تعداد برابر، integer و یکنواخت افزایشی', () => {
  const valid = validateAndBuildMatchRequest({
    points: samplePoints,
    timestamps: '1700000000;1700000010;1700000010',
  });
  assert.equal(valid.isValid, true);
  assert.ok(valid.resolvedPath.includes('timestamps=1700000000%3B1700000010%3B1700000010'));

  // تعداد نابرابر
  assert.equal(
    validateAndBuildMatchRequest({
      points: samplePoints,
      timestamps: '1700000000;1700000010',
    }).isValid,
    false
  );

  // نزولی
  assert.equal(
    validateAndBuildMatchRequest({
      points: samplePoints,
      timestamps: '1700000020;1700000010;1700000030',
    }).isValid,
    false
  );

  // غیرصحیح (اعشاری)
  assert.equal(
    validateAndBuildMatchRequest({
      points: samplePoints,
      timestamps: '1700000000.5;1700000010;1700000020',
    }).isValid,
    false
  );
});

test('اعتبارسنجی radiuses: تعداد برابر و اعداد غیرمنفی', () => {
  const valid = validateAndBuildMatchRequest({
    points: samplePoints,
    radiuses: '0;5.5;10',
  });
  assert.equal(valid.isValid, true);
  assert.ok(valid.resolvedPath.includes('radiuses=0%3B5.5%3B10'));

  assert.equal(
    validateAndBuildMatchRequest({
      points: samplePoints,
      radiuses: '5;10',
    }).isValid,
    false
  );

  assert.equal(
    validateAndBuildMatchRequest({
      points: samplePoints,
      radiuses: '5;-1;10',
    }).isValid,
    false
  );
});

test('اعتبارسنجی waypoints: اندیس‌های معتبر نقاط', () => {
  const valid = validateAndBuildMatchRequest({
    points: samplePoints,
    waypoints: '0;2',
  });
  assert.equal(valid.isValid, true);
  assert.ok(valid.resolvedPath.includes('waypoints=0%3B2'));

  // اندیس خارج از بازه
  assert.equal(
    validateAndBuildMatchRequest({
      points: samplePoints,
      waypoints: '0;3',
    }).isValid,
    false
  );

  // تکراری
  assert.equal(
    validateAndBuildMatchRequest({
      points: samplePoints,
      waypoints: '0;0',
    }).isValid,
    false
  );
});

test('تمام مقادیر مجاز پارامترهای اختیاری و رد مقادیر نامعتبر', () => {
  for (const geom of MATCH_GEOMETRIES_OPTIONS) {
    for (const gap of MATCH_GAPS_OPTIONS) {
      const res = validateAndBuildMatchRequest({
        points: samplePoints,
        steps: false,
        tidy: false,
        geometries: geom,
        gaps: gap,
        annotations: MATCH_ANNOTATION_PARTS.join(','),
      });
      assert.equal(res.isValid, true);
      assert.ok(res.resolvedPath.includes('steps=false'));
      assert.ok(res.resolvedPath.includes('tidy=false'));
      assert.ok(res.resolvedPath.includes(`geometries=${geom}`));
      assert.ok(res.resolvedPath.includes(`gaps=${gap}`));
    }
  }

  assert.equal(
    validateAndBuildMatchRequest({
      points: samplePoints,
      annotations: 'true,nodes',
    }).isValid,
    false
  );
});

test('عدم افشای API Key در مسیر ساخته‌شده برای Map.ir', () => {
  const secretToken = 'SECRET_MATCH_KEY_999';
  const res = validateAndBuildMatchRequest({
    points: samplePoints,
    steps: true,
    annotations: 'nodes,distance',
  });
  assert.equal(res.isValid, true);
  assert.equal(res.resolvedPath.includes(secretToken), false);
  assert.equal(res.resolvedPath.includes('x-api-key'), false);
});
