'use client';

import { useEffect, useState } from 'react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { SERVICE_STATUS_META, SERVICE_TEST_STATUS } from '@/data/mapServices';
import { getTileMethodConfig } from '@/lib/tile-validation';
import { getReverseModeConfig } from '@/lib/reverse-validation';
import { getTourAreaModeConfig } from '@/lib/tour-area-validation';
import { getPlacesModeConfig } from '@/lib/places-validation';
import { getGeofenceModeConfig } from '@/lib/geofence-validation';
import { getRouteModeConfig } from '@/lib/route-validation';
import { getGoogleTileLayerConfig } from '@/lib/google-tiles-validation';
import SearchServiceForm from './SearchServiceForm';
import TileServiceForm from './TileServiceForm';
import EtaServiceForm from './EtaServiceForm';
import ReverseServiceForm from './ReverseServiceForm';
import ReversePlaqueServiceForm from './ReversePlaqueServiceForm';
import TourAreaServiceForm from './TourAreaServiceForm';
import PlacesServiceForm from './PlacesServiceForm';
import StaticMapServiceForm from './StaticMapServiceForm';
import DistanceMatrixServiceForm from './DistanceMatrixServiceForm';
import TspServiceForm from './TspServiceForm';
import CvrpServiceForm from './CvrpServiceForm';
import GeofenceServiceForm from './GeofenceServiceForm';
import RouteServiceForm from './RouteServiceForm';
import MatchServiceForm from './MatchServiceForm';
import GoogleTilesServiceForm from './GoogleTilesServiceForm';
import StaticMapViewer from './StaticMapViewer';
import GoogleTilesViewer from './GoogleTilesViewer';
import ResponseViewer from './ResponseViewer';

