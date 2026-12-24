import React, { useState } from 'react';
import {
  FolderOpen,
  SlidersHorizontal,
  RotateCcw,
  RefreshCw,
  Flame,
  Target,
  CheckCircle2,
  BookOpenCheck,
  ScrollText,
  ListChecks,
  Keyboard,
} from 'lucide-react';
import {
  ClozeDensity,
  ClozeTargetMode,
  FontSizeOption,
  LanguageSelection,
  LineWidthOption,
  ParsedDocument,
  ReaderFontFamily,
  ReaderSettings,
  ReaderTheme,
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

const DENSITY_STEPS: readonly SliderStep<ClozeDensity>[] = [
  { value: 'low', shortLabel: 'Baja', badgeLabel: 'Baja · Pocos huecos' },
  { value: 'medium', shortLabel: 'Media', badgeLabel: 'Media · Equilibrada' },
  { value: 'high', shortLabel: 'Alta', badgeLabel: 'Alta · Máx. huecos' },
];

const FONT_SIZE_STEPS: readonly SliderStep<FontSizeOption>[] = [
  { value: 'sm', shortLabel: 'Pequeño', badgeLabel: 'Pequeño · 16 px' },
  { value: 'md', shortLabel: 'Medio', badgeLabel: 'Medio · 18 px' },
  { value: 'lg', shortLabel: 'Grande', badgeLabel: 'Grande · 21 px' },
  { value: 'xl', shortLabel: 'Extra', badgeLabel: 'Extra · 24 px' },
];

const LINE_WIDTH_STEPS: readonly SliderStep<LineWidthOption>[] = [
  { value: 'narrow', shortLabel: 'Estrecho', badgeLabel: 'Estrecho · 660 px' },
  { value: 'normal', shortLabel: 'Normal', badgeLabel: 'Normal · 820 px' },
  { value: 'wide', shortLabel: 'Ancho', badgeLabel: 'Ancho · 1040 px' },
  { value: 'xwide', shortLabel: 'Máximo', badgeLabel: 'Máximo · 1220 px' },
];

const FONT_FAMILY_OPTIONS: ReadonlyArray<{
  value: ReaderFontFamily;
  label: string;
}> = [
  { value: 'charter', label: 'Charter (Editorial)' },
  { value: 'helvetica', label: 'Helvetica' },
  { value: 'open-sans', label: 'Open Sans' },
  { value: 'times-new-roman', label: 'Times New Roman' },
  { value: 'jost', label: 'Jost' },
];

export const ReaderToolbar: React.FC<ReaderToolbarProps> = ({
  document,
  effectiveLanguage,
  settings,
  onUpdateSettings,
  stats,
  onOpenLoader,
  onResetAnswers,
  onRegenerateBlanks,
}) => {
  const [showDrawer, setShowDrawer] = useState(false);

  return (
    <header className="reader-toolbar">
      <div className="reader-toolbar__bar">
        <div className="reader-toolbar__left">
          <button
            type="button"
            className="btn-ghost"
            onClick={onOpenLoader}
            title="Cargar otro archivo o pegar nuevo texto"
          >
            <FolderOpen size={17} />
            <span>Cargar texto</span>
          </button>

          <div className="doc-meta">
            <h1 className="doc-meta__title" title={document.title}>
              {document.title}
            </h1>
            <div className="doc-meta__badges">
              <span className="pill-badge">{document.sourceFormat.toUpperCase()}</span>
              <span className="pill-badge pill-badge--accent">
                {LANG_NAMES[effectiveLanguage]}
              </span>
              <span className="doc-meta__words">{document.wordCount} palabras</span>
            </div>
          </div>
        </div>

        <div className="reader-toolbar__center">
          {/* Quick Switch 1: Pagination vs Infinite Scroll */}
          <div className="segmented-control" role="group" aria-label="Modo de navegación">
            <button
              type="button"
              className={settings.layoutMode === 'pagination' ? 'is-selected' : ''}
              onClick={() => onUpdateSettings({ layoutMode: 'pagination' })}
              title="Lectura por páginas"
            >
              <BookOpenCheck size={15} />
              <span>Paginación</span>
            </button>
            <button
              type="button"
              className={settings.layoutMode === 'infinite-scroll' ? 'is-selected' : ''}
              onClick={() => onUpdateSettings({ layoutMode: 'infinite-scroll' })}
              title="Desplazamiento continuo con carga progresiva"
            >
              <ScrollText size={15} />
              <span>Scroll infinito</span>
            </button>
          </div>

          {/* Quick Switch 2: Multiple Choice vs Typing */}
          <div className="segmented-control" role="group" aria-label="Modo de respuesta">
            <button
              type="button"
              className={settings.answerMode === 'multiple-choice' ? 'is-selected' : ''}
              onClick={() => onUpdateSettings({ answerMode: 'multiple-choice' })}
              title="Elegir entre 4 opciones estilo Clozemaster"
            >
              <ListChecks size={15} />
              <span>4 Opciones</span>
            </button>
            <button
              type="button"
              className={settings.answerMode === 'typing' ? 'is-selected' : ''}
              onClick={() => onUpdateSettings({ answerMode: 'typing' })}
              title="Escribir el conector o palabra"
            >
              <Keyboard size={15} />
              <span>Escribir</span>
            </button>
          </div>
        </div>

        <div className="reader-toolbar__right">
          <div className="stats-strip" aria-label="Estadísticas de sesión">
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
            <span className="stat-chip stat-chip--streak" title="Racha actual">
              <Flame size={15} />
              <strong>{stats.streak}</strong>
            </span>
          </div>

          <button
            type="button"
            className={`btn-settings ${showDrawer ? 'is-open' : ''}`}
            onClick={() => setShowDrawer((prev) => !prev)}
            aria-expanded={showDrawer}
          >
            <SlidersHorizontal size={16} />
            <span>Opciones</span>
          </button>
        </div>
      </div>

      {showDrawer && (
        <div className="settings-drawer" role="region" aria-label="Opciones del lector">
          <div className="settings-grid">
            {/* Target Mode */}
            <div className="setting-field">
              <label htmlFor="select-target-mode">Qué ocultar en las frases</label>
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
                  Solo conectores discursivos (sin embargo, however, no entanto…)
                </option>
                <option value="prepositions">
                  Preposiciones y conjunciones frecuentes
                </option>
                <option value="every-n">Cada N palabras (vocabulario general)</option>
              </select>
            </div>

            {/* Density OR Every N */}
            {settings.targetMode === 'every-n' ? (
              <div className="setting-field stepped-slider">
                <div className="stepped-slider__header">
                  <label htmlFor="range-every-n" className="stepped-slider__label">
                    Frecuencia de huecos
                  </label>
                  <span className="stepped-slider__badge">
                    Cada {settings.everyN} palabras
                  </span>
                </div>
                <input
                  id="range-every-n"
                  type="range"
                  className="range-bar-native"
                  min={4}
                  max={15}
                  value={settings.everyN}
                  onChange={(e) => onUpdateSettings({ everyN: Number(e.target.value) })}
                />
                <div className="stepped-slider__scale-ends" aria-hidden="true">
                  <span>Más huecos (4)</span>
                  <span>Menos huecos (15)</span>
                </div>
              </div>
            ) : (
              <SteppedSlider
                id="slider-density"
                label="Densidad de huecos"
                value={settings.density}
                steps={DENSITY_STEPS}
                onChange={(density) => onUpdateSettings({ density })}
              />
            )}

            {/* Language Selector */}
            <div className="setting-field">
              <label htmlFor="select-language">Idioma de conectores</label>
              <select
                id="select-language"
                value={settings.language}
                onChange={(e) =>
                  onUpdateSettings({ language: e.target.value as LanguageSelection })
                }
              >
                <option value="auto">
                  Auto ({LANG_NAMES[document.detectedLanguage]})
                </option>
                <option value="es">Español</option>
                <option value="en">English</option>
                <option value="pt">Português</option>
              </select>
            </div>

            {/* Blocks per page (when in pagination mode) */}
            {settings.layoutMode === 'pagination' && (
              <div className="setting-field">
                <label>Párrafos por página</label>
                <div className="mini-pills">
                  {[4, 6, 10, 15].map((count) => (
                    <button
                      key={count}
                      type="button"
                      className={settings.blocksPerPage === count ? 'is-selected' : ''}
                      onClick={() => onUpdateSettings({ blocksPerPage: count })}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Theme */}
            <div className="setting-field">
              <label>Tema visual</label>
              <div className="mini-pills">
                {(['light', 'sepia', 'dark'] as ReaderTheme[]).map((theme) => (
                  <button
                    key={theme}
                    type="button"
                    className={settings.theme === theme ? 'is-selected' : ''}
                    onClick={() => onUpdateSettings({ theme })}
                  >
                    {theme === 'light' ? 'Claro' : theme === 'sepia' ? 'Sepia' : 'Oscuro'}
                  </button>
                ))}
              </div>
            </div>

            {/* Font Family */}
            <div className="setting-field">
              <label htmlFor="select-font-family">Tipo de letra</label>
              <select
                id="select-font-family"
                value={settings.fontFamily}
                onChange={(e) =>
                  onUpdateSettings({ fontFamily: e.target.value as ReaderFontFamily })
                }
              >
                {FONT_FAMILY_OPTIONS.map((font) => (
                  <option key={font.value} value={font.value}>
                    {font.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Font Size */}
            <SteppedSlider
              id="slider-font-size"
              label="Tamaño de texto"
              value={settings.fontSize}
              steps={FONT_SIZE_STEPS}
              onChange={(fontSize) => onUpdateSettings({ fontSize })}
            />

            {/* Column Width */}
            <SteppedSlider
              id="slider-line-width"
              label="Ancho de página"
              value={settings.lineWidth}
              steps={LINE_WIDTH_STEPS}
              onChange={(lineWidth) => onUpdateSettings({ lineWidth })}
            />

            {/* Checkboxes / Toggles */}
            <div className="setting-field setting-field--checks">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={settings.ignoreAccents}
                  onChange={(e) => onUpdateSettings({ ignoreAccents: e.target.checked })}
                />
                <span>Ignorar tildes/acentos al escribir</span>
              </label>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={settings.enableAudioTTS}
                  onChange={(e) => onUpdateSettings({ enableAudioTTS: e.target.checked })}
                />
                <span>Botón para escuchar párrafo (TTS)</span>
              </label>
            </div>
          </div>

          <div className="settings-drawer__footer">
            <button type="button" className="btn-ghost" onClick={onResetAnswers}>
              <RotateCcw size={15} />
              <span>Reiniciar respuestas</span>
            </button>
            <button type="button" className="btn-ghost" onClick={onRegenerateBlanks}>
              <RefreshCw size={15} />
              <span>Variar distractores / huecos</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
