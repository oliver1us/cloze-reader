import React, { useEffect, useRef } from 'react';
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
  const inputRef = useRef<HTMLInputElement>(null);

  const isResolved = attempt.status === 'correct' || attempt.status === 'revealed';

  // Close popover when clicking outside
  useEffect(() => {
    if (!isActive) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        onDeactivate();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isActive, onDeactivate]);

  // Keyboard shortcuts 1-4 when multiple-choice popover is open
  useEffect(() => {
    if (!isActive || answerMode !== 'multiple-choice' || isResolved) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (token.options[idx]) {
          e.preventDefault();
          onSelectOption(token, token.options[idx]);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onDeactivate();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, answerMode, isResolved, token, onSelectOption, onDeactivate]);

  useEffect(() => {
    if (isActive && answerMode === 'typing' && !isResolved) {
      inputRef.current?.focus();
    }
  }, [isActive, answerMode, isResolved]);

  if (isResolved) {
    return (
      <span
        className={`cloze-resolved ${
          attempt.status === 'correct' ? 'cloze-resolved--correct' : 'cloze-resolved--revealed'
        }`}
        title={
          attempt.status === 'correct'
            ? `Correcto (${token.category})`
            : `Revelado: ${token.answer}`
        }
      >
        <span className="cloze-resolved__text">{token.answer}</span>
        {attempt.status === 'correct' && <Check size={13} className="cloze-resolved__icon" />}
      </span>
    );
  }

  // MULTIPLE CHOICE MODE
  if (answerMode === 'multiple-choice') {
    const minWidthCh = Math.max(7, Math.min(token.answer.length + 2, 18));
    return (
      <span className="cloze-mc-wrapper" ref={wrapperRef}>
        <button
          type="button"
          className={`cloze-mc-trigger ${isActive ? 'is-active' : ''} ${
            attempt.status === 'incorrect' ? 'is-incorrect' : ''
          }`}
          style={{ minWidth: `${minWidthCh}ch` }}
          onClick={() => (isActive ? onDeactivate() : onActivate(token.id))}
          aria-expanded={isActive}
          aria-label="Completar hueco con opción múltiple"
        >
          {attempt.status === 'incorrect' && attempt.value ? (
            <span className="cloze-mc-trigger__wrong">
              <X size={13} /> {attempt.value}
            </span>
          ) : (
            <span className="cloze-mc-trigger__dots">
              {attempt.usedHint ? token.hint : '• • •'}
            </span>
          )}
        </button>

        {isActive && (
          <span className="cloze-popover" role="dialog" aria-label="Opciones para completar">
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
                const isWrongLastPick =
                  attempt.status === 'incorrect' && attempt.value === opt;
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
  const inputWidthCh = Math.max(8, Math.min(token.answer.length + 3, 24));

  return (
    <span
      className={`cloze-typing-wrapper ${isActive ? 'is-active' : ''} ${
        attempt.status === 'incorrect' ? 'is-incorrect' : ''
      }`}
      ref={wrapperRef}
    >
      <input
        ref={inputRef}
        type="text"
        value={attempt.value}
        style={{ width: `${inputWidthCh}ch` }}
        className="cloze-typing-input"
        placeholder={attempt.usedHint ? token.hint : '…'}
        aria-label="Escribe la palabra faltante"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onFocus={() => onActivate(token.id)}
        onChange={(e) => onTypeChange(token.id, e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onSubmitTyped(token);
          } else if (e.key === 'Escape') {
            inputRef.current?.blur();
            onDeactivate();
          }
        }}
      />
      {isActive && (
        <span className="cloze-typing-tools">
          <button
            type="button"
            className="cloze-mini-btn cloze-mini-btn--check"
            title="Comprobar (Enter)"
            onMouseDown={(e) => {
              e.preventDefault();
              onSubmitTyped(token);
            }}
          >
            <Check size={13} />
          </button>
          <button
            type="button"
            className="cloze-mini-btn"
            title="Ver pista"
            onMouseDown={(e) => {
              e.preventDefault();
              onToggleHint(token.id);
            }}
          >
            <HelpCircle size={13} />
          </button>
          <button
            type="button"
            className="cloze-mini-btn"
            title="Revelar palabra"
            onMouseDown={(e) => {
              e.preventDefault();
              onReveal(token);
            }}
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
