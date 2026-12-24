import JSZip from 'jszip';
import { TextBlock } from '../types/reader';

function resolveRelativePath(baseFilePath: string, relativeHref: string): string {
  const cleanHref = decodeURIComponent(relativeHref.split('#')[0].split('?')[0]);
  const baseParts = baseFilePath.split('/');
  baseParts.pop(); // remove filename

  for (const part of cleanHref.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      baseParts.pop();
    } else {
      baseParts.push(part);
    }
  }
  return baseParts.join('/');
}

function extractBlocksFromHtmlDocument(
  htmlString: string,
  idPrefix: string,
  startIndex: number,
  fallbackChapter?: string
): { blocks: TextBlock[]; chapterTitle?: string } {
  const parser = new DOMParser();
  // Try XHTML first, fallback to text/html if malformed XML
  let doc = parser.parseFromString(htmlString, 'application/xhtml+xml');
  if (doc.querySelector('parsererror')) {
    doc = parser.parseFromString(htmlString, 'text/html');
  }

  // Remove non-readable elements
  doc.querySelectorAll('script, style, svg, nav, noscript, head').forEach((el) => el.remove());

  const blocks: TextBlock[] = [];
  let currentChapter = fallbackChapter;

  const blockSelector = 'h1, h2, h3, h4, p, blockquote, li';
  const elements = Array.from(doc.querySelectorAll(blockSelector));

  for (const el of elements) {
    // Avoid double-extracting <p> nested inside <blockquote> or <li>
    const parentBlock = el.parentElement?.closest(blockSelector);
    if (parentBlock && (parentBlock.tagName.toLowerCase() === 'blockquote' || parentBlock.tagName.toLowerCase() === 'li')) {
      continue;
    }

    const rawText = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!rawText) continue;

    const tag = el.tagName.toLowerCase();
    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const level = Number(tag.slice(1));
      if (level <= 2 || !currentChapter) {
        currentChapter = rawText;
      }
      blocks.push({
        id: `${idPrefix}-${startIndex + blocks.length + 1}`,
        type: 'heading',
        level: Math.min(level, 3),
        text: rawText,
        chapter: currentChapter,
      });
    } else if (tag === 'blockquote') {
      blocks.push({
        id: `${idPrefix}-${startIndex + blocks.length + 1}`,
        type: 'quote',
        text: rawText,
        chapter: currentChapter,
      });
    } else if (tag === 'li') {
      blocks.push({
        id: `${idPrefix}-${startIndex + blocks.length + 1}`,
        type: 'list-item',
        text: rawText,
        chapter: currentChapter,
      });
    } else {
      blocks.push({
        id: `${idPrefix}-${startIndex + blocks.length + 1}`,
        type: 'paragraph',
        text: rawText,
        chapter: currentChapter,
      });
    }
  }

  // Fallback for non-semantic EPUBs that wrap text directly in <div> or <body>
  if (blocks.length === 0 && doc.body) {
    const bodyLines = (doc.body.textContent ?? '')
      .split(/\n+/)
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    for (const line of bodyLines) {
      blocks.push({
        id: `${idPrefix}-${startIndex + blocks.length + 1}`,
        type: 'paragraph',
        text: line,
        chapter: currentChapter,
      });
    }
  }

  return { blocks, chapterTitle: currentChapter };
}

export async function parseEpubToBlocks(
  arrayBuffer: ArrayBuffer,
  idPrefix = 'epub'
): Promise<{ title?: string; blocks: TextBlock[] }> {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const parser = new DOMParser();

  // 1. Locate OPF package via META-INF/container.xml
  let opfPath: string | null = null;
  const containerFile = zip.file('META-INF/container.xml');
  if (containerFile) {
    const containerXml = await containerFile.async('text');
    const containerDoc = parser.parseFromString(containerXml, 'application/xml');
    const rootfile = containerDoc.querySelector('rootfile');
    opfPath = rootfile?.getAttribute('full-path') ?? null;
  }

  // Fallback: find any .opf file in the archive
  if (!opfPath) {
    const opfEntry = Object.keys(zip.files).find((name) => name.toLowerCase().endsWith('.opf'));
    opfPath = opfEntry ?? null;
  }

  let bookTitle: string | undefined;
  const spineFilePaths: string[] = [];

  if (opfPath && zip.file(opfPath)) {
    const opfXml = await zip.file(opfPath)!.async('text');
    const opfDoc = parser.parseFromString(opfXml, 'application/xml');

    const titleEl =
      opfDoc.getElementsByTagName('dc:title')[0] ?? opfDoc.querySelector('title');
    if (titleEl?.textContent?.trim()) {
      bookTitle = titleEl.textContent.trim();
    }

    // Build manifest lookup: id -> resolved zip path
    const manifestMap = new Map<string, { href: string; mediaType: string }>();
    Array.from(opfDoc.querySelectorAll('manifest > item, item')).forEach((item) => {
      const id = item.getAttribute('id');
      const href = item.getAttribute('href');
      const mediaType = item.getAttribute('media-type') ?? '';
      if (id && href) {
        manifestMap.set(id, {
          href: resolveRelativePath(opfPath!, href),
          mediaType,
        });
      }
    });

    // Traverse spine in reading order
    Array.from(opfDoc.querySelectorAll('spine > itemref, itemref')).forEach((itemref) => {
      const idref = itemref.getAttribute('idref');
      const linear = itemref.getAttribute('linear');
      if (linear === 'no') return;
      if (idref && manifestMap.has(idref)) {
        const entry = manifestMap.get(idref)!;
        if (
          entry.mediaType.includes('html') ||
          /\.(x?html?|htm|xml)$/i.test(entry.href)
        ) {
          spineFilePaths.push(entry.href);
        }
      }
    });
  }

  // Fallback if OPF spine was empty: sort HTML/XHTML files naturally
  if (spineFilePaths.length === 0) {
    Object.keys(zip.files)
      .filter(
        (name) =>
          /\.(x?html?|htm)$/i.test(name) &&
          !name.toLowerCase().includes('nav.') &&
          !name.toLowerCase().includes('toc.')
      )
      .sort()
      .forEach((name) => spineFilePaths.push(name));
  }

  const allBlocks: TextBlock[] = [];
  let runningChapter: string | undefined;

  for (const chapterPath of spineFilePaths) {
    // Match exact path or case-insensitive fallback inside zip
    let zipEntry = zip.file(chapterPath);
    if (!zipEntry) {
      const matchingKey = Object.keys(zip.files).find(
        (k) => k.toLowerCase() === chapterPath.toLowerCase()
      );
      if (matchingKey) {
        zipEntry = zip.file(matchingKey);
      }
    }
    if (!zipEntry) continue;

    const htmlContent = await zipEntry.async('text');
    const { blocks, chapterTitle } = extractBlocksFromHtmlDocument(
      htmlContent,
      idPrefix,
      allBlocks.length,
      runningChapter
    );
    if (chapterTitle) {
      runningChapter = chapterTitle;
    }
    allBlocks.push(...blocks);
  }

  return { title: bookTitle, blocks: allBlocks };
}
