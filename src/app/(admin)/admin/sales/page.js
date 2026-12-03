import AdminLayout from '@/components/layout/AdminLayout';

export default function SalesPage() {
  return (
    <AdminLayout title="مدیریت فروش">
      <div className="space-y-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          <div className="text-center">
            <div className="w-16 h-16 bg-yellow-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">این بخش در حال توسعه است</h2>
            <p className="text-gray-500 text-sm">ماژول مدیریت فروش به زودی اضافه خواهد شد</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden opacity-50">
          <div className="p-4 border-b border-gray-100 flex gap-4">
            <div className="h-9 bg-gray-100 rounded-lg w-64"></div>
            <div className="h-9 bg-gray-100 rounded-lg w-32"></div>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="text-right px-6 py-3 font-medium text-gray-400">کد فروش</th>
                <th className="text-right px-6 py-3 font-medium text-gray-400">مشتری</th>
                <th className="text-right px-6 py-3 font-medium text-gray-400">مبلغ</th>
                <th className="text-right px-6 py-3 font-medium text-gray-400">وضعیت</th>
                <th className="text-right px-6 py-3 font-medium text-gray-400">تاریخ</th>
              </tr>
            </thead>
            <tbody>
              <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-400 text-sm">داده‌ای وجود ندارد</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}
