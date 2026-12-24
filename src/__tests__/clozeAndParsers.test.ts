import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { detectLanguage } from '../cloze/languageDetector';
import { checkBlankAnswer, processBlocksWithCloze } from '../cloze/clozeEngine';
import { ReaderToolbar } from '../components/ReaderToolbar';
import { ReaderView } from '../components/ReaderView';
import {
  parseEpubToBlocks,
  parseMarkdownToBlocks,
  parsePastedContent,
  parsePdfToBlocks,
  parsePlainTextToBlocks,
} from '../parsers';
import { ClozeBlankToken, ParsedDocument, ReaderSettings } from '../types/reader';

function buildMinimalValidPdf(textLine: string): ArrayBuffer {
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    '', // placeholder for stream object 4
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  const streamContent = `BT /F1 12 Tf 72 720 Td (${textLine}) Tj ET`;
  objects[3] = `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new TextEncoder().encode(pdf).buffer;
}

describe('Language Detector (EN / ES / PT)', () => {
  it('detects English, Spanish, and Portuguese texts accurately', () => {
    expect(
      detectLanguage(
        'However, reading authentic sentences through a book helps learners build context and memory.'
      )
    ).toBe('en');

    expect(
      detectLanguage(
        'Sin embargo, cuando leemos una historia completa en español, también comprendemos mejor los conectores hacia el final.'
      )
    ).toBe('es');

    expect(
      detectLanguage(
        'No entanto, através da leitura ativa em português, não apenas ampliamos vocabulário, mas também percebemos conexões.'
      )
    ).toBe('pt');
  });
});

describe('Multilingual Cloze Engine', () => {
  it('extracts multi-word connectors and builds 4 capitalized multiple-choice options', () => {
    const blocks = parsePlainTextToBlocks(
      'Sin embargo, la lectura constante mejora la memoria. Por lo tanto, conviene practicar cada tarde.'
    );
    const processed = processBlocksWithCloze(blocks, {
      language: 'es',
      targetMode: 'discourse-only',
      density: 'high',
      everyN: 7,
    });

    const blanks = processed[0].tokens.filter(
      (t): t is ClozeBlankToken => t.type === 'blank'
    );
    expect(blanks.length).toBeGreaterThanOrEqual(2);
    expect(blanks[0].answer).toBe('Sin embargo');
    expect(blanks[0].options).toHaveLength(4);
    expect(blanks[0].options).toContain('Sin embargo');
    // Every option should match initial capital letter of "Sin embargo"
    for (const opt of blanks[0].options) {
      expect(opt[0]).toBe(opt[0].toUpperCase());
    }
  });

  it('supports Portuguese and English connectors as well as manual {{...}} markers', () => {
    const ptBlocks = parsePlainTextToBlocks(
      'Estudou bastante; no entanto, precisava de {{contexto}} real.'
    );
    const processed = processBlocksWithCloze(ptBlocks, {
      language: 'pt',
      targetMode: 'discourse-only',
      density: 'high',
      everyN: 6,
    });

    const blanks = processed[0].tokens.filter(
      (t): t is ClozeBlankToken => t.type === 'blank'
    );
    const answers = blanks.map((b) => b.answer);
    expect(answers).toContain('no entanto');
    expect(answers).toContain('contexto');
  });

  it('validates typed answers with optional accent tolerance', () => {
    expect(checkBlankAnswer('além disso', 'Além disso', false)).toBe(true);
    expect(checkBlankAnswer('alem disso', 'Além disso', true)).toBe(true);
    expect(checkBlankAnswer('alem disso', 'Além disso', false)).toBe(false);
  });
});

describe('Document Parsers (TXT, MD, EPUB, PDF, Paste)', () => {
  it('parses Markdown headings, quotes, list items, and strips inline syntax', () => {
    const md = `# Capítulo Uno\n\nTexto con **énfasis** y [enlace](https://example.com).\n\n> Una cita breve\n\n- Primer punto`;
    const blocks = parseMarkdownToBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual([
      'heading',
      'paragraph',
      'quote',
      'list-item',
    ]);
    expect(blocks[1].text).toBe('Texto con énfasis y enlace.');
  });

  it('parses pasted content and detects language metadata', () => {
    const doc = parsePastedContent(
      'Although isolated flashcards are popular, reading full chapters is far more engaging.',
      'My English Note'
    );
    expect(doc.title).toBe('My English Note');
    expect(doc.detectedLanguage).toBe('en');
    expect(doc.blocks).toHaveLength(1);
  });

  it('parses an EPUB archive respecting OPF spine reading order', async () => {
    const zip = new JSZip();
    zip.file(
      'META-INF/container.xml',
      `<?xml version="1.0"?>
      <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <rootfiles>
          <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
        </rootfiles>
      </container>`
    );
    zip.file(
      'OEBPS/content.opf',
      `<?xml version="1.0" encoding="utf-8"?>
      <package xmlns="http://www.idpf.org/2007/opf" version="3.0">
        <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
          <dc:title>Livro de Teste EPUB</dc:title>
        </metadata>
        <manifest>
          <item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
          <item id="c2" href="ch2.xhtml" media-type="application/xhtml+xml"/>
        </manifest>
        <spine>
          <itemref idref="c1"/>
          <itemref idref="c2"/>
        </spine>
      </package>`
    );
    zip.file(
      'OEBPS/ch1.xhtml',
      `<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Capítulo 1</h1><p>No entanto, o primeiro parágrafo abre a história.</p></body></html>`
    );
    zip.file(
      'OEBPS/ch2.xhtml',
      `<html xmlns="http://www.w3.org/1999/xhtml"><body><h2>Capítulo 2</h2><p>Portanto, o segundo capítulo continua o texto.</p></body></html>`
    );

    const buffer = await zip.generateAsync({ type: 'arraybuffer' });
    const parsed = await parseEpubToBlocks(buffer);
    expect(parsed.title).toBe('Livro de Teste EPUB');
    expect(parsed.blocks).toHaveLength(4);
    expect(parsed.blocks[1].text).toContain('No entanto');
    expect(parsed.blocks[3].text).toContain('Portanto');
  });

  it('extracts text blocks from a PDF buffer', async () => {
    const pdfBuffer = buildMinimalValidPdf('However reading context matters.');
    const blocks = await parsePdfToBlocks(pdfBuffer);
    expect(blocks.length).toBeGreaterThanOrEqual(1);
    expect(blocks[0].text).toContain('However reading context matters.');
  });
});

