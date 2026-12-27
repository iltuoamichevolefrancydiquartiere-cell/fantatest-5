import { useState } from 'react';
import { Palette, RefreshCw, Sparkles } from 'lucide-react';
import {
  HISTORIC_KIT_TEMPLATES,
  KIT_COLLAR_LABELS,
  KIT_PATTERN_LABELS,
  KitCollar,
  KitPattern,
  TeamKit,
} from '../../types/futsal';
import { TeamJersey } from './TeamJersey';
import { RgbColorPicker } from './RgbColorPicker';

interface TeamKitEditorProps {
  kit: TeamKit;
  onChange: (next: TeamKit) => void;
  clubName: string;
  clubPrimaryColor: string;
  clubSecondaryColor: string;
  crestDataUrl?: string;
}

const PATTERNS = Object.keys(KIT_PATTERN_LABELS) as KitPattern[];
const COLLARS = Object.keys(KIT_COLLAR_LABELS) as KitCollar[];

const QUICK_PALETTES: Array<{
  label: string;
  primary: string;
  secondary: string;
  accent: string;
  num: string;
  pattern?: KitPattern;
  collar?: KitCollar;
}> = [
  { label: 'Azzurro Pro', primary: '#0EA5E9', secondary: '#FFFFFF', accent: '#0B3B8C', num: '#FFFFFF' },
  { label: 'Neon Magenta', primary: '#FF00EA', secondary: '#FFFFFF', accent: '#FACC15', num: '#FFFFFF', pattern: 'dragon', collar: 'vneck' },
  { label: 'Blu Royal', primary: '#0B3B8C', secondary: '#38BDF8', accent: '#FFFFFF', num: '#FFFFFF' },
  { label: 'Rossonero', primary: '#C8102E', secondary: '#111111', accent: '#FFFFFF', num: '#FFFFFF' },
  { label: 'Nerazzurro', primary: '#003399', secondary: '#111111', accent: '#D4AF37', num: '#FFFFFF' },
  { label: 'Biancorosso', primary: '#FFFFFF', secondary: '#DC2626', accent: '#DC2626', num: '#111827' },
];

