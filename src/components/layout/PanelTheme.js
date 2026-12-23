'use client';

import { createContext, useContext, useEffect, useState } from 'react';

const PanelTheme = createContext(null);
const themes = [
  { id: 'map', label: 'مپ', colors: ['#ffffff', '#d63574', '#5a1fb5'] },
  { id: 'classic', label: 'کلاسیک', colors: ['#101935', '#4361ef', '#f58b36'] },
];

export function PanelThemeProvider({ initialTheme, children }) {
  const [theme, setTheme] = useState(initialTheme === 'map' ? 'map' : 'classic');

  useEffect(() => {
    // کوکی قبلی فقط در /admin دیده می‌شد؛ صفحه‌ی ورود هم باید همین تم را داشته باشد
    document.cookie = 'panel-theme=; Path=/admin; Max-Age=0; SameSite=Lax';
    document.cookie = 'panel-theme=' + theme + '; Path=/; Max-Age=31536000; SameSite=Lax';
  }, [theme]);

  return (
    <PanelTheme.Provider value={{ theme, selectTheme: setTheme }}>
      <div data-panel-theme={theme}>{children}</div>
    </PanelTheme.Provider>
  );
}

export function ThemePicker() {
  const { theme, selectTheme } = useContext(PanelTheme);
  return (
    <fieldset className="border-b border-line px-3 pb-3">
      <legend className="px-1 pt-3 pb-2 text-xs font-medium text-slate-600">تم پنل</legend>
      <div className="grid grid-cols-2 gap-2">
        {themes.map(({ id, label, colors }) => (
          <label key={id} className={
            'cursor-pointer rounded-lg border p-2 text-xs transition-colors focus-within:ring-2 focus-within:ring-plum-400 ' +
            (theme === id ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line text-slate-700 hover:bg-slate-50')
          }>
            <span className="mb-2 flex h-4 overflow-hidden rounded border border-slate-200" aria-hidden="true">
              {colors.map(color => <span key={color} className="flex-1" style={{ backgroundColor: color }} />)}
            </span>
            <span className="flex items-center gap-1.5">
              <input type="radio" name="panel-theme" value={id} checked={theme === id}
                onChange={() => selectTheme(id)} className="accent-brand-600" />
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
