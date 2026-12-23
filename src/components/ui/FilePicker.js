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
      className={`relative flex items-center gap-3 rounded-xl border border-dashed transition-colors focus-within:ring-2 focus-within:ring-plum-400
        ${large ? 'p-5 border-brand-300 bg-brand-50' : 'p-1.5 border-slate-300 bg-white'}
        ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:border-brand-600'}`}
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
      <span className={`shrink-0 rounded-lg font-semibold ${large ? 'bg-brand-600 text-white px-4 py-2 text-sm' : 'bg-brand-100 text-brand-700 px-3 py-1.5 text-xs'}`}>
        {multiple ? 'انتخاب فایل‌ها' : 'انتخاب فایل'}
      </span>
      <span className="min-w-0">
        <span className={`block truncate ${large ? 'text-sm' : 'text-xs'} ${names.length ? 'text-slate-800' : 'text-slate-500'}`} dir="auto">
          {status}
        </span>
        {hint && <span className="block text-xs text-slate-500 mt-0.5">{hint}</span>}
      </span>
    </label>
  );
}
