import React, { useEffect, useRef, useState } from 'react';
import {
  FolderOpen,
  SlidersHorizontal,
  RotateCcw,
  RefreshCw,
  Flame,
  Target,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  ClozeTargetMode,
  FontSizeOption,
  LanguageSelection,
  LineWidthOption,
  ParsedDocument,
  ReaderFontFamily,
  ReaderSettings,
  SupportedLanguage,
} from '../types/reader';
import { SliderStep, SteppedSlider } from './SteppedSlider';

interface ReaderStats {
  totalBlanks: number;
  answeredCorrect: number;
  revealedCount: number;
  accuracy: number;
  streak: number;
}

interface ReaderToolbarProps {
  document: ParsedDocument;
  effectiveLanguage: SupportedLanguage;
  settings: ReaderSettings;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  stats: ReaderStats;
  onOpenLoader: () => void;
  onResetAnswers: () => void;
  onRegenerateBlanks: () => void;
}

const LANG_NAMES: Record<SupportedLanguage, string> = {
  es: 'Español',
  en: 'English',
  pt: 'Português',
};

const FONT_SIZE_STEPS = [
  { value: 'sm', pixels: 16 },
  { value: 'md', pixels: 18 },
  { value: 'lg', pixels: 21 },
  { value: 'xl', pixels: 24 },
] as const satisfies readonly SliderStep<FontSizeOption>[];

const LINE_WIDTH_STEPS = [
  { value: 'narrow', pixels: 660 },
  { value: 'normal', pixels: 820 },
  { value: 'wide', pixels: 1040 },
  { value: 'xwide', pixels: 1220 },
] as const satisfies readonly SliderStep<LineWidthOption>[];

const FONT_FAMILY_OPTIONS: ReadonlyArray<{
  value: ReaderFontFamily;
  label: string;
}> = [
  { value: 'charter', label: 'Charter' },
  { value: 'helvetica', label: 'Helvetica' },
  { value: 'open-sans', label: 'Open Sans' },
  { value: 'times-new-roman', label: 'Times New Roman' },
  { value: 'jost', label: 'Jost' },
];

