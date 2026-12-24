import { SupportedLanguage } from '../types/reader';

const LANGUAGE_MARKERS: Record<SupportedLanguage, string[]> = {
  en: [
    'the',
    'and',
    'that',
    'with',
    'from',
    'this',
    'have',
    'has',
    'had',
    'they',
    'which',
    'would',
    'there',
    'their',
    'about',
    'through',
    'however',
    'although',
    'between',
    'because',
    'is',
    'are',
    'was',
    'were',
    'of',
    'to',
    'in',
    'for',
    'on',
    'at',
    'by',
    'not',
    'more',
    'into',
    'than',
    'when',
    'while',
  ],
  es: [
    'el',
    'la',
    'los',
    'las',
    'del',
    'una',
    'uno',
    'con',
    'para',
    'pero',
    'sus',
    'este',
    'esta',
    'estos',
    'estas',
    'entre',
    'cuando',
    'también',
    'aunque',
    'hacia',
    'según',
    'embargo',
    'además',
    'es',
    'son',
    'muy',
    'sin',
    'hasta',
    'desde',
    'sobre',
    'porque',
  ],
  pt: [
    'não',
    'uma',
    'uns',
    'umas',
    'com',
    'para',
    'mais',
    'mas',
    'seus',
    'suas',
    'isso',
    'isto',
    'pelo',
    'pela',
    'pelos',
    'pelas',
    'também',
    'embora',
    'entanto',
    'através',
    'ainda',
    'então',
    'são',
    'muito',
    'sem',
    'até',
    'após',
    'dos',
    'das',
    'você',
    'enquanto',
    'portanto',
  ],
};

export function detectLanguage(text: string): SupportedLanguage {
  const sample = text.slice(0, 4000).toLowerCase();
  if (!sample.trim()) return 'es';

  const scores: Record<SupportedLanguage, number> = {
    en: 0,
    es: 0,
    pt: 0,
  };

  // Exclusive character & morphological signals distinguishing PT, ES, and EN
  const ptSignals = (sample.match(/[ãõçêôâ]|nh|lh|ções\b|ção\b/g) || []).length;
  const esSignals = (sample.match(/[ñ¿¡]|ción\b|ciones\b/g) || []).length;
  const enSignals = (sample.match(/\b\w+ing\b|\bth(?:e|is|at|ere|eir|rough|ough)\b/g) || []).length;

  scores.pt += ptSignals * 2.5;
  scores.es += esSignals * 2.5;
  scores.en += enSignals * 1.4;

  const words = sample
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const markerSets: Record<SupportedLanguage, Set<string>> = {
    en: new Set(LANGUAGE_MARKERS.en),
    es: new Set(LANGUAGE_MARKERS.es),
    pt: new Set(LANGUAGE_MARKERS.pt),
  };

  for (const word of words) {
    if (markerSets.en.has(word)) scores.en += 1;
    if (markerSets.es.has(word)) scores.es += 1;
    if (markerSets.pt.has(word)) scores.pt += 1;
  }

  if (scores.en >= scores.es && scores.en >= scores.pt && scores.en > 0) {
    return 'en';
  }
  if (scores.pt > scores.es) {
    return 'pt';
  }
  return 'es';
}
