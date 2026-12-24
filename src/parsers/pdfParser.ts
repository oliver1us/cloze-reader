import { TextBlock } from '../types/reader';

// Lazy-load pdfjs-dist so initial page load remains fast and light
export async function parsePdfToBlocks(arrayBuffer: ArrayBuffer, idPrefix = 'pdf'): Promise<TextBlock[]> {
  const pdfjsLib = await import('pdfjs-dist');

  // Configure local bundled worker via Vite URL resolution when in a browser context
  if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
    isEvalSupported: false,
  });

  const pdf = await loadingTask.promise;
  const blocks: TextBlock[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    // Reconstruct lines based on Y coordinates and hasEOL flags
    const lines: string[] = [];
    let currentLine = '';
    let lastY: number | null = null;

    for (const item of content.items) {
      if (!('str' in item)) continue;
      const text = item.str;
      const y = Array.isArray(item.transform) ? item.transform[5] : null;
      const hasEOL = Boolean(item.hasEOL);

      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        currentLine = text;
      } else {
        if (currentLine && text && !currentLine.endsWith(' ') && !text.startsWith(' ')) {
          currentLine += ' ' + text;
        } else {
          currentLine += text;
        }
      }

      if (y !== null) {
        lastY = y;
      }

      if (hasEOL && currentLine.trim()) {
        lines.push(currentLine.trim());
        currentLine = '';
        lastY = null;
      }
    }

    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }

    // Merge lines into coherent paragraphs
    let paragraphAccumulator = '';
    const pageLabel = `Página ${pageNum}`;

    const flushAcc = () => {
      const cleaned = paragraphAccumulator
        .replace(/-\s+([a-záéíóúñãõçêôâà])/gi, '$1')
        .replace(/\s{2,}/g, ' ')
        .trim();
      paragraphAccumulator = '';
      if (!cleaned) return;
      // Skip bare page numbers
      if (/^\d{1,4}$/.test(cleaned)) return;

      blocks.push({
        id: `${idPrefix}-p${pageNum}-${blocks.length + 1}`,
        type: 'paragraph',
        text: cleaned,
        chapter: pageLabel,
      });
    };

    for (const line of lines) {
      if (!line) {
        flushAcc();
        continue;
      }

      if (!paragraphAccumulator) {
        paragraphAccumulator = line;
      } else {
        // Heuristic: if previous line ended with sentence-ending punctuation and next starts uppercase or line is short, start new paragraph
        const prevEndsSentence = /[.!?:»"”]$/.test(paragraphAccumulator);
        const nextStartsUpper = /^[A-ZÁÉÍÓÚÑÃÕÇ¡¿"«“]/.test(line);
        if (prevEndsSentence && nextStartsUpper && (paragraphAccumulator.length > 180 || line.length < 55)) {
          flushAcc();
          paragraphAccumulator = line;
        } else {
          paragraphAccumulator += ' ' + line;
        }
      }
    }

    flushAcc();
  }

  return blocks;
}
