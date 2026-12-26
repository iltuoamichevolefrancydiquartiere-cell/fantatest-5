import { useState } from 'react';
import { Palette, RefreshCw } from 'lucide-react';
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

export function TeamKitEditor({
  kit,
  onChange,
  clubName,
  clubPrimaryColor,
  clubSecondaryColor,
  crestDataUrl,
}: TeamKitEditorProps) {
  const [view, setView] = useState<'front' | 'back'>('front');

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
    <div className="space-y-5">
      {/* Live Preview + Structure Controls */}
      <div className="grid md:grid-cols-[230px_1fr] gap-5 p-4 rounded-xl bg-[#F4F9FF] border border-sky-200 items-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-full flex items-center justify-center rounded-xl bg-white border border-sky-200 p-3 shadow-xs">
            <TeamJersey
              kit={kit}
              size="xl"
              view={view}
              clubLabel={clubName || 'CLUB'}
              crestDataUrl={crestDataUrl}
            />
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 bg-white border border-sky-200 rounded-lg w-full">
            <button
              type="button"
              onClick={() => setView('front')}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                view === 'front' ? 'bg-[#0EA5E9] text-white' : 'text-[#5574A6] hover:text-[#0B2F6B]'
              }`}
            >
              Fronte
            </button>
            <button
              type="button"
              onClick={() => setView('back')}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                view === 'back' ? 'bg-[#0EA5E9] text-white' : 'text-[#5574A6] hover:text-[#0B2F6B]'
              }`}
            >
              Retro
            </button>
          </div>
          <div className="text-[11px] font-mono text-[#5574A6] text-center truncate w-full">
            {activeTemplate ? `Modello: ${activeTemplate.name}` : 'Modello: Personalizzata RGB'}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-display font-bold text-[#0B2F6B]">Struttura maglia</h4>
              <p className="text-xs text-[#5574A6]">
                Scegli un modello storico oppure personalizza motivo, colletto e colori RGB.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSyncClubColors}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-sky-50 border border-sky-200 text-[11px] font-semibold text-[#0B3B8C] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#0EA5E9]" />
              Usa colori del club
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#0B2F6B] mb-1.5">Motivo / Fantasia</label>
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
              <label className="block text-xs font-semibold text-[#0B2F6B] mb-1.5">Numero anteprima (1–99)</label>
              <input
                type="number"
                min={1}
                max={99}
                value={kit.shirtNumber}
                onChange={(e) => {
                  const n = Math.max(1, Math.min(99, Math.round(Number(e.target.value) || 10)));
                  patchKit({ shirtNumber: n, templateId: kit.templateId });
                }}
                className="w-full bg-white border border-sky-200 rounded-lg px-3 py-2 text-sm font-mono text-[#0B2A5B] tabular-nums focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B2F6B] mb-1.5">Colletto</label>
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
        </div>
      </div>

      {/* Historic Jersey Templates Gallery */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#0EA5E9]" />
            <h4 className="text-xs font-display font-bold uppercase tracking-wider text-[#0B2F6B]">
              Template maglie storiche ({HISTORIC_KIT_TEMPLATES.length})
            </h4>
          </div>
          <span className="text-[11px] text-[#5574A6]">
            Clicca un modello per caricarlo e modificarlo
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-[260px] overflow-y-auto p-1 pr-2">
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
                <div className="text-[9px] text-[#5574A6] leading-tight truncate w-full">
                  {tpl.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Full RGB Color Pickers for Every Jersey Zone */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-display font-bold uppercase tracking-wider text-[#0B2F6B]">
          Colori personalizzabili (Tavola RGB completa)
        </h4>
        <div className="grid sm:grid-cols-2 gap-3.5">
          <RgbColorPicker
            label="Base maglia (RGB)"
            value={kit.primaryColor}
            onChange={(hex) => patchKit({ primaryColor: hex })}
          />
          <RgbColorPicker
            label="Strisce / Motivo (RGB)"
            value={kit.secondaryColor}
            onChange={(hex) => patchKit({ secondaryColor: hex })}
          />
          <RgbColorPicker
            label="Colletto / Bordi (RGB)"
            value={kit.accentColor}
            onChange={(hex) => patchKit({ accentColor: hex })}
          />
          <RgbColorPicker
            label="Numero / Nome (RGB)"
            value={kit.numberColor}
            onChange={(hex) => patchKit({ numberColor: hex })}
          />
        </div>
      </div>
    </div>
  );
}
