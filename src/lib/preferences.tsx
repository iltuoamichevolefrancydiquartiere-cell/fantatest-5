import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DashboardWidgetKey,
  DEFAULT_USER_PREFERENCES,
  NotificationCategory,
  UserPreferences,
} from '../types/advanced';

const PREFS_STORAGE_KEY = 'fantafutsal_user_preferences_v1';

function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_USER_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      density: parsed.density === 'compact' ? 'compact' : 'extended',
      cardStyle: parsed.cardStyle === 'classic' ? 'classic' : 'modern',
      animationsEnabled: parsed.animationsEnabled !== false,
      soundEffects: parsed.soundEffects === true,
      banterEnabled: parsed.banterEnabled !== false,
      widgets: {
        ...DEFAULT_USER_PREFERENCES.widgets,
        ...(parsed.widgets ?? {}),
      },
      notifications: {
        ...DEFAULT_USER_PREFERENCES.notifications,
        ...(parsed.notifications ?? {}),
      },
    };
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
}

interface PreferencesContextValue {
  prefs: UserPreferences;
  updatePrefs: (patch: Partial<UserPreferences>) => void;
  toggleWidget: (key: DashboardWidgetKey) => void;
  toggleNotificationCategory: (cat: NotificationCategory) => void;
  resetPreferences: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue>({
  prefs: DEFAULT_USER_PREFERENCES,
  updatePrefs: () => {},
  toggleWidget: () => {},
  toggleNotificationCategory: () => {},
  resetPreferences: () => {},
});

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<UserPreferences>(loadPreferences);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors
    }

    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
    root.dataset.density = prefs.density;
    root.dataset.cardStyle = prefs.cardStyle;
    root.dataset.animations = prefs.animationsEnabled ? 'on' : 'off';
  }, [prefs]);

  const updatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => ({
      ...prev,
      ...patch,
      widgets: patch.widgets ? { ...prev.widgets, ...patch.widgets } : prev.widgets,
      notifications: patch.notifications
        ? { ...prev.notifications, ...patch.notifications }
        : prev.notifications,
    }));
  }, []);

  const toggleWidget = useCallback((key: DashboardWidgetKey) => {
    setPrefs((prev) => ({
      ...prev,
      widgets: {
        ...prev.widgets,
        [key]: !prev.widgets[key],
      },
    }));
  }, []);

  const toggleNotificationCategory = useCallback((cat: NotificationCategory) => {
    setPrefs((prev) => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [cat]: !prev.notifications[cat],
      },
    }));
  }, []);

  const resetPreferences = useCallback(() => {
    setPrefs(DEFAULT_USER_PREFERENCES);
  }, []);

  return (
    <PreferencesContext.Provider
      value={{
        prefs,
        updatePrefs,
        toggleWidget,
        toggleNotificationCategory,
        resetPreferences,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}
