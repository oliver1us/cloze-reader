import { TextBlock } from '../types/reader';

function stripInlineMarkdown(text: string): string {
  return text
    // Images ![alt](url) -> alt
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    // Links [text](url) -> text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Inline code `code` -> code
    .replace(/`([^`]+)`/g, '$1')
    // Bold/italic **text**, __text__, *text*, _text_
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/(^|\s)_([^_]+)_(?=\s|[.,;:!?]|$)/g, '$1$2')
    // Strikethrough ~~text~~
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function parseMarkdownToBlocks(rawMarkdown: string, idPrefix = 'md'): TextBlock[] {
  const lines = rawMarkdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const blocks: TextBlock[] = [];
  let paragraphBuffer: string[] = [];
  let inCodeFence = false;
  let currentChapter: string | undefined;

  const flushParagraph = () => {
    if (paragraphBuffer.length === 0) return;
    const joined = stripInlineMarkdown(paragraphBuffer.join(' '));
    paragraphBuffer = [];
    if (!joined) return;
    blocks.push({
      id: `${idPrefix}-${blocks.length + 1}`,
      type: 'paragraph',
      text: joined,
      chapter: currentChapter,
    });
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    // Skip fenced code blocks or treat them cleanly
    if (trimmed.startsWith('```')) {
      flushParagraph();
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) {
      continue;
    }

    // Blank line or horizontal rule
    if (!trimmed || /^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushParagraph();
      continue;
    }

    // Heading: # .. ######
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      const level = Math.min(headingMatch[1].length, 3);
      const headingText = stripInlineMarkdown(headingMatch[2]);
      if (headingText) {
        if (level <= 2) {
          currentChapter = headingText;
        }
        blocks.push({
          id: `${idPrefix}-${blocks.length + 1}`,
          type: 'heading',
          level,
          text: headingText,
          chapter: currentChapter,
        });
      }
      continue;
    }

    // Blockquote: > ...
    const quoteMatch = trimmed.match(/^>\s*(.+)$/);
    if (quoteMatch) {
      flushParagraph();
      const quoteText = stripInlineMarkdown(quoteMatch[1]);
      if (quoteText) {
        blocks.push({
          id: `${idPrefix}-${blocks.length + 1}`,
          type: 'quote',
          text: quoteText,
          chapter: currentChapter,
        });
      }
      continue;
    }

    // Unordered or ordered list item
    const listMatch = trimmed.match(/^(?:[-*+]|\d+\.)\s+(.+)$/);
    if (listMatch) {
      flushParagraph();
      const itemText = stripInlineMarkdown(listMatch[1]);
      if (itemText) {
        blocks.push({
          id: `${idPrefix}-${blocks.length + 1}`,
          type: 'list-item',
          text: itemText,
          chapter: currentChapter,
        });
      }
      continue;
    }

    paragraphBuffer.push(trimmed);
  }

  flushParagraph();
  return blocks;
}
