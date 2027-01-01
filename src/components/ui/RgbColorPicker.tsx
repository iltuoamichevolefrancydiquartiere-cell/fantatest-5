import { useEffect, useState } from 'react';
import { COLOR_SWATCHES, isValidHex } from '../../types/futsal';

interface RgbColorPickerProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = isValidHex(hex) ? hex.slice(1) : '0EA5E9';
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function RgbColorPicker({ label, value, onChange }: RgbColorPickerProps) {
  const safeHex = isValidHex(value) ? value.toUpperCase() : '#6554D9';
  const [hexDraft, setHexDraft] = useState(safeHex);
  const [r, g, b] = hexToRgb(safeHex);

  useEffect(() => {
    setHexDraft(safeHex);
  }, [safeHex]);

  const handleHexChange = (raw: string) => {
    let formatted = raw.trim().toUpperCase();
    if (formatted && !formatted.startsWith('#')) {
      formatted = `#${formatted}`;
    }
    setHexDraft(formatted);
    if (isValidHex(formatted)) {
      onChange(formatted);
    }
  };

  const handleChannel = (channel: 'r' | 'g' | 'b', num: number) => {
    const nextR = channel === 'r' ? num : r;
    const nextG = channel === 'g' ? num : g;
    const nextB = channel === 'b' ? num : b;
    onChange(rgbToHex(nextR, nextG, nextB));
  };

  return (
    <div className="p-3.5 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--ff-text)]">{label}</span>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={safeHex}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            aria-label={`Selettore colore completo per ${label}`}
            className="w-8 h-8 rounded-md cursor-pointer bg-white border border-[#6554D9] p-0.5"
          />
          <input
            type="text"
            maxLength={7}
            value={hexDraft}
            onChange={(e) => handleHexChange(e.target.value)}
            onBlur={() => setHexDraft(safeHex)}
            placeholder="#6554D9"
            aria-label={`Codice esadecimale per ${label}`}
            className="w-[82px] bg-white border border-[var(--ff-border)] rounded-md px-2 py-1 text-xs font-mono text-[var(--ff-text)] uppercase focus:outline-none focus:border-[#6554D9]"
          />
        </div>
      </div>

      {/* Full RGB Sliders & Numeric Inputs */}
      <div className="space-y-2">
        {([
          { ch: 'r' as const, label: 'R', val: r, accent: 'accent-red-500' },
          { ch: 'g' as const, label: 'G', val: g, accent: 'accent-emerald-500' },
          { ch: 'b' as const, label: 'B', val: b, accent: 'accent-sky-500' },
        ]).map(({ ch, label: chLabel, val, accent }) => (
          <div key={ch} className="flex items-center gap-2.5">
            <span className="w-3 font-mono text-[11px] font-semibold text-[var(--ff-text-muted)]">{chLabel}</span>
            <input
              type="range"
              min={0}
              max={255}
              value={val}
              onChange={(e) => handleChannel(ch, Number(e.target.value))}
              aria-label={`${label} canale ${chLabel}`}
              className={`flex-1 h-1.5 cursor-pointer ${accent}`}
            />
            <input
              type="number"
              min={0}
              max={255}
              value={val}
              onChange={(e) => handleChannel(ch, Number(e.target.value))}
              aria-label={`${label} valore numerico ${chLabel}`}
              className="w-12 bg-white border border-[var(--ff-border)] rounded px-1.5 py-0.5 text-right font-mono text-[11px] text-[var(--ff-text)] tabular-nums focus:outline-none focus:border-[#6554D9]"
            />
          </div>
        ))}
      </div>

      {/* Quick preset swatches */}
      <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--ff-border)]">
        {COLOR_SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c.toUpperCase())}
            className={`w-5 h-5 rounded border cursor-pointer transition-transform ${
              safeHex === c.toUpperCase() ? 'border-[#6554D9] ring-2 ring-sky-400 scale-110' : 'border-[var(--ff-border)]'
            }`}
            style={{ backgroundColor: c }}
            aria-label={c}
            title={c}
          />
        ))}
      </div>
    </div>
  );
}
