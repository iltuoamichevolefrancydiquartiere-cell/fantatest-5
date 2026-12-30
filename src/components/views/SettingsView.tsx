import {
  Bell,
  Flame,
  LayoutGrid,
  Moon,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  Volume2,
} from 'lucide-react';
import { usePreferences } from '../../lib/preferences';
import { playSoundCue } from '../../lib/soundEffects';
import {
  DASHBOARD_WIDGET_LABELS,
  DashboardWidgetKey,
  NOTIFICATION_CATEGORY_LABELS,
  NotificationCategory,
} from '../../types/advanced';

export function SettingsView() {
  const {
    prefs,
    updatePrefs,
    toggleWidget,
    toggleNotificationCategory,
    resetPreferences,
  } = usePreferences();

  const widgetKeys = Object.keys(DASHBOARD_WIDGET_LABELS) as DashboardWidgetKey[];
  const notifKeys = Object.keys(NOTIFICATION_CATEGORY_LABELS) as NotificationCategory[];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[#0B2F6B]">
            Personalizzazione e Notifiche
          </h2>
          <p className="text-xs text-[#5574A6] mt-0.5">
            Scegli tema, layout, animazioni, suoni e quali avvisi ricevere. Salvato automaticamente su questo dispositivo.
          </p>
        </div>
        <button
          type="button"
          onClick={resetPreferences}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-sky-200 text-xs font-semibold text-[#0B3B8C] hover:bg-sky-50 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Ripristina default
        </button>
      </div>

      {/* Appearance */}
      <section className="bg-white border border-sky-200 rounded-2xl p-5 shadow-xs space-y-5">
        <h3 className="font-display font-bold text-sm text-[#0B2F6B] flex items-center gap-2">
          <Palette className="w-4 h-4 text-[#0EA5E9]" />
          Aspetto e Tema
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#5574A6]">Tema colori</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updatePrefs({ theme: 'dark' })}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  prefs.theme === 'dark'
                    ? 'bg-[#1256C9] border-[#1256C9] text-white'
                    : 'bg-[#F4F9FF] border-sky-200 text-[#0B3B8C]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Scuro
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ theme: 'light' })}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  prefs.theme === 'light'
                    ? 'bg-[#1256C9] border-[#1256C9] text-white'
                    : 'bg-[#F4F9FF] border-sky-200 text-[#0B3B8C]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Chiaro
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#5574A6]">Layout interfaccia</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updatePrefs({ density: 'extended' })}
                className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  prefs.density === 'extended'
                    ? 'bg-[#1256C9] border-[#1256C9] text-white'
                    : 'bg-[#F4F9FF] border-sky-200 text-[#0B3B8C]'
                }`}
              >
                Esteso
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ density: 'compact' })}
                className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  prefs.density === 'compact'
                    ? 'bg-[#1256C9] border-[#1256C9] text-white'
                    : 'bg-[#F4F9FF] border-sky-200 text-[#0B3B8C]'
                }`}
              >
                Compatto
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#5574A6]">Stile schede</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updatePrefs({ cardStyle: 'modern' })}
                className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  prefs.cardStyle === 'modern'
                    ? 'bg-[#1256C9] border-[#1256C9] text-white'
                    : 'bg-[#F4F9FF] border-sky-200 text-[#0B3B8C]'
                }`}
              >
                Moderno
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ cardStyle: 'classic' })}
                className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  prefs.cardStyle === 'classic'
                    ? 'bg-[#1256C9] border-[#1256C9] text-white'
                    : 'bg-[#F4F9FF] border-sky-200 text-[#0B3B8C]'
                }`}
              >
                Classico
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-2 border-t border-sky-100 text-xs text-[#2D4A7C]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.animationsEnabled}
              onChange={(e) => updatePrefs({ animationsEnabled: e.target.checked })}
            />
            <Sparkles className="w-3.5 h-3.5 text-[#0EA5E9]" />
            Animazioni leggere attive
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.soundEffects}
              onChange={(e) => {
                updatePrefs({ soundEffects: e.target.checked });
                if (e.target.checked) playSoundCue('notify', true);
              }}
            />
            <Volume2 className="w-3.5 h-3.5 text-[#0EA5E9]" />
            Effetti sonori opzionali
          </label>
          {prefs.soundEffects && (
            <button
              type="button"
              onClick={() => playSoundCue('victory', true)}
              className="px-2.5 py-1 rounded-lg bg-[#F4F9FF] border border-sky-200 font-semibold text-[#0B3B8C] cursor-pointer"
            >
              Prova audio
            </button>
          )}
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.banterEnabled}
              onChange={(e) => updatePrefs({ banterEnabled: e.target.checked })}
            />
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            Mostra sfottò automatici
          </label>
        </div>
      </section>

      {/* Dashboard Widgets */}
      <section className="bg-white border border-sky-200 rounded-2xl p-5 shadow-xs space-y-3">
        <h3 className="font-display font-bold text-sm text-[#0B2F6B] flex items-center gap-2">
          <LayoutGrid className="w-4 h-4 text-[#0EA5E9]" />
          Widget visibili in Dashboard
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#2D4A7C]">
          {widgetKeys.map((key) => (
            <label
              key={key}
              className="flex items-center justify-between p-3 rounded-xl bg-[#F4F9FF] border border-sky-100 cursor-pointer"
            >
              <span className="font-semibold">{DASHBOARD_WIDGET_LABELS[key]}</span>
              <input
                type="checkbox"
                checked={prefs.widgets[key]}
                onChange={() => toggleWidget(key)}
              />
            </label>
          ))}
        </div>
      </section>

      {/* Smart Notifications */}
      <section className="bg-white border border-sky-200 rounded-2xl p-5 shadow-xs space-y-3">
        <h3 className="font-display font-bold text-sm text-[#0B2F6B] flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#0EA5E9]" />
          Notifiche intelligenti personalizzate
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#2D4A7C]">
          {notifKeys.map((cat) => (
            <label
              key={cat}
              className="flex items-center justify-between p-3 rounded-xl bg-[#F4F9FF] border border-sky-100 cursor-pointer"
            >
              <span className="font-semibold">{NOTIFICATION_CATEGORY_LABELS[cat]}</span>
              <input
                type="checkbox"
                checked={prefs.notifications[cat]}
                onChange={() => toggleNotificationCategory(cat)}
              />
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
