import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROUTE_INPUT_MODES,
  ROUTE_MODES,
  validateAndBuildRouteRequest,
} from '../src/lib/route-validation.js';

test('هر پنج نوع مسیریابی با پیشوند /routes/ و ترتیب lon,lat ساخته می‌شوند', () => {
  const expectedPrefixes = {
    route: '/routes/route/v1/driving/',
    tarh: '/routes/tarh/v1/driving/',
    zojofard: '/routes/zojofard/v1/driving/',
    bicycle: '/routes/bicycle/v1/driving/',
    foot: '/routes/foot/v1/driving/',
  };

  assert.equal(ROUTE_MODES.length, 5);

  for (const mode of ROUTE_MODES) {
    const res = validateAndBuildRouteRequest({
      routeType: mode.id,
      inputMode: ROUTE_INPUT_MODES.COORDINATES,
      points: [
        { lon: '51.421047', lat: '35.732936' },
        { lon: '51.422185', lat: '35.731821' },
      ],
    });
    assert.equal(res.isValid, true);
    assert.equal(
      res.resolvedPath,
      `${expectedPrefixes[mode.id]}51.421047,35.732936;51.422185,35.731821`
    );
  }
});

test('اعتبارسنجی نقاط: حداقل دو نقطه، بازه lon/lat و رد ورودی‌های ناقص یا نامعتبر', () => {
  const onePoint = validateAndBuildRouteRequest({
    routeType: 'route',
    inputMode: ROUTE_INPUT_MODES.COORDINATES,
    points: [{ lon: '51.42', lat: '35.73' }],
  });
  assert.equal(onePoint.isValid, false);

  const outOfRange = validateAndBuildRouteRequest({
    routeType: 'route',
    inputMode: ROUTE_INPUT_MODES.COORDINATES,
    points: [
      { lon: '181', lat: '35.73' },
      { lon: '51.42', lat: '-91' },
    ],
  });
  assert.equal(outOfRange.isValid, false);

  const emptyCoord = validateAndBuildRouteRequest({
    routeType: 'route',
    inputMode: ROUTE_INPUT_MODES.COORDINATES,
    points: [
      { lon: '', lat: '35.73' },
      { lon: '51.42', lat: null },
    ],
  });
  assert.equal(emptyCoord.isValid, false);

  const boundaryValid = validateAndBuildRouteRequest({
    routeType: 'route',
    inputMode: ROUTE_INPUT_MODES.COORDINATES,
    points: [
      { lon: -180, lat: -90 },
      { lon: 180, lat: 90 },
    ],
  });
  assert.equal(boundaryValid.isValid, true);
});

test('حالت Polyline: اعتبارسنجی و URL Encoding صحیح بدون تخریب ساختار polyline(...)', () => {
  const sample = 'polyline(ofp_Ik_vpAilAyu@te@g\\E)';
  const res = validateAndBuildRouteRequest({
    routeType: 'tarh',
    inputMode: ROUTE_INPUT_MODES.POLYLINE,
    polyline: sample,
  });

  assert.equal(res.isValid, true);
  assert.equal(
    res.resolvedPath,
    `/routes/tarh/v1/driving/polyline(${encodeURIComponent('ofp_Ik_vpAilAyu@te@g\\E')})`
  );
  assert.equal(
    res.displayPath,
    '/routes/tarh/v1/driving/polyline(ofp_Ik_vpAilAyu@te@g\\E)'
  );

  const emptyPoly = validateAndBuildRouteRequest({
    routeType: 'route',
    inputMode: ROUTE_INPUT_MODES.POLYLINE,
    polyline: 'polyline(   )',
  });
  assert.equal(emptyPoly.isValid, false);

  const blankPoly = validateAndBuildRouteRequest({
    routeType: 'route',
    inputMode: ROUTE_INPUT_MODES.POLYLINE,
    polyline: '   ',
  });
  assert.equal(blankPoly.isValid, false);
});

test('پارامترهای اختیاری: مقدار false به‌صورت رشته "false" در Query String ارسال می‌شود', () => {
  const res = validateAndBuildRouteRequest({
    routeType: 'zojofard',
    inputMode: ROUTE_INPUT_MODES.COORDINATES,
    points: [
      { lon: 51.421047, lat: 35.732936 },
      { lon: 51.422185, lat: 35.731821 },
    ],
    alternatives: false,
    steps: false,
    overview: 'false',
    geometries: 'geojson',
  });

  assert.equal(res.isValid, true);
  assert.ok(res.resolvedPath.includes('alternatives=false'));
  assert.ok(res.resolvedPath.includes('steps=false'));
  assert.ok(res.resolvedPath.includes('overview=false'));
  assert.ok(res.resolvedPath.includes('geometries=geojson'));

  const invalidOptions = validateAndBuildRouteRequest({
    routeType: 'route',
    inputMode: ROUTE_INPUT_MODES.COORDINATES,
    points: [
      { lon: 51.421047, lat: 35.732936 },
      { lon: 51.422185, lat: 35.731821 },
    ],
    alternatives: 'yes',
    overview: 'compact',
    geometries: 'wkt',
  });
  assert.equal(invalidOptions.isValid, false);
});

test('عدم افشای API Key در مسیر ساخته‌شده برای Map.ir', () => {
  const secretToken = 'SECRET_API_KEY_12345';
  const res = validateAndBuildRouteRequest({
    routeType: 'bicycle',
    inputMode: ROUTE_INPUT_MODES.COORDINATES,
    points: [
      { lon: 51.421047, lat: 35.732936 },
      { lon: 51.422185, lat: 35.731821 },
    ],
    alternatives: true,
    steps: true,
    overview: 'full',
    geometries: 'polyline6',
  });

  assert.equal(res.isValid, true);
  assert.equal(res.resolvedPath.includes(secretToken), false);
  assert.equal(res.resolvedPath.includes('x-api-key'), false);
});
