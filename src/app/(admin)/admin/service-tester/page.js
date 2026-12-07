'use client';

import { useMemo, useState } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import TokenGate from '@/components/service-tester/TokenGate';
import TokenStatusBar from '@/components/service-tester/TokenStatusBar';
import ServiceList from '@/components/service-tester/ServiceList';
import ServiceTestPanel from '@/components/service-tester/ServiceTestPanel';
import { MAP_SERVICES, SERVICE_TEST_STATUS } from '@/data/mapServices';

const INITIAL_STATUSES = MAP_SERVICES.reduce((acc, service) => {
  acc[service.id] = SERVICE_TEST_STATUS.UNTESTED;
  return acc;
}, {});

export default function ServiceTesterPage() {
  // توکن فقط در حافظه موقت React نگهداری می‌شود و با Refresh یا بستن صفحه پاک خواهد شد
  const [token, setToken] = useState('');
  const [isEditingToken, setIsEditingToken] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState(null);
  const [serviceStatuses, setServiceStatuses] = useState(INITIAL_STATUSES);

  const selectedService = useMemo(
    () => MAP_SERVICES.find((service) => service.id === selectedServiceId) || null,
    [selectedServiceId]
  );

  const handleConfirmToken = (newToken) => {
    setToken(newToken);
    setIsEditingToken(false);
  };

  const handleClearToken = () => {
    setToken('');
    setIsEditingToken(false);
    setSelectedServiceId(null);
    setServiceStatuses(INITIAL_STATUSES);
  };

  const handleSelectService = (service) => {
    if (!service.enabled || service.comingSoon) return;
    setSelectedServiceId(service.id);
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        const panel = document.getElementById('service-test-panel');
        if (panel) {
          panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
  };

  const showTokenGate = !token || isEditingToken;

  return (
    <AdminLayout title="تست سرویس‌های Map.ir">
      {showTokenGate ? (
        <div className="space-y-4">
          {isEditingToken && token && (
            <div className="max-w-xl mx-auto flex justify-end">
              <button
                type="button"
                onClick={() => setIsEditingToken(false)}
                className="text-xs font-medium text-[#1e3a5f] hover:underline"
              >
                بازگشت به فهرست سرویس‌ها
              </button>
            </div>
          )}
          <TokenGate onConfirm={handleConfirmToken} />
        </div>
      ) : (
        <div className="space-y-6">
          <TokenStatusBar
            token={token}
            selectedService={selectedService}
            onChangeToken={() => setIsEditingToken(true)}
            onClearToken={handleClearToken}
          />

          <ServiceList
            selectedServiceId={selectedServiceId}
            serviceStatuses={serviceStatuses}
            onSelectService={handleSelectService}
          />

          {selectedService && (
            <ServiceTestPanel
              service={selectedService}
              status={serviceStatuses[selectedService.id]}
              token={token}
              onStatusChange={(serviceId, nextStatus) =>
                setServiceStatuses((prev) => ({ ...prev, [serviceId]: nextStatus }))
              }
              onClose={() => setSelectedServiceId(null)}
            />
          )}
        </div>
      )}
    </AdminLayout>
  );
}
