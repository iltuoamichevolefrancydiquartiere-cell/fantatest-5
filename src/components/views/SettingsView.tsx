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
          <h2 className="font-display font-bold text-xl text-[var(--ff-text)]">
            Personalizzazione e Notifiche
          </h2>
          <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
            Scegli modalità scura o chiara Electric Indigo, layout, animazioni, suoni e avvisi. Salvato sul dispositivo.
          </p>
        </div>
        <button
          type="button"
          onClick={resetPreferences}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--ff-surface)] border border-[var(--ff-border)] text-xs font-semibold text-[var(--ff-text)] hover:border-[#6554D9] cursor-pointer shrink-0 transition-colors duration-180"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#9388F0]" />
          Ripristina default
        </button>
      </div>

      {/* Palette Preview Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <div className="text-xs font-semibold text-[var(--ff-text)]">
          Identità visiva attiva: <span className="text-[#6554D9] dark:text-[#D9F45B]">Electric Indigo</span>
        </div>
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="w-5 h-5 rounded-md bg-[#6554D9] border border-white/10" title="Electric Indigo #6554D9" />
          <span className="w-5 h-5 rounded-md bg-[#302B68] border border-white/10" title="Deep Indigo #302B68" />
          <span className="w-5 h-5 rounded-md bg-[#19172D] border border-white/10" title="Midnight Purple #19172D" />
          <span className="w-5 h-5 rounded-md bg-[#9388F0] border border-white/10" title="Lavender #9388F0" />
          <span className="w-5 h-5 rounded-md bg-[#D9F45B] border border-black/10" title="Electric Lime #D9F45B" />
        </div>
      </div>

      {/* Appearance */}
      <section className="bg-[var(--ff-surface)] border border-[var(--ff-border)] rounded-2xl p-5 space-y-5">
        <h3 className="font-display font-bold text-sm text-[var(--ff-text)] flex items-center gap-2">
          <Palette className="w-4 h-4 text-[#6554D9] dark:text-[#D9F45B]" />
          Aspetto e Tema
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--ff-text-muted)]">Tema colori</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updatePrefs({ theme: 'dark' })}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors duration-180 ${
                  prefs.theme === 'dark'
                    ? 'bg-[#D9F45B] border-[#D9F45B] text-[#19172D]'
                    : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-text)] hover:border-[#6554D9]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Scuro
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ theme: 'light' })}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors duration-180 ${
                  prefs.theme === 'light'
                    ? 'bg-[#6554D9] border-[#6554D9] text-[#F5F4FC]'
                    : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-text)] hover:border-[#6554D9]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Chiaro
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--ff-text-muted)]">Layout interfaccia</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updatePrefs({ density: 'extended' })}
                className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors duration-180 ${
                  prefs.density === 'extended'
                    ? 'bg-[#6554D9] border-[#6554D9] text-[#F5F4FC]'
                    : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-text)] hover:border-[#6554D9]'
                }`}
              >
                Esteso
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ density: 'compact' })}
                className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors duration-180 ${
                  prefs.density === 'compact'
                    ? 'bg-[#6554D9] border-[#6554D9] text-[#F5F4FC]'
                    : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-text)] hover:border-[#6554D9]'
                }`}
              >
                Compatto
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--ff-text-muted)]">Stile schede</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updatePrefs({ cardStyle: 'modern' })}
                className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors duration-180 ${
                  prefs.cardStyle === 'modern'
                    ? 'bg-[#6554D9] border-[#6554D9] text-[#F5F4FC]'
                    : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-text)] hover:border-[#6554D9]'
                }`}
              >
                Moderno
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ cardStyle: 'classic' })}
                className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors duration-180 ${
                  prefs.cardStyle === 'classic'
                    ? 'bg-[#6554D9] border-[#6554D9] text-[#F5F4FC]'
                    : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-text)] hover:border-[#6554D9]'
                }`}
              >
                Classico
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-3 border-t border-[var(--ff-border)] text-xs text-[var(--ff-text)]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.animationsEnabled}
              onChange={(e) => updatePrefs({ animationsEnabled: e.target.checked })}
            />
            <Sparkles className="w-3.5 h-3.5 text-[#9388F0]" />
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
            <Volume2 className="w-3.5 h-3.5 text-[#9388F0]" />
            Effetti sonori opzionali
          </label>
          {prefs.soundEffects && (
            <button
              type="button"
              onClick={() => playSoundCue('victory', true)}
              className="px-2.5 py-1 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)] font-semibold text-[var(--ff-text)] cursor-pointer hover:border-[#6554D9]"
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
            <Flame className="w-3.5 h-3.5 text-[#E9B85B]" />
            Mostra sfottò automatici
          </label>
        </div>
      </section>

      {/* Dashboard Widgets */}
      <section className="bg-[var(--ff-surface)] border border-[var(--ff-border)] rounded-2xl p-5 space-y-3">
        <h3 className="font-display font-bold text-sm text-[var(--ff-text)] flex items-center gap-2">
          <LayoutGrid className="w-4 h-4 text-[#6554D9] dark:text-[#D9F45B]" />
          Widget visibili in Dashboard
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[var(--ff-text)]">
          {widgetKeys.map((key) => (
            <label
              key={key}
              className="flex items-center justify-between p-3 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] cursor-pointer"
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
      <section className="bg-[var(--ff-surface)] border border-[var(--ff-border)] rounded-2xl p-5 space-y-3">
        <h3 className="font-display font-bold text-sm text-[var(--ff-text)] flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#6554D9] dark:text-[#D9F45B]" />
          Notifiche intelligenti personalizzate
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[var(--ff-text)]">
          {notifKeys.map((cat) => (
            <label
              key={cat}
              className="flex items-center justify-between p-3 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] cursor-pointer"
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
