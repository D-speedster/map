'use client';

import { useState } from 'react';

const fa = (n) => n.toLocaleString('fa-IR');

/**
 * The browser's own file input shows English text ("Choose Files", "No file chosen")
 * whatever the page language. Here the real input is visually hidden and a Persian button
 * and status line stand in for it. Clicks, keyboard focus and drag-and-drop still reach
 * the real input.
 *
 * fileNames: if the parent keeps the chosen files (and clears them itself), pass their
 * names here; otherwise the component remembers the last choice.
 */
export default function FilePicker({ id, inputRef, accept, multiple, disabled, onChange, fileNames, large = false, hint }) {
  const [ownNames, setOwnNames] = useState([]);
  const names = fileNames ?? ownNames;

  const status = names.length === 0
    ? 'فایلی انتخاب نشده'
    : names.length === 1 ? names[0] : `${fa(names.length)} فایل انتخاب شد`;

  return (
    <label
      className={`relative flex items-center gap-3 rounded-xl border border-dashed transition-colors focus-within:ring-2 focus-within:ring-[#90a4ff]
        ${large ? 'p-5 border-[#b9c6ff] bg-[#f7f9ff]' : 'p-1.5 border-gray-300 bg-white'}
        ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:border-[#4361ef]'}`}
    >
      <input
        id={id}
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        onChange={(e) => {
          setOwnNames(Array.from(e.target.files || []).map((f) => f.name));
          onChange?.(e);
        }}
      />
      <span className={`shrink-0 rounded-lg font-semibold ${large ? 'bg-[#4361ef] text-white px-4 py-2 text-sm' : 'bg-[#edf1ff] text-[#3455e7] px-3 py-1.5 text-xs'}`}>
        {multiple ? 'انتخاب فایل‌ها' : 'انتخاب فایل'}
      </span>
      <span className="min-w-0">
        <span className={`block truncate ${large ? 'text-sm' : 'text-xs'} ${names.length ? 'text-gray-800' : 'text-gray-500'}`} dir="auto">
          {status}
        </span>
        {hint && <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>}
      </span>
    </label>
  );
}
