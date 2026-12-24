import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  ArrowUp,
  Volume2,
  Square,
} from 'lucide-react';
import {
  BlankAttemptState,
  ClozeBlankToken,
  ProcessedBlock,
  ReaderSettings,
  SupportedLanguage,
} from '../types/reader';
import { ClozeBlank } from './ClozeBlank';

interface ReaderViewProps {
  documentId: string;
  blocks: ProcessedBlock[];
  settings: ReaderSettings;
  effectiveLanguage: SupportedLanguage;
  attempts: Record<string, BlankAttemptState>;
  activeBlankId: string | null;
  onActivateBlank: (blankId: string) => void;
  onDeactivateBlank: () => void;
  onSelectOption: (blank: ClozeBlankToken, chosen: string) => void;
  onTypeChange: (blankId: string, value: string) => void;
  onSubmitTyped: (blank: ClozeBlankToken) => void;
  onToggleHint: (blankId: string) => void;
  onRevealBlank: (blank: ClozeBlankToken) => void;
  onRevealBatch: (blanks: ClozeBlankToken[]) => void;
}

const INITIAL_INFINITE_BATCH = 12;
const INFINITE_BATCH_INCREMENT = 10;

const TTS_LOCALE: Record<SupportedLanguage, string> = {
  en: 'en-US',
  es: 'es-ES',
  pt: 'pt-BR',
};

