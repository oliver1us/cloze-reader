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

  function changeLanguage(value: string) {
    const select = host.querySelector<HTMLSelectElement>('.home-select select, .settings-drawer select')!;
    act(() => {
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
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

    click('[aria-labelledby="answer-label"] button:last-child');
    type('incorrecto');
    key('Enter');
    expect(host.querySelector('.cloze-typing-input[aria-invalid="true"]')).not.toBeNull();
    type('Sin embargo');
    key('Enter');
    expect(host.querySelector('.cloze-typing-input')).toBe(document.activeElement);
    const stats = host.querySelector('.stats-strip')!.textContent;
    expect(stats).toContain('67%');
    click('[aria-labelledby="navigation-label"] button:last-child');
    click('[aria-labelledby="answer-label"] button:first-child');
    expect(host.querySelector('.stats-strip')!.textContent).toBe(stats);
    expect(host.querySelectorAll('.cloze-resolved--correct')).toHaveLength(2);
  });

  it('distinguishes a revealed answer and gives focus back to settings after auto-advance', () => {
    click('.cloze-mc-trigger');
    click('.cloze-icon-btn:first-child');
    expect(host.querySelector('.cloze-popover__hint')).not.toBeNull();
    click('.cloze-icon-btn:last-child');
    expect(host.querySelector('.cloze-resolved--revealed')).not.toBeNull();
    expect(host.querySelector('.cloze-resolved--correct')).toBeNull();
    click('.btn-settings');
    expect(document.activeElement).toBe(host.querySelector('.settings-drawer'));
    expect(host.querySelector('.cloze-popover')).toBeNull();
  });

  it('switches the interface independently from the exercise, and remembers it on reload', () => {
    expect(document.documentElement.lang).toBe('en');
    expect(host.querySelector('.reader-toolbar__left button')?.textContent).toContain('Home');
    expect(host.querySelector('.stats-strip')?.textContent).toContain('—');
    expect(host.querySelector('.reader-help')?.textContent).toContain('Select a blank');
    click('.cloze-mc-trigger');
    expect(host.querySelector('.reader-help')).toBeNull();
    const options = Array.from(host.querySelectorAll('.cloze-option-btn span'));
    key(String(options.findIndex(option => option.textContent === 'mediante') + 1));
    click('.btn-settings');
    changeLanguage('pt');
    expect(document.documentElement.lang).toBe('pt');
    expect(host.querySelector('.settings-drawer')?.textContent).toContain('Idioma da interface');
    expect(host.querySelector('#select-language')?.textContent).toContain('Automático (Espanhol)');
    expect(host.querySelector('article')?.lang).toBe('es');
    expect(host.querySelector('.stats-strip')?.textContent).toContain('100%');
    expect(host.querySelector('.cloze-resolved--correct')?.textContent).toContain('mediante');
    click('.reader-toolbar__left button');
    expect(host.querySelector('h1')?.textContent).toContain('O que você quer ler');
    changeLanguage('es');
    click('.loader-tabs button:last-child');
    click('.paste-form button');
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Introduce un texto');
    changeLanguage('pt');
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Digite um texto');
    act(() => root.unmount());
    root = createRoot(host);
    act(() => root.render(<App />));
    expect(host.querySelector('h1')?.textContent).toContain('O que você quer ler');
    expect(host.querySelector('.resume')).toBeNull();
  });

  it('resumes on the same page with the same answers and starts a new document at page one', () => {
    click('.btn-settings');
    click('[aria-labelledby="page-count-label"] button:first-child');
    key('Escape');
    click('.cloze-mc-trigger');
    click('.cloze-icon-btn:last-child');
    click('[aria-label="Next page"]');
    click('.reader-toolbar__left button');
    expect(host.querySelector('.resume')?.textContent).toContain('Page 2 of 2');
    changeLanguage('es');
    click('.resume');
    expect(host.querySelector('.pagination-bar__indicator')?.textContent).toBe('Página 2 de 2');
    click('[aria-label="Página anterior"]');
    expect(host.querySelector('.cloze-resolved--revealed')).not.toBeNull();
    expect(host.querySelector('.reader-help')).toBeNull();
    click('[aria-label="Página siguiente"]');
    click('.reader-toolbar__left button');
    click('.sample-card:last-child');
    expect(host.querySelector('.pagination-bar__indicator')?.textContent).toBe('Página 1 de 2');
    expect(host.querySelector('.cloze-resolved--revealed')).toBeNull();
    expect(host.querySelector('.reader-help')).not.toBeNull();
  });

  it('restores the extended scroll window and typed drafts', () => {
    click('.reader-toolbar__left button');
    click('.loader-tabs button:last-child');
    const paste = host.querySelector('textarea')!;
    act(() => {
      const text = Array.from({ length: 24 }, (_, i) => `Paragraph ${i} {{example}}.`).join('\n\n');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(paste, text);
      paste.dispatchEvent(new Event('input', { bubbles: true }));
    });
    click('.paste-form button');
    click('[aria-labelledby="navigation-label"] button:last-child');
    click('[aria-labelledby="answer-label"] button:last-child');
    expect(host.querySelector('.reader-help')?.textContent).toContain('Enter');
    click('.infinite-footer button');
    const count = host.querySelectorAll('.reader-block').length;
    expect(count).toBeGreaterThan(12);
    type('draft');
    click('.reader-toolbar__left button');
    click('.resume');
    expect(host.querySelectorAll('.reader-block')).toHaveLength(count);
    expect(host.querySelector<HTMLInputElement>('.cloze-typing-input')?.value).toBe('draft');
  });
});