describe('Reader Settings UI (Stepped Sliders & Font Families)', () => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

  const baseSettings: ReaderSettings = {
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
    enableAudioTTS: false,
  };

  const sampleDoc: ParsedDocument = {
    id: 'doc-ui-test',
    title: 'Texto de Prueba',
    sourceFormat: 'txt',
    blocks: [{ id: 'b-1', type: 'paragraph', text: 'Sin embargo, leemos mejor así.' }],
    detectedLanguage: 'es',
    wordCount: 5,
  };

  it('renders effort-style stepped sliders for density, font size, and line width plus font family selector', () => {
    const patches: Array<Partial<ReaderSettings>> = [];
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(ReaderToolbar, {
          document: sampleDoc,
          effectiveLanguage: 'es',
          settings: baseSettings,
          onUpdateSettings: (patch) => patches.push(patch),
          stats: {
            totalBlanks: 1,
            answeredCorrect: 0,
            revealedCount: 0,
            accuracy: 100,
            streak: 0,
          },
          onOpenLoader: () => {},
          onResetAnswers: () => {},
          onRegenerateBlanks: () => {},
        })
      );
    });

    // Open settings drawer
    const settingsBtn = container.querySelector('.btn-settings') as HTMLButtonElement;
    expect(settingsBtn).not.toBeNull();
    act(() => {
      settingsBtn.click();
    });

    // Verify all 3 stepped sliders and their active detail badges render
    const densitySlider = container.querySelector('#slider-density') as HTMLInputElement;
    const fontSizeSlider = container.querySelector('#slider-font-size') as HTMLInputElement;
    const lineWidthSlider = container.querySelector('#slider-line-width') as HTMLInputElement;
    expect(densitySlider).not.toBeNull();
    expect(fontSizeSlider).not.toBeNull();
    expect(lineWidthSlider).not.toBeNull();
    expect(container.textContent).toContain('Media · Equilibrada');
    expect(container.textContent).toContain('Medio · 18 px');
    expect(container.textContent).toContain('Normal · 820 px');

    // Slide line width to index 3 ('xwide')
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )?.set;
    act(() => {
      nativeInputValueSetter?.call(lineWidthSlider, '3');
      lineWidthSlider.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(patches).toContainEqual({ lineWidth: 'xwide' });

    // Click a stepped tick button directly ('Extra' -> fontSize: 'xl')
    const tickButtons = Array.from(
      container.querySelectorAll('.stepped-slider__tick')
    ) as HTMLButtonElement[];
    const extraTick = tickButtons.find((b) => b.textContent === 'Extra');
    expect(extraTick).toBeDefined();
    act(() => {
      extraTick?.click();
    });
    expect(patches).toContainEqual({ fontSize: 'xl' });

    // Click 'Alta' tick on density slider
    const highDensityTick = tickButtons.find((b) => b.textContent === 'Alta');
    expect(highDensityTick).toBeDefined();
    act(() => {
      highDensityTick?.click();
    });
    expect(patches).toContainEqual({ density: 'high' });

    // Verify all 5 font families exist and selecting Jost / Times New Roman dispatches fontFamily
    const fontSelect = container.querySelector('#select-font-family') as HTMLSelectElement;
    expect(fontSelect).not.toBeNull();
    const optionValues = Array.from(fontSelect.options).map((o) => o.value);
    expect(optionValues).toEqual([
      'charter',
      'helvetica',
      'open-sans',
      'times-new-roman',
      'jost',
    ]);

    const nativeSelectSetter = Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      'value'
    )?.set;
    for (const family of ['helvetica', 'open-sans', 'times-new-roman', 'jost'] as const) {
      act(() => {
        nativeSelectSetter?.call(fontSelect, family);
        fontSelect.dispatchEvent(new Event('change', { bubbles: true }));
      });
      expect(patches).toContainEqual({ fontFamily: family });
    }

    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('applies selected reader-font-* and width-* classes on ReaderView', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const processed = processBlocksWithCloze(sampleDoc.blocks, {
      language: 'es',
      targetMode: 'connectors',
      density: 'medium',
      everyN: 7,
    });

    act(() => {
      root.render(
        React.createElement(ReaderView, {
          documentId: sampleDoc.id,
          blocks: processed,
          settings: {
            ...baseSettings,
            fontFamily: 'jost',
            lineWidth: 'xwide',
            fontSize: 'lg',
          },
          effectiveLanguage: 'es',
          attempts: {},
          activeBlankId: null,
          onActivateBlank: () => {},
          onDeactivateBlank: () => {},
          onSelectOption: () => {},
          onTypeChange: () => {},
          onSubmitTyped: () => {},
          onToggleHint: () => {},
          onRevealBlank: () => {},
          onRevealBatch: () => {},
        })
      );
    });

    const mainEl = container.querySelector('main.reader-main');
    expect(mainEl).not.toBeNull();
    expect(mainEl?.classList.contains('reader-font-jost')).toBe(true);
    expect(mainEl?.classList.contains('width-xwide')).toBe(true);
    expect(mainEl?.classList.contains('font-lg')).toBe(true);

    act(() => {
      root.unmount();
    });
    container.remove();
  });
});