export default function ServiceTestPanel({ service, status, token, onStatusChange, onClose }) {
  const [loading, setLoading] = useState(false);
  const [responseData, setResponseData] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [tileMethod, setTileMethod] = useState(() => getTileMethodConfig('raster-tms'));
  const [reverseMode, setReverseMode] = useState(() => getReverseModeConfig('full'));
  const [tourAreaMode, setTourAreaMode] = useState(() => getTourAreaModeConfig('tour-geom'));
  const [placesMode, setPlacesMode] = useState(() => getPlacesModeConfig('air-nearest'));
  const [geofenceMode, setGeofenceMode] = useState(() => getGeofenceModeConfig('stages'));
  const [routeMode, setRouteMode] = useState(() => getRouteModeConfig('route'));
  const [googleTileLayer, setGoogleTileLayer] = useState(() => getGoogleTileLayerConfig('street'));
  const [staticMapResult, setStaticMapResult] = useState(null);
  const [googleTileResult, setGoogleTileResult] = useState(null);

  useEffect(() => {
    const objectUrl = staticMapResult?.objectUrl;
    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [staticMapResult?.objectUrl]);

  useEffect(() => {
    const objectUrl = googleTileResult?.objectUrl;
    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [googleTileResult?.objectUrl]);

  useEffect(() => {
    setResponseData(null);
    setStaticMapResult(null);
    setGoogleTileResult(null);
    setErrorMessage('');
    setLoading(false);
    setTileMethod(getTileMethodConfig('raster-tms'));
    setReverseMode(getReverseModeConfig('full'));
    setTourAreaMode(getTourAreaModeConfig('tour-geom'));
    setPlacesMode(getPlacesModeConfig('air-nearest'));
    setGeofenceMode(getGeofenceModeConfig('stages'));
    setRouteMode(getRouteModeConfig('route'));
    setGoogleTileLayer(getGoogleTileLayerConfig('street'));
  }, [service?.id]);

  if (!service) return null;

  const isSearchService = service.id === 'search' && service.isImplemented;
  const isTileService = service.id === 'tile' && service.isImplemented;
  const isEtaService = service.id === 'eta' && service.isImplemented;
  const isReverseService = service.id === 'reverse' && service.isImplemented;
  const isReversePlaqueService = service.id === 'reverse-with-plaque' && service.isImplemented;
  const isTourAreaService = service.id === 'tour-area' && service.isImplemented;
  const isPlacesService = service.id === 'places' && service.isImplemented;
  const isStaticMapService = service.id === 'static-map' && service.isImplemented;
  const isDistanceMatrixService = service.id === 'distance-matrix' && service.isImplemented;
  const isTspService = service.id === 'tsp' && service.isImplemented;
  const isCvrpService = service.id === 'cvrp' && service.isImplemented;
  const isGeofenceService = service.id === 'geofence' && service.isImplemented;
  const isRouteService = service.id === 'route' && service.isImplemented;
  const isMatchService = service.id === 'match' && service.isImplemented;
  const isGoogleTilesService = service.id === 'google-maps-tiles' && service.isImplemented;
  const isImplementedService =
    isSearchService ||
    isTileService ||
    isEtaService ||
    isReverseService ||
    isReversePlaqueService ||
    isTourAreaService ||
    isPlacesService ||
    isStaticMapService ||
    isDistanceMatrixService ||
    isTspService ||
    isCvrpService ||
    isGeofenceService ||
    isRouteService ||
    isMatchService ||
    isGoogleTilesService;
  const statusMeta = SERVICE_STATUS_META[status] || SERVICE_STATUS_META[SERVICE_TEST_STATUS.UNTESTED];

  const displayedMethod = isGeofenceService
    ? geofenceMode?.method || service.method
    : service.method;

  const displayedEndpoint = isTileService
    ? tileMethod?.template || service.endpoint
    : isReverseService
    ? reverseMode?.endpoint || service.endpoint
    : isTourAreaService
    ? tourAreaMode?.template || service.endpoint
    : isPlacesService
    ? placesMode?.endpoint || service.endpoint
    : isGeofenceService
    ? geofenceMode?.endpoint || service.endpoint
    : isRouteService
    ? routeMode?.endpointTemplate || service.endpoint
    : isGoogleTilesService
    ? googleTileLayer?.template || service.endpoint
    : service.endpoint;

  const sendGoogleTileRequest = async (params) => {
    if (!token || !token.trim()) {
      setErrorMessage('توکن API خالی است. لطفاً ابتدا توکن معتبر وارد کنید.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    setGoogleTileResult(null);

    const startedAt = Date.now();
    const layerConfig = getGoogleTileLayerConfig(params.layerId);
    try {
      const res = await fetch('/api/map-services/google-maps-tiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, params }),
      });

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const rawDurationHeader = res.headers.get('x-response-time-ms');
      const parsedDurationHeader =
        rawDurationHeader !== null && rawDurationHeader.trim() !== ''
          ? Number(rawDurationHeader)
          : NaN;
      let durationMs = Number.isFinite(parsedDurationHeader)
        ? parsedDurationHeader
        : Date.now() - startedAt;

      if (res.ok && contentType.includes('image/png')) {
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        setGoogleTileResult({
          ok: true,
          status: res.status,
          durationMs,
          objectUrl,
          layerId: params.layerId,
          layerLabel: layerConfig?.faLabel || params.layerId,
          z: Number(params.z),
          x: Number(params.x),
          y: Number(params.y),
          byteLength: blob.size,
        });
        onStatusChange?.(service.id, SERVICE_TEST_STATUS.SUCCESS);
        return;
      }

      let errorMsg = `درخواست با کد وضعیت ${res.status} ناموفق بود.`;
      try {
        const json = await res.json();
        if (json?.message) errorMsg = json.message;
        if (typeof json?.data?.durationMs === 'number' && Number.isFinite(json.data.durationMs)) {
          durationMs = json.data.durationMs;
        }
      } catch {
        // پاسخ خطا غیر JSON است
      }

      setGoogleTileResult({
        ok: false,
        status: res.status,
        durationMs,
        objectUrl: null,
        layerId: params.layerId,
        layerLabel: layerConfig?.faLabel || params.layerId,
        z: Number(params.z),
        x: Number(params.x),
        y: Number(params.y),
      });
      setErrorMessage(errorMsg);
      onStatusChange?.(service.id, SERVICE_TEST_STATUS.FAILED);
    } catch {
      setGoogleTileResult({
        ok: false,
        status: 502,
        durationMs: Date.now() - startedAt,
        objectUrl: null,
        layerId: params.layerId,
        layerLabel: layerConfig?.faLabel || params.layerId,
        z: Number(params.z),
        x: Number(params.x),
        y: Number(params.y),
      });
      setErrorMessage('خطا در ارتباط با سرور پنل مدیریت.');
      onStatusChange?.(service.id, SERVICE_TEST_STATUS.FAILED);
    } finally {
      setLoading(false);
    }
  };

  const sendStaticMapRequest = async (params) => {
    if (!token || !token.trim()) {
      setErrorMessage('توکن API خالی است. لطفاً ابتدا توکن معتبر وارد کنید.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    setStaticMapResult(null);

    const startedAt = Date.now();
    try {
      const res = await fetch('/api/map-services/static-map', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, params }),
      });

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const rawDurationHeader = res.headers.get('x-response-time-ms');
      const parsedDurationHeader =
        rawDurationHeader !== null && rawDurationHeader.trim() !== ''
          ? Number(rawDurationHeader)
          : NaN;
      let durationMs = Number.isFinite(parsedDurationHeader)
        ? parsedDurationHeader
        : Date.now() - startedAt;

      if (res.ok && contentType.startsWith('image/')) {
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        setStaticMapResult({
          ok: true,
          status: res.status,
          durationMs,
          objectUrl,
          width: Number(params.width),
          height: Number(params.height),
          byteLength: blob.size,
        });
        onStatusChange?.(service.id, SERVICE_TEST_STATUS.SUCCESS);
        return;
      }

      let errorMsg = `درخواست با کد وضعیت ${res.status} ناموفق بود.`;
      try {
        const json = await res.json();
        if (json?.message) errorMsg = json.message;
        if (typeof json?.data?.durationMs === 'number' && Number.isFinite(json.data.durationMs)) {
          durationMs = json.data.durationMs;
        }
      } catch {
        // پاسخ خطا غیر JSON است
      }

      setStaticMapResult({
        ok: false,
        status: res.status,
        durationMs,
        objectUrl: null,
      });
      setErrorMessage(errorMsg);
      onStatusChange?.(service.id, SERVICE_TEST_STATUS.FAILED);
    } catch {
      setStaticMapResult({
        ok: false,
        status: 502,
        durationMs: Date.now() - startedAt,
        objectUrl: null,
      });
      setErrorMessage('خطا در ارتباط با سرور پنل مدیریت.');
      onStatusChange?.(service.id, SERVICE_TEST_STATUS.FAILED);
    } finally {
      setLoading(false);
    }
  };

  const sendMultipartProxyRequest = async (apiPath, file) => {
    if (!token || !token.trim()) {
      setErrorMessage('توکن API خالی است. لطفاً ابتدا توکن معتبر وارد کنید.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    setResponseData(null);

    try {
      const formData = new FormData();
      formData.append('token', token);
      formData.append('polygons', file, file.name || 'polygons.geojson');

      const res = await fetch(apiPath, {
        method: 'POST',
        body: formData,
      });

      const json = await res.json();
      const payloadData = json?.data && Object.keys(json.data).length > 0 ? json.data : null;

      if (payloadData) {
        setResponseData(payloadData);
      } else {
        setResponseData({
          ok: false,
          status: res.status,
          durationMs: null,
          headers: {},
          responseKind: 'json',
          body: json,
        });
      }

      if (!json.success) {
        setErrorMessage(json.message || 'درخواست با خطا مواجه شد.');
        onStatusChange?.(service.id, SERVICE_TEST_STATUS.FAILED);
      } else {
        onStatusChange?.(service.id, SERVICE_TEST_STATUS.SUCCESS);
      }
    } catch {
      setErrorMessage('خطا در ارتباط با سرور پنل مدیریت.');
      onStatusChange?.(service.id, SERVICE_TEST_STATUS.FAILED);
    } finally {
      setLoading(false);
    }
  };

  const sendProxyRequest = async (apiPath, params) => {
    if (!token || !token.trim()) {
      setErrorMessage('توکن API خالی است. لطفاً ابتدا توکن معتبر وارد کنید.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    setResponseData(null);

    try {
      const res = await fetch(apiPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, params }),
      });

      const json = await res.json();
      const payloadData = json?.data && Object.keys(json.data).length > 0 ? json.data : null;

      if (payloadData) {
        setResponseData(payloadData);
      } else {
        setResponseData({
          ok: false,
          status: res.status,
          durationMs: null,
          headers: {},
          responseKind: 'json',
          body: json,
        });
      }

      if (!json.success) {
        setErrorMessage(json.message || 'درخواست با خطا مواجه شد.');
        onStatusChange?.(service.id, SERVICE_TEST_STATUS.FAILED);
      } else {
        onStatusChange?.(service.id, SERVICE_TEST_STATUS.SUCCESS);
      }
    } catch {
      setErrorMessage('خطا در ارتباط با سرور پنل مدیریت.');
      onStatusChange?.(service.id, SERVICE_TEST_STATUS.FAILED);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="service-test-panel"
      className="bg-white rounded-2xl shadow-sm border border-brand-600/20 overflow-hidden"
    >
      {/* Panel Header */}
      <div className="bg-plum-900 text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-semibold">
                محیط تست سرویس: {service.faName}
              </h3>
              <span className="text-xs font-mono bg-white/15 px-2 py-0.5 rounded-md" dir="ltr">
                {service.enName}
              </span>
            </div>
            <p className="text-xs text-white/75 mt-1">{service.description}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          <span className="text-xs bg-white/15 px-2.5 py-1 rounded-full">
            وضعیت: {statusMeta.label}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            بستن محیط تست
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Request Configuration Column */}
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-slate-900">تنظیمات درخواست (Request)</h4>
            {isImplementedService ? (
              <Badge variant="success">آماده ارسال</Badge>
            ) : (
              <Badge variant="info">در انتظار مستندات</Badge>
            )}
          </div>

          {/* Method & Endpoint */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-xs font-medium text-slate-500 w-20 shrink-0">Method:</span>
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-mono ${
                  service.method
                    ? 'bg-brand-600 text-white font-semibold'
                    : 'bg-slate-200/80 text-slate-600'
                }`}
                dir="ltr"
              >
                {displayedMethod || 'UNDEFINED (Pending Docs)'}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-xs font-medium text-slate-500 w-20 shrink-0">Endpoint:</span>
              <div
                className={`flex-1 px-3 py-1.5 rounded-md bg-white border border-slate-200 text-xs font-mono truncate ${
                  displayedEndpoint ? 'text-slate-800' : 'text-slate-500'
                }`}
                dir="ltr"
                title={displayedEndpoint || undefined}
              >
                {displayedEndpoint || 'در انتظار ارائه مستندات رسمی سرویس...'}
              </div>
            </div>
          </div>

          {isSearchService ? (
            <SearchServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onSubmit={(params) => sendProxyRequest('/api/map-services/search', params)}
            />
          ) : isTileService ? (
            <TileServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onMethodChange={method => {
                if (method.id !== tileMethod?.id) {
                  setTileMethod(method);
                  setResponseData(null);
                  setErrorMessage('');
                }
              }}
              onSubmit={(params) => sendProxyRequest('/api/map-services/tile', params)}
            />
          ) : isEtaService ? (
            <EtaServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onSubmit={(params) => sendProxyRequest('/api/map-services/eta', params)}
            />
          ) : isReverseService ? (
            <ReverseServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onModeChange={setReverseMode}
              onSubmit={(params) => sendProxyRequest('/api/map-services/reverse', params)}
            />
          ) : isReversePlaqueService ? (
            <ReversePlaqueServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onSubmit={(params) => sendProxyRequest('/api/map-services/reverse-plaque', params)}
            />
          ) : isTourAreaService ? (
            <TourAreaServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onModeChange={setTourAreaMode}
              onSubmit={(params) => sendProxyRequest('/api/map-services/tour-area', params)}
            />
          ) : isPlacesService ? (
            <PlacesServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onModeChange={setPlacesMode}
              onSubmit={(params) => sendProxyRequest('/api/map-services/places', params)}
            />
          ) : isStaticMapService ? (
            <StaticMapServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onInputsChange={() => {
                if (staticMapResult) setStaticMapResult(null);
                if (errorMessage) setErrorMessage('');
              }}
              onSubmit={sendStaticMapRequest}
            />
          ) : isDistanceMatrixService ? (
            <DistanceMatrixServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onSubmit={(params) => sendProxyRequest('/api/map-services/distance-matrix', params)}
            />
          ) : isTspService ? (
            <TspServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onSubmit={(params) => sendProxyRequest('/api/map-services/tsp', params)}
            />
          ) : isCvrpService ? (
            <CvrpServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onSubmit={(params) => sendProxyRequest('/api/map-services/cvrp', params)}
            />
          ) : isGeofenceService ? (
            <GeofenceServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onModeChange={(nextMode) => {
                setGeofenceMode(nextMode);
                setResponseData(null);
                setErrorMessage('');
              }}
              onUploadSubmit={(file) =>
                sendMultipartProxyRequest('/api/map-services/geofence/stages', file)
              }
              onBoundariesSubmit={(params) =>
                sendProxyRequest('/api/map-services/geofence/boundaries', params)
              }
            />
          ) : isRouteService ? (
            <RouteServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onModeChange={setRouteMode}
              onSubmit={(params) => sendProxyRequest('/api/map-services/route', params)}
            />
          ) : isMatchService ? (
            <MatchServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onSubmit={(params) => sendProxyRequest('/api/map-services/match', params)}
            />
          ) : isGoogleTilesService ? (
            <GoogleTilesServiceForm
              loading={loading}
              hasToken={Boolean(token && token.trim())}
              onLayerChange={setGoogleTileLayer}
              onSubmit={sendGoogleTileRequest}
            />
          ) : (
            <>
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-brand-600/10 text-brand-700 flex items-center justify-center shrink-0">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                    </svg>
                  </div>
                  <div>
                    <h5 className="text-sm font-semibold text-slate-800">پارامترهای ورودی سرویس</h5>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      فرم پارامترهای اختصاصی سرویس <span className="font-semibold text-slate-700">{service.enName}</span> پس از دریافت مستندات رسمی در این بخش قرار خواهد گرفت.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <Button type="button" disabled className="w-full sm:w-auto">
                  ارسال درخواست
                </Button>
                <span className="text-xs text-slate-500">
                  دکمه ارسال تا زمان ثبت Endpoint و مستندات غیرفعال است.
                </span>
              </div>
            </>
          )}
        </div>

        {/* Response Viewer Column */}
        {isStaticMapService ? (
          <StaticMapViewer
            loading={loading}
            result={staticMapResult}
            errorMessage={errorMessage}
          />
        ) : isGoogleTilesService ? (
          <GoogleTilesViewer
            loading={loading}
            result={googleTileResult}
            errorMessage={errorMessage}
          />
        ) : (
          <ResponseViewer
            responseData={responseData}
            errorMessage={errorMessage}
            isSearchService={isSearchService}
            isReversePlaqueService={isReversePlaqueService}
            isPlacesService={isPlacesService}
            isTspService={isTspService}
            isCvrpService={isCvrpService}
            isGeofenceService={isGeofenceService}
            geofenceMode={geofenceMode?.id || null}
            isRouteService={isRouteService}
            isMatchService={isMatchService}
          />
        )}
      </div>
    </section>
  );
}
