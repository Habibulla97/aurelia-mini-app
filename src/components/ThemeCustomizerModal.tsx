import { Moon, Palette, Sparkles, Sun, X } from 'lucide-react';
import { tText } from '../i18n';
import { LangCode, ThemeMode } from '../types';
import { PRESET_COLORS } from '../utils/catalog';

interface ThemeCustomizerModalProps {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  accentColor: string;
  onChangeAccent: (hex: string) => void;
  particlesEnabled: boolean;
  onToggleParticles: () => void;
}

export function ThemeCustomizerModal({
  open,
  onClose,
  lang,
  themeMode,
  onToggleTheme,
  accentColor,
  onChangeAccent,
  particlesEnabled,
  onToggleParticles,
}: ThemeCustomizerModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md surface-card border rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 animate-slide-up sm:animate-fade-in">
        <div className="flex items-center justify-between pb-3 border-b border-app-soft">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 accent-text" />
            <h2 className="text-base font-bold text-main">{tText('Rang va Dizayn', lang)}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full surface-muted border text-sub flex items-center justify-center"
            aria-label={tText('Yopish', lang)}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 pt-4">
          {/* Light / Dark Mode Switch */}
          <div className="flex items-center justify-between p-3 rounded-2xl surface-card-alt border">
            <div className="flex items-center gap-2.5">
              {themeMode === 'dark' ? (
                <Moon className="w-4 h-4 accent-text" />
              ) : (
                <Sun className="w-4 h-4 accent-text" />
              )}
              <div>
                <div className="text-xs font-bold text-main">
                  {themeMode === 'dark' ? tText('Tun', lang) : tText('Kun', lang)} rejimi
                </div>
                <div className="text-[11px] text-muted-app">Yorug‘ yoki qorong‘u ko‘rinish</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="glow-btn px-3.5 py-2 rounded-xl accent-fill text-white text-xs font-bold whitespace-nowrap"
            >
              {themeMode === 'dark' ? '☀️ Kun' : '🌙 Tun'}
            </button>
          </div>

          {/* Preset Colors + Free Hex Color Picker */}
          <div className="p-3.5 rounded-2xl surface-card-alt border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-main">
                {tText('Sayt rangini tanlang', lang)}
              </span>
              <span className="text-[11px] font-mono text-muted-app uppercase">
                {accentColor}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {PRESET_COLORS.map((preset) => {
                const isSelected = accentColor.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => onChangeAccent(preset.hex)}
                    className={`p-2 rounded-xl border text-left transition flex items-center gap-2 ${
                      isSelected
                        ? 'border-[var(--tg-accent)] accent-soft-bg'
                        : 'surface-card border-app hover:opacity-90'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-lg shrink-0 border border-black/15"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span className="text-[11px] font-semibold text-main truncate">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <label className="flex items-center justify-between gap-3 pt-2 border-t border-app-soft cursor-pointer">
              <div>
                <div className="text-xs font-bold text-main">Erkin rang tanlagich</div>
                <div className="text-[11px] text-muted-app">
                  Istalgan rangni o‘zingiz tanlang
                </div>
              </div>
              <input
                type="color"
                value={accentColor}
                onChange={(e) => onChangeAccent(e.target.value)}
                className="w-11 h-9 rounded-xl border border-app bg-transparent cursor-pointer"
                aria-label="Erkin rang tanlagich"
              />
            </label>
          </div>

          {/* Particle Background Toggle */}
          <div className="flex items-center justify-between p-3 rounded-2xl surface-card-alt border">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 accent-text" />
              <div>
                <div className="text-xs font-bold text-main">
                  {tText('Zarralar foni', lang)}
                </div>
                <div className="text-[11px] text-muted-app">
                  Fonda uchib yuruvchi mayda zarralar
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleParticles}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                particlesEnabled
                  ? 'accent-fill text-white border-transparent'
                  : 'surface-muted text-sub border-app'
              }`}
            >
              {particlesEnabled ? 'Yoqilgan' : 'O‘chirilgan'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