export function TeamKitEditor({
  kit,
  onChange,
  clubName,
  clubPrimaryColor,
  clubSecondaryColor,
  crestDataUrl,
}: TeamKitEditorProps) {
  const [view, setView] = useState<'front' | 'back'>('front');
  const [showTemplates, setShowTemplates] = useState(false);

  const activeTemplate = HISTORIC_KIT_TEMPLATES.find((t) => t.id === kit.templateId);

  const applyTemplate = (tplId: string) => {
    const found = HISTORIC_KIT_TEMPLATES.find((t) => t.id === tplId);
    if (!found) return;
    onChange({
      ...found.kit,
      shirtNumber: kit.shirtNumber || found.kit.shirtNumber,
    });
  };

  const patchKit = (partial: Partial<TeamKit>) => {
    onChange({
      ...kit,
      ...partial,
      templateId: partial.templateId !== undefined ? partial.templateId : 'custom',
    });
  };

  const handleSyncClubColors = () => {
    onChange({
      ...kit,
      templateId: 'custom',
      primaryColor: clubPrimaryColor.toUpperCase(),
      secondaryColor: clubSecondaryColor.toUpperCase(),
      numberColor: clubSecondaryColor.toUpperCase(),
    });
  };

  return (
    <div className="space-y-4">
      {/* Large Live Preview Always Visible & Prominent */}
      <div className="grid md:grid-cols-[minmax(260px,320px)_1fr] gap-5 p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#F4F9FF] via-white to-[#E6F2FF] border border-sky-200 items-start">
        <div className="flex flex-col items-center gap-3 md:sticky md:top-4">
          <div className="w-full min-h-[260px] flex flex-col items-center justify-center rounded-2xl jersey-aura-soft border border-sky-200 p-5 shadow-sm relative overflow-hidden">
            <div
              className="pointer-events-none absolute -top-10 -left-8 w-40 h-40 rounded-full bg-sky-300/35 blur-2xl anim-orb-a"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-10 -right-8 w-44 h-44 rounded-full bg-indigo-300/35 blur-2xl anim-orb-b"
              aria-hidden="true"
            />
            <span className="relative z-10 self-start text-[10px] font-mono font-bold uppercase tracking-wider text-[#0B3B8C] bg-white/85 border border-sky-200 px-2 py-0.5 rounded-md shadow-xs">
              Anteprima live
            </span>
            <div className="relative z-10 scale-[1.22] my-5 transition-transform duration-200 anim-float drop-shadow-[0_14px_20px_rgba(11,59,140,0.22)]">
              <TeamJersey
                kit={kit}
                size="xl"
                view={view}
                clubLabel={clubName || 'CLUB'}
                crestDataUrl={crestDataUrl}
              />
            </div>
            <div className="relative z-10 text-[11px] font-semibold text-[#0B3B8C] text-center truncate w-full mt-1">
              {clubName || 'La tua squadra'} · #{kit.shirtNumber} ·{' '}
              {activeTemplate ? activeTemplate.name : KIT_PATTERN_LABELS[kit.pattern]}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 bg-white border border-sky-200 rounded-xl w-full shadow-xs">
            <button
              type="button"
              onClick={() => setView('front')}
              className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                view === 'front' ? 'bg-[#0EA5E9] text-white shadow-xs' : 'text-[#5574A6] hover:text-[#0B2F6B]'
              }`}
            >
              Fronte
            </button>
            <button
              type="button"
              onClick={() => setView('back')}
              className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                view === 'back' ? 'bg-[#0EA5E9] text-white shadow-xs' : 'text-[#5574A6] hover:text-[#0B2F6B]'
              }`}
            >
              Retro
            </button>
          </div>
        </div>

        {/* Simplified Controls */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-base font-display font-bold text-[#0B2F6B]">Personalizza maglia</h4>
              <p className="text-xs text-[#5574A6]">
                Ogni modifica si aggiorna subito nell&apos;anteprima grande prima del salvataggio.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSyncClubColors}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-sky-50 border border-sky-200 text-[11px] font-semibold text-[#0B3B8C] cursor-pointer icon-hover-bounce"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#0EA5E9]" />
              Colori club
            </button>
          </div>

          {/* One-click color palettes */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5574A6] mb-1.5">
              Combinazioni rapide
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {QUICK_PALETTES.map((pal) => (
                <button
                  key={pal.label}
                  type="button"
                  onClick={() =>
                    patchKit({
                      primaryColor: pal.primary,
                      secondaryColor: pal.secondary,
                      accentColor: pal.accent,
                      numberColor: pal.num,
                      ...(pal.pattern ? { pattern: pal.pattern } : {}),
                      ...(pal.collar ? { collar: pal.collar } : {}),
                    })
                  }
                  className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-white border border-sky-200 hover:border-[#0EA5E9] text-left cursor-pointer transition-all"
                >
                  <span className="flex items-center shrink-0">
                    <span
                      className="w-4 h-4 rounded-l border border-slate-300"
                      style={{ backgroundColor: pal.primary }}
                    />
                    <span
                      className="w-4 h-4 rounded-r border border-slate-300"
                      style={{ backgroundColor: pal.secondary }}
                    />
                  </span>
                  <span className="text-[11px] font-semibold text-[#0B2F6B] truncate">{pal.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Pattern, Collar & Number */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#0B2F6B] mb-1">Fantasia</label>
              <select
                value={kit.pattern}
                onChange={(e) => patchKit({ pattern: e.target.value as KitPattern })}
                className="w-full bg-white border border-sky-200 rounded-lg px-3 py-2 text-sm text-[#0B2A5B] focus:outline-none focus:border-[#0EA5E9]"
              >
                {PATTERNS.map((pat) => (
                  <option key={pat} value={pat}>{KIT_PATTERN_LABELS[pat]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0B2F6B] mb-1">Numero maglia (1–99)</label>
              <input
                type="number"
                min={1}
                max={99}
                value={kit.shirtNumber}
                onChange={(e) => {
                  const n = Math.max(1, Math.min(99, Math.round(Number(e.target.value) || 10)));
                  patchKit({ shirtNumber: n, templateId: kit.templateId });
                }}
                className="w-full bg-white border border-sky-200 rounded-lg px-3 py-2 text-sm font-mono font-bold text-[#0B2A5B] tabular-nums focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B2F6B] mb-1">Colletto</label>
            <div className="grid grid-cols-3 gap-2">
              {COLLARS.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => patchKit({ collar: col })}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    kit.collar === col
                      ? 'bg-[#1256C9] border-[#1256C9] text-white'
                      : 'bg-white border-sky-200 text-[#0B2F6B] hover:bg-sky-50'
                  }`}
                >
                  {KIT_COLLAR_LABELS[col]}
                </button>
              ))}
            </div>
          </div>

          {/* 4 clean color pickers */}
          <div className="grid sm:grid-cols-2 gap-3">
            <RgbColorPicker
              label="Colore base"
              value={kit.primaryColor}
              onChange={(hex) => patchKit({ primaryColor: hex })}
            />
            <RgbColorPicker
              label="Strisce / Motivo"
              value={kit.secondaryColor}
              onChange={(hex) => patchKit({ secondaryColor: hex })}
            />
            <RgbColorPicker
              label="Colletto / Bordi"
              value={kit.accentColor}
              onChange={(hex) => patchKit({ accentColor: hex })}
            />
            <RgbColorPicker
              label="Numero / Dettagli"
              value={kit.numberColor}
              onChange={(hex) => patchKit({ numberColor: hex })}
            />
          </div>

          {/* Collapsible Historic Templates */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowTemplates((v) => !v)}
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#1256C9] hover:text-[#0B3B8C] cursor-pointer"
            >
              <Palette className="w-4 h-4 text-[#0EA5E9]" />
              {showTemplates
                ? 'Nascondi modelli storici'
                : `Scegli un modello storico (${HISTORIC_KIT_TEMPLATES.length})`}
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            </button>
            {showTemplates && (
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2 mt-2.5 max-h-[240px] overflow-y-auto p-1 pr-2">
                {HISTORIC_KIT_TEMPLATES.map((tpl) => {
                  const selected = kit.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl.id)}
                      className={`flex flex-col items-center gap-1 p-2 rounded-xl border transition-all cursor-pointer text-center ${
                        selected
                          ? 'bg-sky-50 border-[#0EA5E9] ring-2 ring-[#0EA5E9]/40 shadow-xs'
                          : 'bg-white border-sky-200 hover:border-sky-400 hover:bg-[#F4F9FF]'
                      }`}
                    >
                      <TeamJersey kit={tpl.kit} size="sm" view="front" clubLabel={tpl.name} />
                      <div className="text-[10px] font-display font-extrabold text-[#0B2F6B] leading-tight truncate w-full">
                        {tpl.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
