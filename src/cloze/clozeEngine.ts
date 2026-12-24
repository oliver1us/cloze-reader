import {
  BlankCategory,
  ClozeBlankToken,
  ClozeDensity,
  ClozeTargetMode,
  ClozeToken,
  ProcessedBlock,
  SupportedLanguage,
  TextBlock,
} from '../types/reader';
import { CONNECTOR_LEXICONS } from './connectors';

export interface ClozeGenerationConfig {
  language: SupportedLanguage;
  targetMode: ClozeTargetMode;
  density: ClozeDensity;
  everyN: number;
  seedOffset?: number;
}

interface CandidateMatch {
  start: number;
  end: number;
  rawText: string;
  category: BlankCategory;
}

export function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function normalizeForComparison(value: string, ignoreAccents: boolean): string {
  const collapsed = value.trim().replace(/\s+/g, ' ').toLowerCase();
  return ignoreAccents ? stripAccents(collapsed) : collapsed;
}

export function checkBlankAnswer(
  userInput: string,
  expectedAnswer: string,
  ignoreAccents: boolean
): boolean {
  if (!userInput.trim()) return false;
  return (
    normalizeForComparison(userInput, ignoreAccents) ===
    normalizeForComparison(expectedAnswer, ignoreAccents)
  );
}

// Deterministic hash PRNG so options do not flicker on re-render
function hashString(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createSeededRandom(seedStr: string): () => number {
  let state = hashString(seedStr) || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function matchCapitalization(candidate: string, reference: string): string {
  if (!reference || !candidate) return candidate;
  if (reference === reference.toUpperCase() && reference !== reference.toLowerCase()) {
    return candidate.toUpperCase();
  }
  const firstChar = reference[0];
  if (firstChar === firstChar.toUpperCase() && firstChar !== firstChar.toLowerCase()) {
    return candidate[0].toUpperCase() + candidate.slice(1);
  }
  return candidate.toLowerCase();
}

export function buildHint(answer: string): string {
  const words = answer.trim().split(/\s+/);
  const masked = words
    .map((w) => {
      if (w.length <= 1) return w;
      return w[0] + '·'.repeat(Math.min(w.length - 1, 7));
    })
    .join(' ');
  return `${masked} (${answer.length})`;
}

function getPoolForCategory(
  language: SupportedLanguage,
  category: BlankCategory,
  documentWordPool: string[]
): string[] {
  const lexicon = CONNECTOR_LEXICONS[language];
  switch (category) {
    case 'discourse':
      return lexicon.discourse;
    case 'conjunction':
      return [...lexicon.conjunctions, ...lexicon.discourse.filter((d) => !d.includes(' '))];
    case 'preposition':
      return lexicon.prepositions;
    case 'manual':
    case 'nth-word':
    default:
      return documentWordPool.length >= 8
        ? documentWordPool
        : [...documentWordPool, ...lexicon.fallbackVocab, ...lexicon.discourse];
  }
}

function generateMultipleChoiceOptions(
  answer: string,
  category: BlankCategory,
  language: SupportedLanguage,
  documentWordPool: string[],
  seedKey: string
): string[] {
  const rand = createSeededRandom(seedKey);
  const rawPool = getPoolForCategory(language, category, documentWordPool);
  const normalizedAnswer = normalizeForComparison(answer, true);
  const isMultiWord = answer.trim().includes(' ');

  // Prefer distractors with similar structure (multi-word vs single-word, similar length)
  const filtered = rawPool.filter((item) => {
    const norm = normalizeForComparison(item, true);
    return norm && norm !== normalizedAnswer;
  });

  const scored = filtered.map((item) => {
    const sameWordStructure = item.includes(' ') === isMultiWord ? 0 : 4;
    const lenDiff = Math.abs(item.length - answer.length);
    return {
      item,
      score: sameWordStructure + lenDiff * 0.35 + rand() * 3.5,
    };
  });

  scored.sort((a, b) => a.score - b.score);

  const chosen: string[] = [];
  const seenNormalized = new Set<string>([normalizedAnswer]);

  for (const entry of scored) {
    const norm = normalizeForComparison(entry.item, true);
    if (seenNormalized.has(norm)) continue;
    seenNormalized.add(norm);
    chosen.push(matchCapitalization(entry.item, answer));
    if (chosen.length === 3) break;
  }

  // Fallback if pool had fewer than 3 distinct items
  const emergencyPool = [
    ...CONNECTOR_LEXICONS[language].discourse,
    ...CONNECTOR_LEXICONS[language].prepositions,
    ...CONNECTOR_LEXICONS[language].fallbackVocab,
  ];
  for (const fallback of emergencyPool) {
    if (chosen.length >= 3) break;
    const norm = normalizeForComparison(fallback, true);
    if (!seenNormalized.has(norm)) {
      seenNormalized.add(norm);
      chosen.push(matchCapitalization(fallback, answer));
    }
  }

  const allOptions = [answer, ...chosen];
  // Fisher-Yates deterministic shuffle
  for (let i = allOptions.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [allOptions[i], allOptions[j]] = [allOptions[j], allOptions[i]];
  }

  return allOptions;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getMinCharGapForDensity(density: ClozeDensity): number {
  switch (density) {
    case 'low':
      return 85;
    case 'medium':
      return 40;
    case 'high':
      return 6;
  }
}

function buildConnectorRegexList(
  language: SupportedLanguage,
  targetMode: ClozeTargetMode
): Array<{ phrase: string; category: BlankCategory; regex: RegExp }> {
  const lexicon = CONNECTOR_LEXICONS[language];
  const entries: Array<{ phrase: string; category: BlankCategory }> = [];

  if (targetMode === 'discourse-only') {
    lexicon.discourse.forEach((p) => entries.push({ phrase: p, category: 'discourse' }));
  } else if (targetMode === 'prepositions') {
    lexicon.prepositions.forEach((p) => entries.push({ phrase: p, category: 'preposition' }));
    lexicon.conjunctions.forEach((p) => entries.push({ phrase: p, category: 'conjunction' }));
  } else {
    // 'connectors' -> full rich set (discourse + conjunctions + prepositions)
    lexicon.discourse.forEach((p) => entries.push({ phrase: p, category: 'discourse' }));
    lexicon.conjunctions.forEach((p) => entries.push({ phrase: p, category: 'conjunction' }));
    lexicon.prepositions.forEach((p) => entries.push({ phrase: p, category: 'preposition' }));
  }

  // Sort longest phrases first so "por lo tanto" matches before "por" or "para"
  entries.sort((a, b) => b.phrase.length - a.phrase.length);

  return entries.map(({ phrase, category }) => {
    const pattern = phrase
      .split(/\s+/)
      .map((part) => escapeRegex(part))
      .join('\\s+');
    // Unicode-aware word boundaries
    const regex = new RegExp(`(?<!\\p{L})(${pattern})(?!\\p{L})`, 'giu');
    return { phrase, category, regex };
  });
}

function extractDocumentWordPool(blocks: TextBlock[]): string[] {
  const freq = new Map<string, string>();
  for (const block of blocks.slice(0, 60)) {
    const matches = block.text.match(/\p{L}{4,14}/gu);
    if (!matches) continue;
    for (const word of matches) {
      const lower = word.toLowerCase();
      if (!freq.has(lower)) {
        freq.set(lower, lower);
      }
      if (freq.size >= 180) break;
    }
    if (freq.size >= 180) break;
  }
  return Array.from(freq.values());
}

function tokenizeBlockText(
  block: TextBlock,
  config: ClozeGenerationConfig,
  compiledPatterns: Array<{ phrase: string; category: BlankCategory; regex: RegExp }>,
  documentWordPool: string[]
): ClozeToken[] {
  const rawText = block.text;
  if (!rawText.trim()) {
    return [{ type: 'text', value: rawText }];
  }

  // 1. First extract any manual {{cloze}} markers; keep track of transformed string & manual spans
  const manualSpans: CandidateMatch[] = [];
  let cleanText = '';
  let cursor = 0;
  const manualRegex = /\{\{([^{}]+)\}\}/g;
  let manualMatch: RegExpExecArray | null;

  while ((manualMatch = manualRegex.exec(rawText)) !== null) {
    cleanText += rawText.slice(cursor, manualMatch.index);
    const answerValue = manualMatch[1].trim();
    if (answerValue) {
      const start = cleanText.length;
      cleanText += answerValue;
      const end = cleanText.length;
      manualSpans.push({
        start,
        end,
        rawText: answerValue,
        category: 'manual',
      });
    }
    cursor = manualMatch.index + manualMatch[0].length;
  }
  cleanText += rawText.slice(cursor);

  // Headings only use manual {{...}} blanks so chapter titles remain legible
  if (block.type === 'heading' && manualSpans.length === 0) {
    return [{ type: 'text', value: cleanText }];
  }

  const occupied = (start: number, end: number, spans: CandidateMatch[], minGap = 0): boolean =>
    spans.some((s) => start < s.end + minGap && end + minGap > s.start);

  const selectedMatches: CandidateMatch[] = [...manualSpans];

  if (block.type !== 'heading') {
    if (config.targetMode === 'every-n') {
      const step = Math.max(3, config.everyN || 7);
      const wordRegex = /\p{L}+/gu;
      let wordMatch: RegExpExecArray | null;
      let eligibleCounter = (hashString(`${block.id}-${config.seedOffset ?? 0}`) % step);

      while ((wordMatch = wordRegex.exec(cleanText)) !== null) {
        const word = wordMatch[0];
        const start = wordMatch.index;
        const end = start + word.length;
        if (word.length < 4) continue;
        if (occupied(start, end, selectedMatches, 2)) continue;

        eligibleCounter++;
        if (eligibleCounter >= step) {
          eligibleCounter = 0;
          selectedMatches.push({
            start,
            end,
            rawText: word,
            category: 'nth-word',
          });
        }
      }
    } else {
      // Connector modes: collect non-overlapping connector candidates prioritizing discourse > conjunction > preposition & longest first
      const allCandidates: CandidateMatch[] = [];

      for (const { category, regex } of compiledPatterns) {
        regex.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = regex.exec(cleanText)) !== null) {
          const matchedStr = m[1];
          const start = m.index;
          const end = start + matchedStr.length;
          if (occupied(start, end, allCandidates, 0) || occupied(start, end, manualSpans, 0)) {
            continue;
          }
          allCandidates.push({
            start,
            end,
            rawText: matchedStr,
            category,
          });
        }
      }

      // Sort candidates in reading order so spacing is applied naturally left-to-right,
      // while preferring discourse markers when two candidates compete nearby
      const minGap = getMinCharGapForDensity(config.density);
      const categoryPriority: Record<BlankCategory, number> = {
        manual: 0,
        discourse: 1,
        conjunction: 2,
        preposition: 3,
        'nth-word': 4,
      };

      const prioritized = [...allCandidates].sort((a, b) => {
        const prioDiff = categoryPriority[a.category] - categoryPriority[b.category];
        if (prioDiff !== 0 && Math.abs(a.start - b.start) < minGap) {
          return prioDiff;
        }
        return a.start - b.start;
      });

      for (const cand of prioritized) {
        if (!occupied(cand.start, cand.end, selectedMatches, minGap)) {
          selectedMatches.push(cand);
        }
      }
    }
  }

  if (selectedMatches.length === 0) {
    return [{ type: 'text', value: cleanText }];
  }

  selectedMatches.sort((a, b) => a.start - b.start);

  const tokens: ClozeToken[] = [];
  let pos = 0;

  selectedMatches.forEach((match, idx) => {
    if (match.start > pos) {
      tokens.push({
        type: 'text',
        value: cleanText.slice(pos, match.start),
      });
    }

    const blankId = `${block.id}-b${idx}-${match.start}`;
    const seedKey = `${blankId}-${config.seedOffset ?? 0}-${config.targetMode}`;
    const options = generateMultipleChoiceOptions(
      match.rawText,
      match.category,
      config.language,
      documentWordPool,
      seedKey
    );

    const blankToken: ClozeBlankToken = {
      type: 'blank',
      id: blankId,
      answer: match.rawText,
      normalizedAnswer: normalizeForComparison(match.rawText, false),
      category: match.category,
      options,
      hint: buildHint(match.rawText),
    };

    tokens.push(blankToken);
    pos = match.end;
  });

  if (pos < cleanText.length) {
    tokens.push({
      type: 'text',
      value: cleanText.slice(pos),
    });
  }

  return tokens;
}

export function processBlocksWithCloze(
  blocks: TextBlock[],
  config: ClozeGenerationConfig
): ProcessedBlock[] {
  const compiledPatterns =
    config.targetMode === 'every-n'
      ? []
      : buildConnectorRegexList(config.language, config.targetMode);
  const documentWordPool = extractDocumentWordPool(blocks);

  return blocks.map((block) => {
    const tokens = tokenizeBlockText(block, config, compiledPatterns, documentWordPool);
    const blankCount = tokens.reduce((acc, t) => (t.type === 'blank' ? acc + 1 : acc), 0);
    return {
      ...block,
      tokens,
      blankCount,
    };
  });
}
