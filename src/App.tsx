import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BlankAttemptState,
  ClozeBlankToken,
  ParsedDocument,
  ReaderSettings,
  SupportedLanguage,
} from './types/reader';
import { checkBlankAnswer, processBlocksWithCloze } from './cloze/clozeEngine';
import { DocumentLoader } from './components/DocumentLoader';
import { ReaderToolbar, SessionStats } from './components/ReaderToolbar';
import { ReaderView, type ReadingPosition } from './components/ReaderView';
import { LanguageProvider } from './i18n';

const SETTINGS_STORAGE_KEY = 'cloze-reader-settings-v1';

const DEFAULT_SETTINGS: ReaderSettings = {
  layoutMode: 'pagination',
  blocksPerPage: 6,
  language: 'auto',
  targetMode: 'connectors',
  answerMode: 'multiple-choice',
  density: 'medium',
  everyN: 7,
  ignoreAccents: true,
  fontSize: 'md',
  fontFamily: 'charter',
  lineWidth: 'normal',
  theme: 'light',
  enableAudioTTS: true,
};

const VALID_FONT_FAMILIES = new Set<ReaderSettings['fontFamily']>([
  'charter',
  'helvetica',
  'open-sans',
  'times-new-roman',
  'jost',
]);
const VALID_LINE_WIDTHS = new Set<ReaderSettings['lineWidth']>([
  'narrow',
  'normal',
  'wide',
  'xwide',
]);
const VALID_FONT_SIZES = new Set<ReaderSettings['fontSize']>(['sm', 'md', 'lg', 'xl']);
const VALID_DENSITIES = new Set<ReaderSettings['density']>(['low', 'medium', 'high']);

