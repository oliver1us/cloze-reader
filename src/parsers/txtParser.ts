import { TextBlock } from '../types/reader';

export function countWords(blocks: TextBlock[]): number {
  let total = 0;
  for (const block of blocks) {
    const words = block.text.trim().split(/\s+/).filter(Boolean);
    total += words.length;
  }
  return total;
}

export function parsePlainTextToBlocks(rawText: string, idPrefix = 'txt'): TextBlock[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  // Split by blank lines first; if the text only uses single line breaks for long lines, split by single newline
  let rawChunks = normalized.split(/\n\s*\n+/);
  if (rawChunks.length === 1 && normalized.includes('\n')) {
    rawChunks = normalized.split(/\n+/);
  }

  const blocks: TextBlock[] = [];
  rawChunks.forEach((chunk) => {
    const cleaned = chunk
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (!cleaned) return;

    blocks.push({
      id: `${idPrefix}-${blocks.length + 1}`,
      type: 'paragraph',
      text: cleaned,
    });
  });

  return blocks;
}
