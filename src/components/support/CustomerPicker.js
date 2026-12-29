'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { api, fa, fieldClass, focusRing } from './shared';

const searchSupport = async (q, signal) =>
  (await api(`/api/support/customers?q=${encodeURIComponent(q)}`, { signal })).data.customers;

/**
 * انتخاب مشتری CRM با جست‌وجو (combobox قابل دسترس با صفحه‌کلید).
 * value: { id, name, projectCode } | null
 * search: (متن، signal) → فهرست مشتری‌ها؛ پیش‌فرض، جست‌وجوی بخش پشتیبانی است.
 */
export default function CustomerPicker({ value, onChange, label = 'مشتری', autoFocus = false, disabled = false, search = searchSupport }) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const customers = await search(query.trim(), controller.signal);
        setResults(customers);
        setActive(customers.length ? 0 : -1);
        setOpen(true);
      } catch (err) {
        if (err.name !== 'AbortError') setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, search]);

  const choose = (customer) => {
    onChange(customer);
    setQuery('');
    setResults([]);
    setOpen(false);
  };

  if (value) {
    return (
      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
        <div className="flex items-center justify-between gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2">
          <span className="min-w-0 text-sm">
            <strong className="block truncate text-slate-800">{value.name}</strong>
            {value.projectCode != null && (
              <span className="text-xs text-slate-600">کد پروژه <bdi>{fa(value.projectCode)}</bdi></span>
            )}
          </span>
          {!disabled && (
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setTimeout(() => inputRef.current?.focus(), 0);
              }}
              className={`shrink-0 rounded-md px-2 py-1 text-xs text-brand-700 hover:bg-white ${focusRing}`}
            >
              تغییر
            </button>
          )}
        </div>
      </div>
    );
  }

  const listId = `${id}-list`;
  return (
    <div className="relative">
      <label htmlFor={`${id}-input`} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        ref={inputRef}
        id={`${id}-input`}
        type="search"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
        autoFocus={autoFocus}
        disabled={disabled}
        value={query}
        placeholder="نام مشتری یا کد پروژه…"
        className={fieldClass}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => results.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(results.length - 1, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => Math.max(0, i - 1));
          } else if (e.key === 'Enter' && open && results[active]) {
            e.preventDefault();
            choose(results[active]);
          } else if (e.key === 'Escape' && open) {
            e.stopPropagation();
            setOpen(false);
          }
        }}
      />
      <p className="sr-only" aria-live="polite">
        {loading ? 'در حال جست‌وجو' : query.trim() ? `${fa(results.length)} مشتری پیدا شد` : ''}
      </p>
      {open && query.trim() && (
        <ul
          id={listId}
          role="listbox"
          aria-label="نتایج جست‌وجوی مشتری"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {results.length === 0 && !loading && <li className="px-3 py-2 text-sm text-slate-500">مشتری‌ای پیدا نشد.</li>}
          {results.map((c, i) => (
            <li
              key={c.id}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(c)}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm ${
                i === active ? 'bg-brand-100' : ''
              }`}
            >
              <span className="truncate">{c.name}</span>
              <span className="shrink-0 text-xs text-slate-500">
                {c.projectCode != null && <bdi>{fa(c.projectCode)}</bdi>}
                {c.isArchived && ' · بایگانی'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
