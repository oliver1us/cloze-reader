import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';

describe('Reader interactions', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  function click(selector: string) {
    act(() => host.querySelector<HTMLButtonElement>(selector)!.click());
  }

  function key(value: string) {
    act(() => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: value, bubbles: true }));
    });
  }

  function type(value: string) {
    const input = host.querySelector<HTMLInputElement>('.cloze-typing-input')!;
    act(() => {
      input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root.render(<App />));
    click('.sample-card');
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    localStorage.clear();
  });

  it('keeps the next blank and scores consistent across mode switches', () => {
    click('.cloze-mc-trigger');
    const options = Array.from(host.querySelectorAll('.cloze-option-btn span'));
    expect(options).toHaveLength(4);
    const correct = options.findIndex(option => option.textContent === 'mediante');
    expect(correct).toBeGreaterThanOrEqual(0);
    key(String(correct + 1));
    expect(host.querySelector('.cloze-resolved--correct')).not.toBeNull();
    expect(host.querySelector('.cloze-mc-trigger')).toBe(document.activeElement);
    key('Escape');
    expect(host.querySelector('.cloze-popover')).toBeNull();

    click('[aria-label="Modo de respuesta"] button:last-child');
    type('incorrecto');
    key('Enter');
    expect(host.querySelector('.cloze-typing-input[aria-invalid="true"]')).not.toBeNull();
    type('Sin embargo');
    key('Enter');
    expect(host.querySelector('.cloze-typing-input')).toBe(document.activeElement);
    const stats = host.querySelector('.stats-strip')!.textContent;
    expect(stats).toContain('67%');
    click('[aria-label="Modo de navegación"] button:last-child');
    click('[aria-label="Modo de respuesta"] button:first-child');
    expect(host.querySelector('.stats-strip')!.textContent).toBe(stats);
    expect(host.querySelectorAll('.cloze-resolved--correct')).toHaveLength(2);
  });

  it('distinguishes a revealed answer and gives focus back to settings after auto-advance', () => {
    click('.cloze-mc-trigger');
    click('[title="Mostrar pista"]');
    expect(host.querySelector('.cloze-popover__hint')).not.toBeNull();
    click('[title="Revelar respuesta"]');
    expect(host.querySelector('.cloze-resolved--revealed')).not.toBeNull();
    expect(host.querySelector('.cloze-resolved--correct')).toBeNull();
    click('.btn-settings');
    expect(document.activeElement).toBe(host.querySelector('.settings-drawer'));
    expect(host.querySelector('.cloze-popover')).toBeNull();
  });
});
