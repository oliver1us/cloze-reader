export type SupportedLanguage = 'en' | 'es' | 'pt';

export type LanguageSelection = 'auto' | SupportedLanguage;

export type SourceFormat = 'txt' | 'md' | 'pdf' | 'epub' | 'paste' | 'sample';

export type BlockType = 'heading' | 'paragraph' | 'quote' | 'list-item';

export interface TextBlock {
  id: string;
  type: BlockType;
  text: string;
  level?: number;
  chapter?: string;
}

export interface ParsedDocument {
  id: string;
  title: string;
  sourceFormat: SourceFormat;
  blocks: TextBlock[];
  detectedLanguage: SupportedLanguage;
  wordCount: number;
}

export type ClozeTargetMode =
  | 'connectors'
  | 'discourse-only'
  | 'prepositions'
  | 'every-n';

export type ClozeAnswerMode = 'multiple-choice' | 'typing';

export type ClozeDensity = 'low' | 'medium' | 'high';

export type ReaderLayoutMode = 'pagination' | 'infinite-scroll';

export type ReaderTheme = 'light' | 'sepia' | 'dark';

export type FontSizeOption = 'sm' | 'md' | 'lg' | 'xl';

export type LineWidthOption = 'narrow' | 'normal' | 'wide' | 'xwide';

export type ReaderFontFamily =
  | 'charter'
  | 'helvetica'
  | 'open-sans'
  | 'times-new-roman'
  | 'jost';

export interface ReaderSettings {
  layoutMode: ReaderLayoutMode;
  blocksPerPage: number;
  language: LanguageSelection;
  targetMode: ClozeTargetMode;
  answerMode: ClozeAnswerMode;
  density: ClozeDensity;
  everyN: number;
  ignoreAccents: boolean;
  fontSize: FontSizeOption;
  fontFamily: ReaderFontFamily;
  lineWidth: LineWidthOption;
  theme: ReaderTheme;
  enableAudioTTS: boolean;
}

export type BlankCategory =
  | 'discourse'
  | 'preposition'
  | 'conjunction'
  | 'nth-word'
  | 'manual';

export interface TextSegmentToken {
  type: 'text';
  value: string;
}

export interface ClozeBlankToken {
  type: 'blank';
  id: string;
  answer: string;
  normalizedAnswer: string;
  category: BlankCategory;
  options: string[];
  hint: string;
}

export type ClozeToken = TextSegmentToken | ClozeBlankToken;

export interface ProcessedBlock extends TextBlock {
  tokens: ClozeToken[];
  blankCount: number;
}

export type AttemptStatus = 'unanswered' | 'correct' | 'incorrect' | 'revealed';

export interface BlankAttemptState {
  value: string;
  status: AttemptStatus;
  attempts: number;
  usedHint: boolean;
}
