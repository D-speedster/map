import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isGeofenceNotFoundResponse,
  validateAndBuildGeofenceBoundariesRequest,
  validateGeoJsonForGeofence,
} from '../src/lib/geofence-validation.js';
import { validateAndBuildCvrpPayload } from '../src/lib/cvrp-validation.js';
import { validateAndBuildDistanceMatrixRequest } from '../src/lib/distance-matrix-validation.js';
import { validateAndBuildPlacesRequest } from '../src/lib/places-validation.js';
import { PLACES_SUBCATEGORY_SET } from '../src/data/placesTypes.js';

const closedRing = [
  [51.35, 35.68],
  [51.40, 35.68],
  [51.40, 35.72],
  [51.35, 35.72],
  [51.35, 35.68],
];

const openRing = [
  [51.35, 35.68],
  [51.40, 35.68],
  [51.40, 35.72],
  [51.35, 35.72],
];

test('Polygon: حلقه بسته معتبر پذیرفته می‌شود', () => {
  const res = validateGeoJsonForGeofence({
    type: 'Polygon',
    coordinates: [closedRing],
  });
  assert.equal(res.isValid, true);
});

test('Polygon: حلقه باز رد می‌شود', () => {
  const res = validateGeoJsonForGeofence({
    type: 'Polygon',
    coordinates: [openRing],
  });
  assert.equal(res.isValid, false);
});

test('MultiPolygon: حلقه بسته پذیرفته و حلقه باز رد می‌شود', () => {
  const validMulti = validateGeoJsonForGeofence({
    type: 'MultiPolygon',
    coordinates: [[closedRing], [closedRing]],
  });
  assert.equal(validMulti.isValid, true);

  const invalidMulti = validateGeoJsonForGeofence({
    type: 'MultiPolygon',
    coordinates: [[closedRing], [openRing]],
  });
  assert.equal(invalidMulti.isValid, false);
});

test('Feature و FeatureCollection: حلقه باز در Feature رد می‌شود', () => {
  const validFc = validateGeoJsonForGeofence({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: [closedRing] },
      },
    ],
  });
  assert.equal(validFc.isValid, true);

  const invalidFc = validateGeoJsonForGeofence({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: [openRing] },
      },
    ],
  });
  assert.equal(invalidFc.isValid, false);
});

test('مختصات عددی معتبر و مرزی پذیرفته می‌شوند', () => {
  const res = validateGeoJsonForGeofence({
    type: 'Polygon',
    coordinates: [
      [
        [-180, -90],
        [180, -90],
        [180, 90],
        [-180, 90],
        [-180, -90],
      ],
    ],
  });
  assert.equal(res.isValid, true);
});

test('مختصات غیرعددی (رشته عددی، null، boolean، آرایه، NaN و Infinity) رد می‌شوند', () => {
  const invalidCoords = [
    ['51.35', 35.68],
    [null, 35.68],
    [true, 35.68],
    [false, 35.68],
    [[51.35], 35.68],
    ['', 35.68],
    [NaN, 35.68],
    [Infinity, 35.68],
    [51.35, -Infinity],
    [181, 35.68],
    [51.35, 91],
  ];

  for (const badPoint of invalidCoords) {
    const res = validateGeoJsonForGeofence({
      type: 'Polygon',
      coordinates: [
        [badPoint, [51.4, 35.68], [51.4, 35.72], badPoint],
      ],
    });
    assert.equal(res.isValid, false, `Expected invalid for ${JSON.stringify(badPoint)}`);
  }
});

test('تشخیص NotFound واقعی boundaries در برابر 404 غیرمرتبط', () => {
  assert.equal(isGeofenceNotFoundResponse(404, { code: 'NotFound' }), true);
  assert.equal(isGeofenceNotFoundResponse(404, { status: 'NotFound' }), true);
  assert.equal(isGeofenceNotFoundResponse(404, { message: 'NotFound' }), true);

  assert.equal(isGeofenceNotFoundResponse(404, null), false);
  assert.equal(isGeofenceNotFoundResponse(404, { rawText: '<html>404</html>' }), false);
  assert.equal(isGeofenceNotFoundResponse(404, { error: 'Route not found' }), false);
  assert.equal(isGeofenceNotFoundResponse(404, []), false);
  assert.equal(isGeofenceNotFoundResponse(200, { code: 'NotFound' }), false);
  assert.equal(isGeofenceNotFoundResponse(500, { message: 'NotFound' }), false);
});

test('ساخت درخواست boundaries برای lat و lon معتبر', () => {
  const res = validateAndBuildGeofenceBoundariesRequest({ lat: '35.6892', lon: '51.3890' });
  assert.equal(res.isValid, true);
  assert.equal(res.resolvedPath, '/geofence/boundaries/?lat=35.6892&lon=51.389');
});

test('رگرسیون سرویس‌های قبلی: CVRP، Distance Matrix و Places', () => {
  const cvrp = validateAndBuildCvrpPayload({
    vehicle_types: [{ type_id: 'van', capacity: [10] }],
    vehicles: [
      {
        vehicle_id: 'v1',
        type_id: 'van',
        earliest_start: '08:00:00',
        latest_end: '18:00:00',
        return_to_depot: true,
        start_address: { location_id: 'depot', type: 'depot', coordinates: [51.389, 35.6892] },
      },
    ],
    services: [
      {
        id: 's1',
        name: 'Order 1',
        duration: 300,
        size: [2],
        address: { location_id: 'c1', type: 'customer', coordinates: [51.4, 35.7] },
      },
    ],
  });
  assert.equal(cvrp.isValid, true);

  const dm = validateAndBuildDistanceMatrixRequest({
    origins: [{ id: 'o1', lat: 35.6892, lon: 51.389 }],
    destinations: [{ id: 'd1', lat: 35.7, lon: 51.4 }],
    sorted: true,
    filterType: 'distance',
  });
  assert.equal(dm.isValid, true);
  assert.ok(dm.resolvedPath.startsWith('/distancematrix?'));

  const [sampleSubcategory] = PLACES_SUBCATEGORY_SET;
  const places = validateAndBuildPlacesRequest({
    modeId: 'air-nearest',
    lat: 35.6892,
    lon: 51.389,
    subcategory: sampleSubcategory,
  });
  assert.equal(places.isValid, true);
  assert.ok(places.resolvedPath.startsWith('/places/air-nearest?'));
});
