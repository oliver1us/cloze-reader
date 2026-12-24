import { ParsedDocument, SourceFormat, TextBlock } from '../types/reader';
import { detectLanguage } from '../cloze/languageDetector';
import { countWords, parsePlainTextToBlocks } from './txtParser';
import { parseMarkdownToBlocks } from './mdParser';
import { parsePdfToBlocks } from './pdfParser';
import { parseEpubToBlocks } from './epubParser';

export { parsePlainTextToBlocks, parseMarkdownToBlocks, parsePdfToBlocks, parseEpubToBlocks, countWords };

function stripExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/, '').trim() || 'Documento sin título';
}

export function buildParsedDocument(
  title: string,
  sourceFormat: SourceFormat,
  blocks: TextBlock[]
): ParsedDocument {
  const sampleText = blocks
    .slice(0, 25)
    .map((b) => b.text)
    .join(' ');
  const detectedLanguage = detectLanguage(sampleText);

  return {
    id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    sourceFormat,
    blocks,
    detectedLanguage,
    wordCount: countWords(blocks),
  };
}

export async function parseUploadedFile(file: File): Promise<ParsedDocument> {
  const lowerName = file.name.toLowerCase();
  const baseTitle = stripExtension(file.name);

  if (lowerName.endsWith('.md') || lowerName.endsWith('.markdown')) {
    const text = await file.text();
    const blocks = parseMarkdownToBlocks(text, 'md');
    const firstHeading = blocks.find((b) => b.type === 'heading' && b.level === 1)?.text;
    return buildParsedDocument(firstHeading || baseTitle, 'md', blocks);
  }

  if (lowerName.endsWith('.txt')) {
    const text = await file.text();
    const blocks = parsePlainTextToBlocks(text, 'txt');
    return buildParsedDocument(baseTitle, 'txt', blocks);
  }

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const buffer = await file.arrayBuffer();
    const blocks = await parsePdfToBlocks(buffer, 'pdf');
    return buildParsedDocument(baseTitle, 'pdf', blocks);
  }

  if (lowerName.endsWith('.epub') || file.type === 'application/epub+zip') {
    const buffer = await file.arrayBuffer();
    const { title, blocks } = await parseEpubToBlocks(buffer, 'epub');
    return buildParsedDocument(title || baseTitle, 'epub', blocks);
  }

  throw new Error(
    `Formato de archivo no soportado (${file.name}). Usa archivos .txt, .md, .pdf o .epub.`
  );
}

export function parsePastedContent(rawText: string, customTitle?: string): ParsedDocument {
  // Detect whether pasted content looks like Markdown (headings, quotes, bullets)
  const looksLikeMarkdown = /^(#{1,6}\s+|>\s+|[-*+]\s+\S)/m.test(rawText);
  const blocks = looksLikeMarkdown
    ? parseMarkdownToBlocks(rawText, 'paste')
    : parsePlainTextToBlocks(rawText, 'paste');

  const firstHeading = blocks.find((b) => b.type === 'heading')?.text;
  const fallbackTitle =
    customTitle?.trim() ||
    firstHeading ||
    (blocks[0]?.text.slice(0, 48) + (blocks[0] && blocks[0].text.length > 48 ? '…' : '')) ||
    'Texto pegado';

  return buildParsedDocument(fallbackTitle, 'paste', blocks);
}