export const ReaderToolbar: React.FC<ReaderToolbarProps> = ({
  document: doc,
  effectiveLanguage,
  settings,
  onUpdateSettings,
  stats,
  onOpenLoader,
  onResetAnswers,
  onRegenerateBlanks,
}) => {
  const [showDrawer, setShowDrawer] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!showDrawer) return;
    drawer.current?.focus();
    const dismiss = (event: Event) => {
      if (!(event.target instanceof Node) || toggle.current?.contains(event.target)) return;
      if (!drawer.current?.contains(event.target)) setShowDrawer(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowDrawer(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [showDrawer]);

  return (
    <header className="reader-toolbar">
      <div className="reader-toolbar__bar">
        <div className="reader-toolbar__left">
          <button
            type="button"
            className="btn-ghost"
            onClick={onOpenLoader}
            aria-label="Cargar texto"
            title="Cargar otro archivo o pegar nuevo texto"
          >
            <FolderOpen size={17} />
          </button>

          <div className="doc-meta">
            <h1 className="doc-meta__title" title={doc.title}>
              {doc.title}
            </h1>
            <div className="doc-meta__badges">
              {doc.sourceFormat.toUpperCase()} · {LANG_NAMES[effectiveLanguage]} · {doc.wordCount} palabras
            </div>
          </div>
        </div>

        <div className="reader-toolbar__center">
          {/* Quick Switch 1: Pagination vs Infinite Scroll */}
          <div className="segmented-control" role="group" aria-label="Modo de navegación">
            <button
              type="button"
              aria-pressed={settings.layoutMode === 'pagination'}
              onClick={() => onUpdateSettings({ layoutMode: 'pagination' })}
              title="Lectura por páginas"
            >
              Páginas
            </button>
            <button
              type="button"
              aria-pressed={settings.layoutMode === 'infinite-scroll'}
              onClick={() => onUpdateSettings({ layoutMode: 'infinite-scroll' })}
              title="Desplazamiento continuo con carga progresiva"
            >
              Continuo
            </button>
          </div>

          {/* Quick Switch 2: Multiple Choice vs Typing */}
          <div className="segmented-control" role="group" aria-label="Modo de respuesta">
            <button
              type="button"
              aria-pressed={settings.answerMode === 'multiple-choice'}
              onClick={() => onUpdateSettings({ answerMode: 'multiple-choice' })}
              title="Elegir entre 4 opciones estilo Clozemaster"
            >
              Opciones
            </button>
            <button
              type="button"
              aria-pressed={settings.answerMode === 'typing'}
              onClick={() => onUpdateSettings({ answerMode: 'typing' })}
              title="Escribir el conector o palabra"
            >
              Escribir
            </button>
          </div>
        </div>

        <div className="reader-toolbar__right">
          <div className="stats-strip" role="group" aria-label="Estadísticas de sesión">
            <span className="stat-chip" title="Huecos completados correctamente">
              <CheckCircle2 size={15} />
              <strong>
                {stats.answeredCorrect}/{stats.totalBlanks}
              </strong>
            </span>
            <span className="stat-chip" title="Precisión de intentos">
              <Target size={15} />
              <strong>{stats.accuracy}%</strong>
            </span>
            <span className="stat-chip" title="Racha actual">
              <Flame size={15} />
              <strong>{stats.streak}</strong>
            </span>
          </div>

          <button
            type="button"
            className="btn-settings"
            ref={toggle}
            aria-label="Ajustes"
            aria-controls={showDrawer ? 'reader-settings' : undefined}
            onClick={() => setShowDrawer((prev) => !prev)}
            aria-expanded={showDrawer}
          >
            <SlidersHorizontal size={16} />
            <span>Ajustes</span>
          </button>
        </div>
      </div>

      {showDrawer && (
        <aside className="settings-drawer" id="reader-settings" aria-label="Ajustes del lector"
          tabIndex={-1} ref={drawer}>
          <div className="settings-heading">
            <h2>Ajustes</h2>
            <button type="button" className="btn-ghost" aria-label="Cerrar ajustes"
              onClick={() => { setShowDrawer(false); toggle.current?.focus(); }}>
              <X size={18} />
            </button>
          </div>
          <section>
            <h3>Texto</h3>
            <div className="settings-steps">
              <SteppedSlider
                id="slider-font-size"
                label="Tamaño"
                value={settings.fontSize}
                steps={FONT_SIZE_STEPS}
                onChange={(fontSize) => onUpdateSettings({ fontSize })}
              />
              <SteppedSlider
                id="slider-line-width"
                label="Ancho"
                value={settings.lineWidth}
                steps={LINE_WIDTH_STEPS}
                onChange={(lineWidth) => onUpdateSettings({ lineWidth })}
              />
            </div>
            <div className="segmented-control font-options" role="group" aria-label="Tipo de letra">
              {FONT_FAMILY_OPTIONS.map(({ value, label }) => (
                <button key={value} type="button" className={`reader-font-${value}`}
                  aria-pressed={settings.fontFamily === value}
                  onClick={() => onUpdateSettings({ fontFamily: value })}>
                  {label}
                </button>
              ))}
            </div>
            <div className="segmented-control" role="group" aria-label="Tema visual">
              {(['light', 'sepia', 'dark'] as const).map((theme) => (
                <button key={theme} type="button" aria-pressed={settings.theme === theme}
                  onClick={() => onUpdateSettings({ theme })}>
                  {theme === 'light' ? 'Claro' : theme === 'sepia' ? 'Sepia' : 'Oscuro'}
                </button>
              ))}
            </div>
          </section>
          <section>
            <h3>Lectura</h3>
            {settings.layoutMode === 'pagination' && (
              <div className="setting-field">
                <span id="page-count-label">Párrafos por página</span>
                <div className="segmented-control" role="group" aria-labelledby="page-count-label">
                  {[4, 6, 10, 15].map((count) => (
                    <button key={count} type="button" aria-pressed={settings.blocksPerPage === count}
                      onClick={() => onUpdateSettings({ blocksPerPage: count })}>
                      {count}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <label className="checkbox-label">
              Escuchar párrafos
              <input type="checkbox" checked={settings.enableAudioTTS}
                onChange={(e) => onUpdateSettings({ enableAudioTTS: e.target.checked })} />
            </label>
          </section>
          <section>
            <h3>Ejercicios</h3>
            {/* Target Mode */}
            <div className="setting-field">
              <label htmlFor="select-target-mode">Qué ocultar</label>
              <select
                id="select-target-mode"
                value={settings.targetMode}
                onChange={(e) =>
                  onUpdateSettings({ targetMode: e.target.value as ClozeTargetMode })
                }
              >
                <option value="connectors">
                  Conectores, conjunciones y preposiciones
                </option>
                <option value="discourse-only">
                  Solo conectores discursivos
                </option>
                <option value="prepositions">
                  Preposiciones y conjunciones
                </option>
                <option value="every-n">Cada N palabras</option>
              </select>
            </div>

            {/* Density OR Every N */}
            {settings.targetMode === 'every-n' ? (
              <div className="setting-field">
                <label htmlFor="range-every-n">Cada {settings.everyN} palabras</label>
                <input
                  id="range-every-n"
                  type="range"
                  min={4}
                  max={15}
                  value={settings.everyN}
                  onChange={(e) => onUpdateSettings({ everyN: Number(e.target.value) })}
                />
              </div>
            ) : (
              <div className="setting-field">
                <span id="density-label">Densidad de huecos</span>
                <div className="segmented-control" role="group" aria-labelledby="density-label">
                  {(['low', 'medium', 'high'] as const).map((density) => (
                    <button key={density} type="button" aria-pressed={settings.density === density}
                      onClick={() => onUpdateSettings({ density })}>
                      {density === 'low' ? 'Baja' : density === 'medium' ? 'Media' : 'Alta'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Language Selector */}
            <div className="setting-field">
              <label htmlFor="select-language">Idioma del texto</label>
              <select
                id="select-language"
                value={settings.language}
                onChange={(e) =>
                  onUpdateSettings({ language: e.target.value as LanguageSelection })
                }
              >
                <option value="auto">
                  Automático ({LANG_NAMES[doc.detectedLanguage]})
                </option>
                <option value="es">Español</option>
                <option value="en">English</option>
                <option value="pt">Português</option>
              </select>
            </div>

            <label className="checkbox-label">
              Ignorar tildes al escribir
              <input type="checkbox" checked={settings.ignoreAccents}
                onChange={(e) => onUpdateSettings({ ignoreAccents: e.target.checked })} />
            </label>
          </section>

          <div className="settings-drawer__footer">
            <button type="button" className="btn-ghost" onClick={onResetAnswers}>
              <RotateCcw size={15} />
              <span>Reiniciar respuestas</span>
            </button>
            <button type="button" className="btn-ghost" onClick={onRegenerateBlanks}>
              <RefreshCw size={15} />
              <span>Generar nuevos huecos</span>
            </button>
          </div>
        </aside>
      )}
    </header>
  );
};
