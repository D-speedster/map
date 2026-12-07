'use client';

import { useEffect, useRef, useState } from 'react';
import {
  getJalaaliFirstDayWeekday,
  isoToJalaali,
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  jalaaliMonthLength,
  jalaaliToIso,
  toJalaali,
  toPersianDigits,
} from '@/lib/jalali';

function getTodayJalaali() {
  const now = new Date();
  return toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export default function JalaliDateInput({
  label,
  value,
  onChange,
  name,
  required = false,
  error = '',
  placeholder = 'انتخاب تاریخ شمسی',
}) {
  const containerRef = useRef(null);
  const today = getTodayJalaali();
  const selectedJ = isoToJalaali(value);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(selectedJ?.jy || today.jy);
  const [viewMonth, setViewMonth] = useState(selectedJ?.jm || today.jm);

  useEffect(() => {
    if (selectedJ) {
      setViewYear(selectedJ.jy);
      setViewMonth(selectedJ.jm);
    }
  }, [value]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  const emitChange = (nextIso) => {
    onChange({ target: { name, value: nextIso } });
  };

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day) => {
    const iso = jalaaliToIso(viewYear, viewMonth, day);
    emitChange(iso);
    setOpen(false);
  };

  const handleSelectToday = () => {
    const iso = jalaaliToIso(today.jy, today.jm, today.jd);
    setViewYear(today.jy);
    setViewMonth(today.jm);
    emitChange(iso);
    setOpen(false);
  };

  const daysInMonth = jalaaliMonthLength(viewYear, viewMonth);
  const firstWeekday = getJalaaliFirstDayWeekday(viewYear, viewMonth);

  const yearOptions = [];
  for (let y = today.jy - 10; y <= today.jy + 10; y += 1) {
    yearOptions.push(y);
  }

  const displayText = selectedJ
    ? `${toPersianDigits(selectedJ.jy)}/${toPersianDigits(String(selectedJ.jm).padStart(2, '0'))}/${toPersianDigits(String(selectedJ.jd).padStart(2, '0'))}`
    : '';

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      {label && (
        <label className="text-sm font-medium text-gray-700">
          {label}
          {required && <span className="text-red-500 mr-1">*</span>}
        </label>
      )}

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={`flex-1 flex items-center justify-between px-3 py-2 rounded-lg border text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] ${
            error ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white hover:border-gray-400'
          }`}
        >
          <span className={displayText ? 'text-gray-900 font-medium' : 'text-gray-400'}>
            {displayText || placeholder}
          </span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4 text-gray-400 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </button>

        {value && (
          <button
            type="button"
            onClick={() => emitChange('')}
            className="px-2 py-2 rounded-lg text-xs text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
            title="پاک کردن تاریخ"
          >
            حذف
          </button>
        )}
      </div>

      {open && (
        <div
          className="absolute top-full right-0 mt-1.5 w-72 bg-white rounded-2xl shadow-xl border border-gray-200 p-3.5 z-50"
          dir="rtl"
        >
          {/* Header: Month / Year controls */}
          <div className="flex items-center justify-between gap-1 mb-3">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"
              title="ماه قبل"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="px-2 py-1 rounded-lg border border-gray-200 text-xs font-semibold text-gray-800 bg-gray-50 focus:outline-none"
              >
                {JALALI_MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>

              <select
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="px-2 py-1 rounded-lg border border-gray-200 text-xs font-semibold text-gray-800 bg-gray-50 focus:outline-none"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {toPersianDigits(y)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"
              title="ماه بعد"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 gap-1 mb-1.5 text-center">
            {JALALI_WEEKDAYS_SHORT.map((wd) => (
              <span key={wd} className="text-[11px] font-semibold text-gray-400 py-1">
                {wd}
              </span>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: firstWeekday }).map((_, idx) => (
              <span key={`empty-${idx}`} />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const isSelected =
                selectedJ &&
                selectedJ.jy === viewYear &&
                selectedJ.jm === viewMonth &&
                selectedJ.jd === day;
              const isToday =
                today.jy === viewYear && today.jm === viewMonth && today.jd === day;

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={`h-8 rounded-lg text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-[#1e3a5f] text-white font-bold'
                      : isToday
                      ? 'bg-[#1e3a5f]/10 text-[#1e3a5f] font-bold border border-[#1e3a5f]/30'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {toPersianDigits(day)}
                </button>
              );
            })}
          </div>

          {/* Footer */}
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between">
            <button
              type="button"
              onClick={handleSelectToday}
              className="text-xs font-medium text-[#1e3a5f] hover:underline"
            >
              انتخاب امروز
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-gray-500 hover:text-gray-700"
            >
              بستن
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
