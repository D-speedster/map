'use client';

import { toPersianDigits } from '@/lib/jalali';

export default function ScheduleSummaryCards({ summary }) {
  const cards = [
    {
      title: 'کل انقضاهای این ماه',
      value: summary?.totalInMonth ?? 0,
      subtitle: 'اشتراک‌های فعال با تاریخ پایان در ماه انتخاب‌شده',
      colorClass: 'bg-blue-50 border-blue-200/80 text-blue-900',
      labelClass: 'text-blue-700',
    },
    {
      title: 'انقضاهای باقیمانده تا پایان ماه',
      value: summary?.remainingInMonth ?? 0,
      subtitle: 'از امروز (به وقت تهران) تا پایان ماه',
      colorClass: 'bg-amber-50 border-amber-200/80 text-amber-900',
      labelClass: 'text-amber-700',
    },
    {
      title: 'گذشته ولی همچنان فعال',
      value: summary?.overdueActiveInMonth ?? 0,
      subtitle: 'تاریخ انقضا گذشته اما وضعیت در دیتابیس فعال است',
      colorClass: 'bg-red-50 border-red-200/80 text-red-900',
      labelClass: 'text-red-700',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {cards.map((card) => (
        <div key={card.title} className={`rounded-2xl border p-4 sm:p-5 ${card.colorClass}`}>
          <span className={`text-xs font-semibold block ${card.labelClass}`}>{card.title}</span>
          <span className="text-2xl font-bold mt-1.5 block">
            {toPersianDigits(card.value)}
          </span>
          <span className="text-[11px] opacity-80 mt-1 block">{card.subtitle}</span>
        </div>
      ))}
    </div>
  );
}
