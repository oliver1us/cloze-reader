import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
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
import { LanguageSelect, useLanguage } from '../i18n';

interface ReaderStats {
  totalBlanks: number;
  answeredCorrect: number;
  revealedCount: number;
  accuracy: number | null;
  streak: number;
}

export function SessionStats({ stats }: { stats: ReaderStats }) {
  const { t } = useLanguage();
  return (
    <div className="stats-strip" role="group" aria-label={t.stats}>
      <span className="stat-chip">
        <strong><CheckCircle2 size={14} />{stats.answeredCorrect}/{stats.totalBlanks}</strong>
        {t.correct}
      </span>
      <span className="stat-chip">
        <strong><Target size={14} />{stats.accuracy === null ? '—' : `${stats.accuracy}%`}</strong>
        {t.accuracy}
      </span>
      <span className="stat-chip">
        <strong><Flame size={14} />{stats.streak}</strong>
        {t.streak}
      </span>
    </div>
  );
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
  const { t } = useLanguage();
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
          >
            <ArrowLeft size={17} /> {t.home}
          </button>

          <div className="doc-meta">
            <h1 className="doc-meta__title" dir="auto">
              {doc.title || t.untitled}
            </h1>
            <div className="doc-meta__badges">
              {t.languages[effectiveLanguage]} · {t.words(doc.wordCount)}
            </div>
          </div>
        </div>

        <div className="reader-toolbar__center">
          <div className="mode-switch">
            <span id="navigation-label">{t.navigation}</span>
            <div className="segmented-control" role="group" aria-labelledby="navigation-label">
              <button type="button" aria-pressed={settings.layoutMode === 'pagination'}
                onClick={() => onUpdateSettings({ layoutMode: 'pagination' })}>{t.pages}</button>
              <button type="button" aria-pressed={settings.layoutMode === 'infinite-scroll'}
                onClick={() => onUpdateSettings({ layoutMode: 'infinite-scroll' })}>{t.infinite}</button>
            </div>
          </div>
          <div className="mode-switch">
            <span id="answer-label">{t.answerMode}</span>
            <div className="segmented-control" role="group" aria-labelledby="answer-label">
              <button type="button" aria-pressed={settings.answerMode === 'multiple-choice'}
                onClick={() => onUpdateSettings({ answerMode: 'multiple-choice' })}>{t.choice}</button>
              <button type="button" aria-pressed={settings.answerMode === 'typing'}
                onClick={() => onUpdateSettings({ answerMode: 'typing' })}>{t.type}</button>
            </div>
          </div>
        </div>

        <SessionStats stats={stats} />
        <button
          type="button"
          className="btn-settings"
          ref={toggle}
          aria-controls={showDrawer ? 'reader-settings' : undefined}
          onClick={() => setShowDrawer((prev) => !prev)}
          aria-expanded={showDrawer}
        >
          <SlidersHorizontal size={16} />
          <span>{t.settings}</span>
        </button>
      </div>

      {showDrawer && (
        <aside className="settings-drawer" id="reader-settings" aria-label={t.settings}
          tabIndex={-1} ref={drawer}>
          <div className="settings-heading">
            <h2>{t.settings}</h2>
            <button type="button" className="btn-ghost" aria-label={t.closeSettings}
              onClick={() => { setShowDrawer(false); toggle.current?.focus(); }}>
              <X size={18} />
            </button>
          </div>
          <section>
            <label className="setting-field">{t.interfaceLanguage}<LanguageSelect /></label>
            <div className="segmented-control" role="group" aria-label={t.theme}>
              {(['light', 'sepia', 'dark'] as const).map(theme => (
                <button key={theme} type="button" aria-pressed={settings.theme === theme}
                  onClick={() => onUpdateSettings({ theme })}>{t[theme]}</button>
              ))}
            </div>
          </section>
          <section>
            <h3>{t.typography}</h3>
            <div className="settings-steps">
              <SteppedSlider
                id="slider-font-size"
                label={t.size}
                value={settings.fontSize}
                steps={FONT_SIZE_STEPS}
                onChange={(fontSize) => onUpdateSettings({ fontSize })}
              />
              <SteppedSlider
                id="slider-line-width"
                label={t.width}
                value={settings.lineWidth}
                steps={LINE_WIDTH_STEPS}
                onChange={(lineWidth) => onUpdateSettings({ lineWidth })}
              />
            </div>
            <div className="segmented-control font-options" role="group" aria-label={t.font}>
              {FONT_FAMILY_OPTIONS.map(({ value, label }) => (
                <button key={value} type="button" className={`reader-font-${value}`}
                  aria-pressed={settings.fontFamily === value}
                  onClick={() => onUpdateSettings({ fontFamily: value })}>
                  {label}
                </button>
              ))}
            </div>
          </section>
          <section>
            <h3>{t.reading}</h3>
            {settings.layoutMode === 'pagination' && (
              <div className="setting-field">
                <span id="page-count-label">{t.perPage}</span>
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
              {t.audio}
              <input type="checkbox" checked={settings.enableAudioTTS}
                onChange={(e) => onUpdateSettings({ enableAudioTTS: e.target.checked })} />
            </label>
          </section>
          <section>
            <h3>{t.exercises}</h3>
            {/* Target Mode */}
            <div className="setting-field">
              <label htmlFor="select-target-mode">{t.hide}</label>
              <select
                id="select-target-mode"
                value={settings.targetMode}
                onChange={(e) =>
                  onUpdateSettings({ targetMode: e.target.value as ClozeTargetMode })
                }
              >
                <option value="connectors">{t.connectors}</option>
                <option value="discourse-only">{t.discourseOnly}</option>
                <option value="prepositions">{t.prepositions}</option>
                <option value="every-n">{t.everyN}</option>
              </select>
            </div>

            {/* Density OR Every N */}
            {settings.targetMode === 'every-n' ? (
              <div className="setting-field">
                <label htmlFor="range-every-n">{t.every(settings.everyN)}</label>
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
                <span id="density-label">{t.density}</span>
                <div className="segmented-control" role="group" aria-labelledby="density-label">
                  {(['low', 'medium', 'high'] as const).map((density) => (
                    <button key={density} type="button" aria-pressed={settings.density === density}
                      onClick={() => onUpdateSettings({ density })}>
                      {t[density]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Language Selector */}
            <div className="setting-field">
              <label htmlFor="select-language">{t.textLanguage}</label>
              <select
                id="select-language"
                value={settings.language}
                onChange={(e) =>
                  onUpdateSettings({ language: e.target.value as LanguageSelection })
                }
              >
                <option value="auto">
                  {t.auto} ({t.languages[doc.detectedLanguage]})
                </option>
                {Object.entries(t.languages).map(([code, name]) => (
                  <option key={code} value={code}>{name}</option>
                ))}
              </select>
            </div>

            <label className="checkbox-label">
              {t.ignoreAccents}
              <input type="checkbox" checked={settings.ignoreAccents}
                onChange={(e) => onUpdateSettings({ ignoreAccents: e.target.checked })} />
            </label>
          </section>

          <div className="settings-drawer__footer">
            <button type="button" className="btn-ghost" onClick={onResetAnswers}>
              <RotateCcw size={15} />
              <span>{t.reset}</span>
            </button>
            <button type="button" className="btn-ghost" onClick={onRegenerateBlanks}>
              <RefreshCw size={15} />
              <span>{t.regenerate}</span>
            </button>
          </div>
        </aside>
      )}
    </header>
  );
};
