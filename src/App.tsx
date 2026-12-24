import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BlankAttemptState,
  ClozeBlankToken,
  ParsedDocument,
  ReaderSettings,
  SupportedLanguage,
} from './types/reader';
import { checkBlankAnswer, processBlocksWithCloze } from './cloze/clozeEngine';
import { DocumentLoader } from './components/DocumentLoader';
import { ReaderToolbar } from './components/ReaderToolbar';
import { ReaderView } from './components/ReaderView';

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
  const [settings, setSettings] = useState<ReaderSettings>(loadInitialSettings);
  const [currentDoc, setCurrentDoc] = useState<ParsedDocument | null>(null);
  const [showLoader, setShowLoader] = useState(true);
  const [attempts, setAttempts] = useState<Record<string, BlankAttemptState>>({});
  const [activeBlankId, setActiveBlankId] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [totalChecks, setTotalChecks] = useState(0);
  const [correctChecks, setCorrectChecks] = useState(0);
  const [seedOffset, setSeedOffset] = useState(0);

  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<ReaderSettings>) => {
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
    (justCompletedId: string, updatedAttempts: Record<string, BlankAttemptState>) => {
      const currentIdx = orderedBlankIds.indexOf(justCompletedId);
      if (currentIdx === -1) {
        setActiveBlankId(null);
        return;
      }
      for (let i = currentIdx + 1; i < orderedBlankIds.length; i++) {
        const candidateId = orderedBlankIds[i];
        const st = updatedAttempts[candidateId]?.status;
        if (st !== 'correct' && st !== 'revealed') {
          // Only auto-open next if it is already rendered in the DOM (current page / scroll window)
          setActiveBlankId(candidateId);
          return;
        }
      }
      setActiveBlankId(null);
    },
    [orderedBlankIds]
  );

  const handleSelectOption = useCallback(
    (blank: ClozeBlankToken, chosen: string) => {
      const isRight = checkBlankAnswer(chosen, blank.answer, false);
      setTotalChecks((n) => n + 1);

      if (isRight) {
        setCorrectChecks((n) => n + 1);
        setStreak((s) => s + 1);
        setAttempts((prev) => {
          const current = prev[blank.id];
          const nextState: BlankAttemptState = {
            value: blank.answer,
            status: 'correct',
            attempts: (current?.attempts ?? 0) + 1,
            usedHint: current?.usedHint ?? false,
          };
          const merged = { ...prev, [blank.id]: nextState };
          setTimeout(() => advanceToNextBlank(blank.id, merged), 90);
          return merged;
        });
      } else {
        setStreak(0);
        setAttempts((prev) => {
          const current = prev[blank.id];
          return {
            ...prev,
            [blank.id]: {
              value: chosen,
              status: 'incorrect',
              attempts: (current?.attempts ?? 0) + 1,
              usedHint: current?.usedHint ?? false,
            },
          };
        });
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

      const isRight = checkBlankAnswer(typedValue, blank.answer, settings.ignoreAccents);
      setTotalChecks((n) => n + 1);

      if (isRight) {
        setCorrectChecks((n) => n + 1);
        setStreak((s) => s + 1);
        setAttempts((prev) => {
          const current = prev[blank.id];
          const merged: Record<string, BlankAttemptState> = {
            ...prev,
            [blank.id]: {
              value: blank.answer,
              status: 'correct',
              attempts: (current?.attempts ?? 0) + 1,
              usedHint: current?.usedHint ?? false,
            },
          };
          setTimeout(() => advanceToNextBlank(blank.id, merged), 60);
          return merged;
        });
      } else {
        setStreak(0);
        setAttempts((prev) => {
          const current = prev[blank.id];
          return {
            ...prev,
            [blank.id]: {
              value: typedValue,
              status: 'incorrect',
              attempts: (current?.attempts ?? 0) + 1,
              usedHint: current?.usedHint ?? false,
            },
          };
        });
      }
    },
    [attempts, settings.ignoreAccents, advanceToNextBlank]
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
      setAttempts((prev) => {
        const current = prev[blank.id];
        const merged: Record<string, BlankAttemptState> = {
          ...prev,
          [blank.id]: {
            value: blank.answer,
            status: 'revealed',
            attempts: current?.attempts ?? 0,
            usedHint: true,
          },
        };
        setTimeout(() => advanceToNextBlank(blank.id, merged), 80);
        return merged;
      });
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
      totalChecks > 0 ? Math.round((correctChecks / totalChecks) * 100) : 100;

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
            setCurrentDoc(doc);
            setShowLoader(false);
          }}
          hasActiveDocument={Boolean(currentDoc)}
          onCancel={() => setShowLoader(false)}
        />
      ) : (
        <>
          <ReaderToolbar
            document={currentDoc}
            effectiveLanguage={effectiveLanguage}
            settings={settings}
            onUpdateSettings={updateSettings}
            stats={stats}
            onOpenLoader={() => setShowLoader(true)}
            onResetAnswers={handleResetAnswers}
            onRegenerateBlanks={() => setSeedOffset((s) => s + 1)}
          />

          <div className="reader-stage">
            <ReaderView
              documentId={currentDoc.id}
              blocks={processedBlocks}
              settings={settings}
              effectiveLanguage={effectiveLanguage}
              attempts={attempts}
              activeBlankId={activeBlankId}
              onActivateBlank={setActiveBlankId}
              onDeactivateBlank={() => setActiveBlankId(null)}
              onSelectOption={handleSelectOption}
              onTypeChange={handleTypeChange}
              onSubmitTyped={handleSubmitTyped}
              onToggleHint={handleToggleHint}
              onRevealBlank={handleRevealBlank}
              onRevealBatch={handleRevealBatch}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default App;
