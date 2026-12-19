'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import AdminLayout from '@/components/layout/AdminLayout';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import CustomerAccountSection from '@/components/sales/CustomerAccountSection';
import CustomerSubscriptionSection from '@/components/sales/CustomerSubscriptionSection';
import CustomerPaymentSection from '@/components/sales/CustomerPaymentSection';
import CustomerNotesSection from '@/components/sales/CustomerNotesSection';
import CustomerActivitySection from '@/components/sales/CustomerActivitySection';
import CustomerTicketsSection from '@/components/sales/CustomerTicketsSection';

export default function CustomerDetailPage() {
  const params = useParams();
  const customerId = params?.id;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchCustomer = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/sales/${customerId}`);
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.message || 'خطا در دریافت اطلاعات کاربر');
      }
      setData(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    fetchCustomer();
  }, [fetchCustomer]);

  return (
    <AdminLayout title={data?.customer?.name ? `مدیریت کاربر: ${data.customer.name}` : 'مدیریت کاربر'}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/admin/sales"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            بازگشت به مدیریت کاربران
          </Link>
        </div>

        {loading ? (
          <div className="py-20 flex justify-center">
            <LoadingSpinner />
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
            {error}
          </div>
        ) : data ? (
          <div className="space-y-6">
            <CustomerAccountSection
              customer={data.customer}
              activeSubscription={data.activeSubscription}
              onUpdated={fetchCustomer}
            />

            <CustomerSubscriptionSection
              customerId={data.customer.id}
              activeSubscription={data.activeSubscription}
              subscriptions={data.subscriptions}
              plans={data.plans}
              onUpdated={fetchCustomer}
            />

            <CustomerPaymentSection
              customerId={data.customer.id}
              payments={data.payments}
              paymentSummary={data.paymentSummary}
              onUpdated={fetchCustomer}
            />

            <CustomerTicketsSection customerId={data.customer.id} />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <CustomerNotesSection
                customerId={data.customer.id}
                notes={data.notes}
                onUpdated={fetchCustomer}
              />

              <CustomerActivitySection activities={data.activities} />
            </div>
          </div>
        ) : null}
      </div>
    </AdminLayout>
  );
}
