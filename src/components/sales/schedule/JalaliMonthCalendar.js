'use client';

import {
  getJalaaliFirstDayWeekday,
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  jalaaliMonthLength,
  toPersianDigits,
} from '@/lib/jalali';
import Button from '@/components/ui/Button';

const WEEKDAYS_FULL = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
];

export default function JalaliMonthCalendar({
  year,
  month,
  today,
  dayCounts = {},
  selectedDay,
  onSelectDay,
}) {
  const daysInMonth = jalaaliMonthLength(year, month);
  const firstWeekday = getJalaaliFirstDayWeekday(year, month);
  const monthName = JALALI_MONTHS[month - 1] || '';

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-gray-900">
            تقویم شمسی {monthName} {toPersianDigits(year)}
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            برای مشاهده مشتریان منقضی‌شونده در یک روز خاص، روی همان روز کلیک کنید.
          </p>
        </div>

        {selectedDay !== null && (
          <Button size="sm" variant="secondary" onClick={() => onSelectDay(null)}>
            نمایش تمام ماه ({monthName})
          </Button>
        )}
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
        {WEEKDAYS_FULL.map((dayName, idx) => (
          <div
            key={dayName}
            className="py-2 rounded-lg bg-gray-50 text-xs font-semibold text-gray-600"
          >
            <span className="hidden sm:inline">{dayName}</span>
            <span className="sm:hidden">{JALALI_WEEKDAYS_SHORT[idx]}</span>
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {Array.from({ length: firstWeekday }).map((_, idx) => (
          <div
            key={`empty-${idx}`}
            className="min-h-[60px] sm:min-h-[82px] rounded-xl bg-gray-50/40 border border-dashed border-gray-100"
          />
        ))}

        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const count = dayCounts[day] || 0;
          const isSelected = selectedDay === day;
          const isToday = today && today.jy === year && today.jm === month && today.jd === day;

          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDay(isSelected ? null : day)}
              className={`min-h-[60px] sm:min-h-[82px] rounded-xl border p-1.5 sm:p-2.5 flex flex-col justify-between text-right transition-all ${
                isSelected
                  ? 'bg-[#1e3a5f] text-white border-[#1e3a5f] shadow-sm ring-2 ring-[#1e3a5f]/25'
                  : count > 0
                  ? 'bg-amber-50/60 border-amber-200 hover:border-[#1e3a5f]/50 hover:bg-amber-50'
                  : 'bg-white border-gray-200 hover:border-gray-300 hover:bg-gray-50/70'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-xs sm:text-sm font-bold ${
                    isSelected
                      ? 'text-white'
                      : isToday
                      ? 'text-[#1e3a5f] underline decoration-2 underline-offset-4'
                      : 'text-gray-800'
                  }`}
                >
                  {toPersianDigits(day)}
                </span>

                {isToday && (
                  <span
                    className={`hidden sm:inline-block text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-[#1e3a5f]/10 text-[#1e3a5f]'
                    }`}
                  >
                    امروز
                  </span>
                )}
              </div>

              <div className="mt-1">
                {count > 0 ? (
                  <span
                    className={`inline-flex items-center justify-center px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    <span className="sm:hidden">{toPersianDigits(count)}</span>
                    <span className="hidden sm:inline">{toPersianDigits(count)} انقضا</span>
                  </span>
                ) : (
                  <span
                    className={`hidden sm:inline-block text-[10px] ${
                      isSelected ? 'text-white/60' : 'text-gray-300'
                    }`}
                  >
                    —
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
