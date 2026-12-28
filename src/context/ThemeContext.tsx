import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Moon, Sun } from 'lucide-react';

export type AppTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'leghe_ff_theme';

interface ThemeContextValue {
  theme: AppTheme;
  isDark: boolean;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

function applyThemeToDom(theme: AppTheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = theme === 'dark';
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', isDark ? '#071124' : '#0B3B8C');
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>(() => readInitialTheme());

  useEffect(() => {
    applyThemeToDom(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  const setTheme = (next: AppTheme) => setThemeState(next);
  const toggleTheme = () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <ThemeContext.Provider value={{ theme, isDark: theme === 'dark', setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}

export function ThemeToggleButton({
  variant = 'menu',
  onClickAfter,
}: {
  variant?: 'sidebar' | 'menu' | 'icon';
  onClickAfter?: () => void;
}) {
  const { isDark, toggleTheme } = useTheme();

  const handleClick = () => {
    toggleTheme();
    onClickAfter?.();
  };

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
        title={isDark ? 'Tema chiaro' : 'Tema scuro'}
        className="w-9 h-9 flex items-center justify-center rounded-lg border border-sky-200 bg-white text-[#0B3B8C] hover:bg-sky-50 transition-colors cursor-pointer shrink-0"
      >
        {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
      </button>
    );
  }

  if (variant === 'sidebar') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-sky-300/35 text-xs font-medium text-sky-100 hover:text-white hover:bg-white/12 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2">
          {isDark ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-sky-200" />}
          <span>{isDark ? 'Tema scuro' : 'Tema chiaro'}</span>
        </span>
        <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-semibold">
          {isDark ? 'Scuro' : 'Chiaro'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#0B2F6B] hover:bg-sky-50 transition-colors cursor-pointer"
    >
      <span className="flex items-center gap-2.5">
        {isDark ? (
          <Sun className="w-4 h-4 text-amber-500 shrink-0" />
        ) : (
          <Moon className="w-4 h-4 text-[#0B3B8C] shrink-0" />
        )}
        <span>{isDark ? 'Tema chiaro' : 'Tema scuro'}</span>
      </span>
      <span className="px-2 py-0.5 rounded-full bg-[#EEF6FF] border border-sky-200 text-[10px] font-bold text-[#0B3B8C]">
        {isDark ? 'Scuro' : 'Chiaro'}
      </span>
    </button>
  );
}