function loadInitialSettings(): ReaderSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } as ReaderSettings;
    return {
      ...parsed,
      fontFamily: VALID_FONT_FAMILIES.has(parsed.fontFamily)
        ? parsed.fontFamily
        : DEFAULT_SETTINGS.fontFamily,
      lineWidth: VALID_LINE_WIDTHS.has(parsed.lineWidth)
        ? parsed.lineWidth
        : DEFAULT_SETTINGS.lineWidth,
      fontSize: VALID_FONT_SIZES.has(parsed.fontSize)
        ? parsed.fontSize
        : DEFAULT_SETTINGS.fontSize,
      density: VALID_DENSITIES.has(parsed.density)
        ? parsed.density
        : DEFAULT_SETTINGS.density,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export const App: React.FC = () => {
  return <LanguageProvider><ReaderApp /></LanguageProvider>;
};

function ReaderApp() {
  const [settings, setSettings] = useState<ReaderSettings>(loadInitialSettings);
  const [currentDoc, setCurrentDoc] = useState<ParsedDocument | null>(null);
  const [showLoader, setShowLoader] = useState(true);
  const position = useRef<ReadingPosition | null>(null);
  const scrollY = useRef(0);
  const [showInstructions, setShowInstructions] = useState(true);
  const [attempts, setAttempts] = useState<Record<string, BlankAttemptState>>({});
  const [activeBlankId, setActiveBlankId] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [totalChecks, setTotalChecks] = useState(0);
  const [correctChecks, setCorrectChecks] = useState(0);
  const [seedOffset, setSeedOffset] = useState(0);

  useLayoutEffect(() => {
    const top = showLoader ? 0 : scrollY.current;
    if (window.scrollY !== top) window.scrollTo(0, top);
  }, [showLoader]);

  const openHome = () => {
    scrollY.current = window.scrollY;
    setActiveBlankId(null);
    setShowLoader(true);
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<ReaderSettings>) => {
    if (patch.layoutMode || patch.answerMode) setActiveBlankId(null);
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const effectiveLanguage: SupportedLanguage =
    settings.language === 'auto'
      ? currentDoc?.detectedLanguage ?? 'es'
      : settings.language;

  const processedBlocks = useMemo(() => {
    if (!currentDoc) return [];
    return processBlocksWithCloze(currentDoc.blocks, {
      language: effectiveLanguage,
      targetMode: settings.targetMode,
      density: settings.density,
      everyN: settings.everyN,
      seedOffset,
    });
  }, [
    currentDoc,
    effectiveLanguage,
    settings.targetMode,
    settings.density,
    settings.everyN,
    seedOffset,
  ]);

  const orderedBlankIds = useMemo(() => {
    const ids: string[] = [];
    for (const block of processedBlocks) {
      for (const token of block.tokens) {
        if (token.type === 'blank') {
          ids.push(token.id);
        }
      }
    }
    return ids;
  }, [processedBlocks]);

  // Reset attempt state whenever blank structure regenerates
  useEffect(() => {
    setAttempts({});
    setActiveBlankId(null);
    setStreak(0);
    setTotalChecks(0);
    setCorrectChecks(0);
  }, [
    currentDoc?.id,
    effectiveLanguage,
    settings.targetMode,
    settings.density,
    settings.everyN,
    seedOffset,
  ]);

  const advanceToNextBlank = useCallback(
    (justCompletedId: string) => {
      const currentIdx = orderedBlankIds.indexOf(justCompletedId);
      if (currentIdx === -1) {
        setActiveBlankId(null);
        return;
      }
      for (let i = currentIdx + 1; i < orderedBlankIds.length; i++) {
        const candidateId = orderedBlankIds[i];
        const st = attempts[candidateId]?.status;
        if (st !== 'correct' && st !== 'revealed') {
          setActiveBlankId(candidateId);
          return;
        }
      }
      setActiveBlankId(null);
    },
    [orderedBlankIds, attempts]
  );

  const checkAnswer = useCallback(
    (blank: ClozeBlankToken, chosen: string, ignoreAccents = false) => {
      const isRight = checkBlankAnswer(chosen, blank.answer, ignoreAccents);
      setTotalChecks((n) => n + 1);
      setAttempts((prev) => ({
        ...prev,
        [blank.id]: {
          value: isRight ? blank.answer : chosen,
          status: isRight ? 'correct' : 'incorrect',
          attempts: (prev[blank.id]?.attempts ?? 0) + 1,
          usedHint: prev[blank.id]?.usedHint ?? false,
        },
      }));
      if (isRight) {
        setCorrectChecks((n) => n + 1);
        setStreak((s) => s + 1);
        advanceToNextBlank(blank.id);
      } else {
        setStreak(0);
      }
    },
    [advanceToNextBlank]
  );

  const handleTypeChange = useCallback((blankId: string, value: string) => {
    setAttempts((prev) => {
      const current = prev[blankId];
      return {
        ...prev,
        [blankId]: {
          value,
          status: current?.status === 'incorrect' ? 'unanswered' : current?.status ?? 'unanswered',
          attempts: current?.attempts ?? 0,
          usedHint: current?.usedHint ?? false,
        },
      };
    });
  }, []);

  const handleSubmitTyped = useCallback(
    (blank: ClozeBlankToken) => {
      const typedValue = attempts[blank.id]?.value ?? '';
      if (!typedValue.trim()) return;

      checkAnswer(blank, typedValue, settings.ignoreAccents);
    },
    [attempts, settings.ignoreAccents, checkAnswer]
  );

  const handleToggleHint = useCallback((blankId: string) => {
    setAttempts((prev) => {
      const current = prev[blankId];
      return {
        ...prev,
        [blankId]: {
          value: current?.value ?? '',
          status: current?.status ?? 'unanswered',
          attempts: current?.attempts ?? 0,
          usedHint: !(current?.usedHint ?? false),
        },
      };
    });
  }, []);

  const handleRevealBlank = useCallback(
    (blank: ClozeBlankToken) => {
      setStreak(0);
      setAttempts((prev) => ({
        ...prev,
        [blank.id]: {
          value: blank.answer,
          status: 'revealed',
          attempts: prev[blank.id]?.attempts ?? 0,
          usedHint: true,
        },
      }));
      advanceToNextBlank(blank.id);
    },
    [advanceToNextBlank]
  );

  const handleRevealBatch = useCallback((blanks: ClozeBlankToken[]) => {
    if (blanks.length === 0) return;
    setStreak(0);
    setAttempts((prev) => {
      const next = { ...prev };
      for (const b of blanks) {
        next[b.id] = {
          value: b.answer,
          status: 'revealed',
          attempts: prev[b.id]?.attempts ?? 0,
          usedHint: true,
        };
      }
      return next;
    });
    setActiveBlankId(null);
  }, []);

  const handleResetAnswers = useCallback(() => {
    setAttempts({});
    setActiveBlankId(null);
    setStreak(0);
    setTotalChecks(0);
    setCorrectChecks(0);
  }, []);

  const stats = useMemo(() => {
    let answeredCorrect = 0;
    let revealedCount = 0;
    for (const id of orderedBlankIds) {
      const st = attempts[id]?.status;
      if (st === 'correct') answeredCorrect++;
      else if (st === 'revealed') revealedCount++;
    }
    const accuracy =
      totalChecks > 0 ? Math.round((correctChecks / totalChecks) * 100) : null;

    return {
      totalBlanks: orderedBlankIds.length,
      answeredCorrect,
      revealedCount,
      accuracy,
      streak,
    };
  }, [orderedBlankIds, attempts, totalChecks, correctChecks, streak]);

  return (
    <div className={`app-shell theme-${settings.theme}`}>
      {showLoader || !currentDoc ? (
        <DocumentLoader
          onDocumentReady={(doc) => {
            position.current = null;
            scrollY.current = 0;
            setShowInstructions(true);
            setCurrentDoc(doc);
            setShowLoader(false);
          }}
          activeDocument={currentDoc}
          position={position.current}
          settings={settings}
          onThemeChange={theme => updateSettings({ theme })}
          onResume={() => setShowLoader(false)}
        />
      ) : (
        <>
          <ReaderToolbar
            document={currentDoc}
            effectiveLanguage={effectiveLanguage}
            settings={settings}
            onUpdateSettings={updateSettings}
            stats={stats}
            onOpenLoader={openHome}
            onResetAnswers={handleResetAnswers}
            onRegenerateBlanks={() => setSeedOffset((s) => s + 1)}
          />

          <div className="reader-stage">
            <SessionStats stats={stats} />
            <ReaderView
              key={currentDoc.id}
              position={position}
              showInstructions={showInstructions}
              blocks={processedBlocks}
              settings={settings}
              effectiveLanguage={effectiveLanguage}
              attempts={attempts}
              activeBlankId={activeBlankId}
              onActivateBlank={id => { setShowInstructions(false); setActiveBlankId(id); }}
              onDeactivateBlank={() => setActiveBlankId(null)}
              onSelectOption={checkAnswer}
              onTypeChange={handleTypeChange}
              onSubmitTyped={handleSubmitTyped}
              onToggleHint={handleToggleHint}
              onRevealBlank={handleRevealBlank}
              onRevealBatch={blanks => { setShowInstructions(false); handleRevealBatch(blanks); }}
            />
          </div>
        </>
      )}
    </div>
  );
}

export default App;
