import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Eye, HelpCircle, Check, X } from 'lucide-react';
import {
  BlankAttemptState,
  ClozeAnswerMode,
  ClozeBlankToken,
} from '../types/reader';

interface ClozeBlankProps {
  token: ClozeBlankToken;
  answerMode: ClozeAnswerMode;
  attempt: BlankAttemptState;
  isActive: boolean;
  onActivate: (blankId: string) => void;
  onDeactivate: () => void;
  onSelectOption: (blank: ClozeBlankToken, chosenOption: string) => void;
  onTypeChange: (blankId: string, value: string) => void;
  onSubmitTyped: (blank: ClozeBlankToken) => void;
  onToggleHint: (blankId: string) => void;
  onReveal: (blank: ClozeBlankToken) => void;
}

const DEFAULT_ATTEMPT: BlankAttemptState = {
  value: '',
  status: 'unanswered',
  attempts: 0,
  usedHint: false,
};

export const ClozeBlank: React.FC<ClozeBlankProps> = ({
  token,
  answerMode,
  attempt = DEFAULT_ATTEMPT,
  isActive,
  onActivate,
  onDeactivate,
  onSelectOption,
  onTypeChange,
  onSubmitTyped,
  onToggleHint,
  onReveal,
}) => {
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const toolsRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const isResolved = attempt.status === 'correct' || attempt.status === 'revealed';
  const initiallyResolved = useRef(isResolved);
  useEffect(() => {
    if (!isResolved) initiallyResolved.current = false;
  }, [isResolved]);

  // Close popover when clicking outside
  useLayoutEffect(() => {
    if (!isActive) return;
    const handleClickOutside = (e: Event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        onDeactivate();
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('focusin', handleClickOutside);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('focusin', handleClickOutside);
    };
  }, [isActive, onDeactivate]);

  // Keyboard shortcuts 1-4 when multiple-choice popover is open
  useEffect(() => {
    if (!isActive || isResolved) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (answerMode === 'multiple-choice' && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (token.options[idx]) {
          e.preventDefault();
          onSelectOption(token, token.options[idx]);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        triggerRef.current?.focus();
        inputRef.current?.blur();
        onDeactivate();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, answerMode, isResolved, token, onSelectOption, onDeactivate]);

  useLayoutEffect(() => {
    if (!isActive || isResolved) return;
    const control = inputRef.current ?? triggerRef.current;
    control?.focus({ preventScroll: true });
    control?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [isActive, answerMode, isResolved]);

  // Keep the tools outside the line box, including near the viewport edges
  // and when the mobile keyboard changes the available space.
  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    const tools = toolsRef.current;
    if (!isActive || !wrapper || !tools) return;
    const viewport = window.visualViewport;
    const toolbar = document.querySelector('.reader-toolbar');
    const place = () => {
      const rect = wrapper.getBoundingClientRect();
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const above = rect.top - Math.max(top, toolbar?.getBoundingClientRect().bottom ?? 0) - 12;
      const below = bottom - rect.bottom - 12;
      tools.style.maxWidth = `${width - 20}px`;
      const x = Math.max(10, Math.min(rect.left - left + (rect.width - tools.offsetWidth) / 2,
        width - tools.offsetWidth - 10));
      tools.style.left = `${left + x - rect.left}px`;
      const flip = below < tools.scrollHeight + 2 && above > below;
      tools.style.maxHeight = `${Math.max(48, flip ? above : below)}px`;
      tools.classList.toggle('is-above', flip);
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place);
    viewport?.addEventListener('resize', place);
    viewport?.addEventListener('scroll', place);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place);
      viewport?.removeEventListener('resize', place);
      viewport?.removeEventListener('scroll', place);
    };
  }, [isActive, answerMode, attempt.usedHint, attempt.status]);

  if (isResolved) {
    const correct = attempt.status === 'correct';
    return (
      <span
        className={`cloze-resolved ${correct ? 'cloze-resolved--correct' : 'cloze-resolved--revealed'}`}
        data-new={!initiallyResolved.current}
        title={correct ? 'Correcto' : 'Respuesta revelada'}
      >
        <span className="sr-only" lang="es">{correct ? 'Correcto: ' : 'Revelado: '}</span>
        {token.answer}
      </span>
    );
  }

  const width = `${Math.max(6, Math.min(token.answer.length + 3, 22))}ch`;
  if (answerMode === 'multiple-choice') {
    return (
      <span className="cloze-mc-wrapper" ref={wrapperRef} style={{ width }}>
        <button
          ref={triggerRef}
          type="button"
          className={`cloze-mc-trigger ${isActive ? 'is-active' : ''} ${
            attempt.status === 'incorrect' ? 'is-incorrect' : ''
          }`}
          aria-haspopup="dialog"
          onClick={() => (isActive ? onDeactivate() : onActivate(token.id))}
          aria-expanded={isActive}
          aria-label={attempt.status === 'incorrect'
            ? `Incorrecto: ${attempt.value}. Volver a intentar`
            : 'Completar hueco con opción múltiple'}
        >
          {attempt.status === 'incorrect' && attempt.value ? (
            <span className="cloze-mc-trigger__wrong">
              <X size={13} /> {attempt.value}
            </span>
          ) : (
            <span className="cloze-mc-trigger__dots">
              {attempt.usedHint ? token.hint : '…'}
            </span>
          )}
        </button>

        {isActive && (
          <span className="cloze-popover" role="dialog" aria-label="Opciones para completar" ref={toolsRef}>
            <span className="cloze-popover__header">
              <span className="cloze-popover__badge">{formatCategoryLabel(token.category)}</span>
              <span className="cloze-popover__actions">
                <button
                  type="button"
                  className="cloze-icon-btn"
                  title="Mostrar pista"
                  onClick={() => onToggleHint(token.id)}
                >
                  <HelpCircle size={14} />
                </button>
                <button
                  type="button"
                  className="cloze-icon-btn"
                  title="Revelar respuesta"
                  onClick={() => onReveal(token)}
                >
                  <Eye size={14} />
                </button>
              </span>
            </span>

            {attempt.usedHint && (
              <span className="cloze-popover__hint">Pista: {token.hint}</span>
            )}

            <span className="cloze-popover__grid">
              {token.options.map((opt, idx) => {
                const isWrongLastPick = attempt.status === 'incorrect' && attempt.value === opt;
                return (
                  <button
                    key={`${token.id}-opt-${idx}`}
                    type="button"
                    className={`cloze-option-btn ${isWrongLastPick ? 'is-wrong' : ''}`}
                    onClick={() => onSelectOption(token, opt)}
                  >
                    <kbd className="cloze-option-btn__key">{idx + 1}</kbd>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </span>
          </span>
        )}
      </span>
    );
  }

  // TYPING MODE
  return (
    <span
      className={`cloze-typing-wrapper ${isActive ? 'is-active' : ''} ${
        attempt.status === 'incorrect' ? 'is-incorrect' : ''
      }`}
      ref={wrapperRef}
      style={{ width }}
    >
      <input
        ref={inputRef}
        type="text"
        value={attempt.value}
        aria-invalid={attempt.status === 'incorrect'}
        className="cloze-typing-input"
        placeholder={attempt.usedHint ? token.hint : '…'}
        aria-label="Escribe la palabra faltante"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onFocus={() => onActivate(token.id)}
        onClick={() => onActivate(token.id)}
        onChange={(e) => onTypeChange(token.id, e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onSubmitTyped(token);
          }
        }}
      />
      {isActive && (
        <span className="cloze-typing-tools" ref={toolsRef} role="group" aria-label="Ayuda y comprobación"
          onMouseDown={(e) => e.preventDefault()}>
          <button
            type="button"
            className="cloze-mini-btn cloze-mini-btn--check"
            title="Comprobar (Enter)"
            onClick={() => onSubmitTyped(token)}
          >
            <Check size={13} />
          </button>
          <button
            type="button"
            className="cloze-mini-btn"
            title="Ver pista"
            onClick={() => onToggleHint(token.id)}
          >
            <HelpCircle size={13} />
          </button>
          <button
            type="button"
            className="cloze-mini-btn"
            title="Revelar palabra"
            onClick={() => onReveal(token)}
          >
            <Eye size={13} />
          </button>
        </span>
      )}
    </span>
  );
};

function formatCategoryLabel(category: ClozeBlankToken['category']): string {
  switch (category) {
    case 'discourse':
      return 'Conector';
    case 'conjunction':
      return 'Conjunción';
    case 'preposition':
      return 'Preposición';
    case 'manual':
      return 'Hueco manual';
    case 'nth-word':
    default:
      return 'Vocabulario';
  }
}
