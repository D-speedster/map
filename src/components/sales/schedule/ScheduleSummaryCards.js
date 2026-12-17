'use client';

import { toPersianDigits } from '@/lib/jalali';

export default function ScheduleSummaryCards({ summary }) {
  const cards = [
    {
      title: 'کل انقضاهای این ماه',
      value: summary?.totalInMonth ?? 0,
      subtitle: 'اشتراک‌های فعال با تاریخ پایان در ماه انتخاب‌شده',
      dot: 'bg-[#4361ef]',
    },
    {
      title: 'انقضاهای باقیمانده تا پایان ماه',
      value: summary?.remainingInMonth ?? 0,
      subtitle: 'از امروز (به وقت تهران) تا پایان ماه',
      dot: 'bg-amber-500',
    },
    {
      title: 'گذشته ولی همچنان فعال',
      value: summary?.overdueActiveInMonth ?? 0,
      subtitle: 'تاریخ انقضا گذشته اما وضعیت در دیتابیس فعال است',
      dot: 'bg-red-500',
      alert: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
      {cards.map((card) => (
        // Same look as the panel's other metric cards; the status shows as a dot beside the label
        <div key={card.title} className="rounded-[13px] border border-[#e3e8f2] bg-white p-4 sm:p-5">
          <span className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <span className={`h-2 w-2 shrink-0 rounded-full ${card.dot}`} aria-hidden="true" />
            {card.title}
          </span>
          <span className={`text-2xl font-bold mt-1.5 block ${card.alert && card.value > 0 ? 'text-red-700' : 'text-slate-900'}`}>
            {toPersianDigits(card.value)}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">{card.subtitle}</span>
        </div>
      ))}
    </div>
  );
}