export const ReaderView: React.FC<ReaderViewProps> = ({
  documentId,
  blocks,
  settings,
  effectiveLanguage,
  attempts,
  activeBlankId,
  onActivateBlank,
  onDeactivateBlank,
  onSelectOption,
  onTypeChange,
  onSubmitTyped,
  onToggleHint,
  onRevealBlank,
  onRevealBatch,
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [infiniteVisibleCount, setInfiniteVisibleCount] = useState(INITIAL_INFINITE_BATCH);
  const [speakingBlockId, setSpeakingBlockId] = useState<string | null>(null);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const topAnchorRef = useRef<HTMLDivElement>(null);

  // Reset pagination & infinite scroll window when a new document is loaded
  useEffect(() => {
    setCurrentPage(1);
    setInfiniteVisibleCount(INITIAL_INFINITE_BATCH);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingBlockId(null);
  }, [documentId]);

  const totalPages = Math.max(1, Math.ceil(blocks.length / settings.blocksPerPage));

  // Keep currentPage clamped if blocksPerPage increases
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const goToPage = useCallback(
    (page: number) => {
      const clamped = Math.max(1, Math.min(totalPages, page));
      setCurrentPage(clamped);
      onDeactivateBlank();
      topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [totalPages, onDeactivateBlank]
  );

  // Keyboard left/right navigation in pagination mode when not typing inside an input
  useEffect(() => {
    if (settings.layoutMode !== 'pagination') return;
    const handleKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowLeft' && currentPage > 1) {
        e.preventDefault();
        goToPage(currentPage - 1);
      } else if (e.key === 'ArrowRight' && currentPage < totalPages) {
        e.preventDefault();
        goToPage(currentPage + 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [settings.layoutMode, currentPage, totalPages, goToPage]);

  // IntersectionObserver for Infinite Scroll progressive loading
  useEffect(() => {
    if (settings.layoutMode !== 'infinite-scroll') return;
    if (infiniteVisibleCount >= blocks.length) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInfiniteVisibleCount((prev) =>
            Math.min(blocks.length, prev + INFINITE_BATCH_INCREMENT)
          );
        }
      },
      { rootMargin: '320px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [settings.layoutMode, infiniteVisibleCount, blocks.length]);

  const visibleBlocks = useMemo(() => {
    if (settings.layoutMode === 'pagination') {
      const start = (currentPage - 1) * settings.blocksPerPage;
      return blocks.slice(start, start + settings.blocksPerPage);
    }
    return blocks.slice(0, infiniteVisibleCount);
  }, [blocks, settings.layoutMode, settings.blocksPerPage, currentPage, infiniteVisibleCount]);

  const visibleUnresolvedBlanks = useMemo(() => {
    const list: ClozeBlankToken[] = [];
    for (const block of visibleBlocks) {
      for (const token of block.tokens) {
        if (token.type === 'blank') {
          const st = attempts[token.id]?.status;
          if (st !== 'correct' && st !== 'revealed') {
            list.push(token);
          }
        }
      }
    }
    return list;
  }, [visibleBlocks, attempts]);

  const handleSpeakBlock = (block: ProcessedBlock) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    if (speakingBlockId === block.id) {
      window.speechSynthesis.cancel();
      setSpeakingBlockId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const plainSentence = block.text.replace(/\{\{([^{}]+)\}\}/g, '$1');
    const utterance = new SpeechSynthesisUtterance(plainSentence);
    utterance.lang = TTS_LOCALE[effectiveLanguage];
    utterance.rate = 0.96;
    utterance.onend = () => setSpeakingBlockId(null);
    utterance.onerror = () => setSpeakingBlockId(null);
    setSpeakingBlockId(block.id);
    window.speechSynthesis.speak(utterance);
  };

  const progressPercent =
    settings.layoutMode === 'pagination'
      ? Math.round((currentPage / totalPages) * 100)
      : Math.round((Math.min(infiniteVisibleCount, blocks.length) / Math.max(1, blocks.length)) * 100);

  return (
    <main
      className={`reader-main font-${settings.fontSize} width-${settings.lineWidth} reader-font-${settings.fontFamily}`}
      ref={topAnchorRef}
    >
      {/* Top Progress & Context Bar */}
      <div className="reader-progress-track" aria-hidden="true">
        <div
          className="reader-progress-track__fill"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {settings.layoutMode === 'pagination' ? (
        <nav className="pagination-bar pagination-bar--top" aria-label="Paginación superior">
          <div className="pagination-bar__nav">
            <button
              type="button"
              className="btn-page"
              disabled={currentPage <= 1}
              onClick={() => goToPage(currentPage - 1)}
            >
              <ChevronLeft size={17} />
              <span>Anterior</span>
            </button>

            <span className="pagination-bar__indicator">
              Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong>
            </span>

            <button
              type="button"
              className="btn-page"
              disabled={currentPage >= totalPages}
              onClick={() => goToPage(currentPage + 1)}
            >
              <span>Siguiente</span>
              <ChevronRight size={17} />
            </button>
          </div>

          {visibleUnresolvedBlanks.length > 0 && (
            <button
              type="button"
              className="btn-subtle"
              onClick={() => onRevealBatch(visibleUnresolvedBlanks)}
            >
              <Eye size={14} />
              <span>Revelar página ({visibleUnresolvedBlanks.length})</span>
            </button>
          )}
        </nav>
      ) : (
        <div className="infinite-status-bar">
          <span>
            Scroll infinito activo · Mostrando{' '}
            <strong>{Math.min(infiniteVisibleCount, blocks.length)}</strong> de{' '}
            <strong>{blocks.length}</strong> bloques ({progressPercent}%)
          </span>
          {visibleUnresolvedBlanks.length > 0 && (
            <button
              type="button"
              className="btn-subtle"
              onClick={() => onRevealBatch(visibleUnresolvedBlanks)}
            >
              <Eye size={14} />
              <span>Revelar visibles ({visibleUnresolvedBlanks.length})</span>
            </button>
          )}
        </div>
      )}

      {/* Reader Paper Surface */}
      <article className="reader-surface">
        {visibleBlocks.map((block) => {
          const content = block.tokens.map((token, idx) => {
            if (token.type === 'text') {
              return <React.Fragment key={`${block.id}-t-${idx}`}>{token.value}</React.Fragment>;
            }
            return (
              <ClozeBlank
                key={token.id}
                token={token}
                answerMode={settings.answerMode}
                attempt={
                  attempts[token.id] ?? {
                    value: '',
                    status: 'unanswered',
                    attempts: 0,
                    usedHint: false,
                  }
                }
                isActive={activeBlankId === token.id}
                onActivate={onActivateBlank}
                onDeactivate={onDeactivateBlank}
                onSelectOption={onSelectOption}
                onTypeChange={onTypeChange}
                onSubmitTyped={onSubmitTyped}
                onToggleHint={onToggleHint}
                onReveal={onRevealBlank}
              />
            );
          });

          if (block.type === 'heading') {
            const HeadingTag =
              block.level === 1 ? 'h2' : block.level === 2 ? 'h3' : 'h4';
            return (
              <HeadingTag key={block.id} className={`reader-heading level-${block.level ?? 2}`}>
                {content}
              </HeadingTag>
            );
          }

          return (
            <div
              key={block.id}
              className={`reader-block reader-block--${block.type}`}
            >
              <div className="reader-block__body">
                {block.type === 'quote' ? (
                  <blockquote className="reader-quote">{content}</blockquote>
                ) : block.type === 'list-item' ? (
                  <div className="reader-list-item">
                    <span className="reader-list-item__bullet">•</span>
                    <div>{content}</div>
                  </div>
                ) : (
                  <p className="reader-paragraph">{content}</p>
                )}
              </div>

              {settings.enableAudioTTS && (
                <button
                  type="button"
                  className={`tts-btn ${speakingBlockId === block.id ? 'is-speaking' : ''}`}
                  onClick={() => handleSpeakBlock(block)}
                  title={
                    speakingBlockId === block.id
                      ? 'Detener audio'
                      : 'Escuchar pronunciación del párrafo'
                  }
                  aria-label="Escuchar párrafo"
                >
                  {speakingBlockId === block.id ? <Square size={14} /> : <Volume2 size={15} />}
                </button>
              )}
            </div>
          );
        })}
      </article>

      {/* Bottom Navigation: Pagination or Infinite Scroll Sentinel */}
      {settings.layoutMode === 'pagination' ? (
        <nav className="pagination-bar pagination-bar--bottom" aria-label="Paginación inferior">
          <button
            type="button"
            className="btn-page"
            disabled={currentPage <= 1}
            onClick={() => goToPage(currentPage - 1)}
          >
            <ChevronLeft size={17} />
            <span>Página anterior</span>
          </button>

          <div className="pagination-jump">
            <label htmlFor="page-range" className="sr-only">
              Ir a la página
            </label>
            <input
              id="page-range"
              type="range"
              min={1}
              max={totalPages}
              value={currentPage}
              onChange={(e) => goToPage(Number(e.target.value))}
            />
            <span>
              {currentPage} / {totalPages}
            </span>
          </div>

          <button
            type="button"
            className="btn-page"
            disabled={currentPage >= totalPages}
            onClick={() => goToPage(currentPage + 1)}
          >
            <span>Página siguiente</span>
            <ChevronRight size={17} />
          </button>
        </nav>
      ) : (
        <div className="infinite-footer" ref={sentinelRef}>
          {infiniteVisibleCount < blocks.length ? (
            <button
              type="button"
              className="btn-secondary"
              onClick={() =>
                setInfiniteVisibleCount((prev) =>
                  Math.min(blocks.length, prev + INFINITE_BATCH_INCREMENT)
                )
              }
            >
              Cargar más párrafos ({blocks.length - infiniteVisibleCount} restantes)
            </button>
          ) : (
            <span className="infinite-footer__done">Has llegado al final del texto</span>
          )}

          {infiniteVisibleCount > INITIAL_INFINITE_BATCH && (
            <button
              type="button"
              className="btn-subtle"
              onClick={() =>
                topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
            >
              <ArrowUp size={15} />
              <span>Volver arriba</span>
            </button>
          )}
        </div>
      )}
    </main>
  );
};
