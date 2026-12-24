import { useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle, ArrowRight, BookOpen, Bookmark, ChevronDown, ClipboardPaste,
  Globe, Loader2, LockKeyhole, Moon, Sun, SunDim, Upload,
} from 'lucide-react';
import type { ParsedDocument, ReaderSettings, ReaderTheme } from '../types/reader';
import type { ReadingPosition } from './ReaderView';
import {
  buildParsedDocument, parseMarkdownToBlocks, parsePastedContent, parseUploadedFile,
  UnsupportedFormatError,
} from '../parsers';
import { SAMPLE_DOCUMENTS, type SampleDocumentPreset } from '../data/sampleTexts';
import { LanguageSelect, useLanguage } from '../i18n';

interface DocumentLoaderProps {
  onDocumentReady: (doc: ParsedDocument) => void;
  activeDocument: ParsedDocument | null;
  position: ReadingPosition | null;
  settings: ReaderSettings;
  onThemeChange: (theme: ReaderTheme) => void;
  onResume: () => void;
}

export function DocumentLoader({
  onDocumentReady, activeDocument, position, settings, onThemeChange, onResume,
}: DocumentLoaderProps) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'upload' | 'paste'>('upload');
  const [pastedTitle, setPastedTitle] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<keyof typeof t.errors | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const ThemeIcon = { light: Sun, dark: Moon, sepia: SunDim }[settings.theme];

  const handleFile = async (file: File) => {
    if (isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      const parsed = await parseUploadedFile(file);
      if (!parsed.blocks.length) setError('unreadable');
      else onDocumentReady(parsed);
    } catch (err) {
      setError(err instanceof UnsupportedFormatError ? 'unsupported' : 'failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasteSubmit = (event: FormEvent) => {
    event.preventDefault();
    const doc = parsePastedContent(pastedText, pastedTitle);
    if (doc.blocks.length === 0) setError('empty');
    else onDocumentReady(doc);
  };

  const handleLoadSample = (sample: SampleDocumentPreset) => {
    const blocks = parseMarkdownToBlocks(sample.markdown, sample.id);
    const doc = buildParsedDocument(sample.title, 'sample', blocks);
    doc.detectedLanguage = sample.language;
    onDocumentReady(doc);
  };

  return (
    <>
      <header className="home-header">
        <div className="home-bar">
          <div className="brand"><BookOpen size={23} />ClozeReader</div>
          <div className="home-select">
            <Globe size={16} /><LanguageSelect /><ChevronDown size={14} />
          </div>
          <div className="home-select">
            <ThemeIcon size={17} />
            <select aria-label={t.theme} value={settings.theme}
              onChange={event => onThemeChange(event.target.value as ReaderTheme)}>
              {(['light', 'sepia', 'dark'] as const).map(theme => (
                <option key={theme} value={theme}>{t[theme]}</option>
              ))}
            </select>
            <ChevronDown size={14} />
          </div>
        </div>
      </header>
      <main className="loader-container">
        <h1>{t.heading}</h1>
        <p className="loader-intro">{t.intro}</p>

        {activeDocument && (
          <button type="button" className="resume" onClick={onResume} disabled={isLoading}>
            <Bookmark size={20} />
            <span>
              <strong dir="auto">{activeDocument.title || t.untitled}</strong>
              <small>{settings.layoutMode === 'pagination'
                ? t.page(position?.page ?? 1, Math.ceil(activeDocument.blocks.length / settings.blocksPerPage))
                : t.words(activeDocument.wordCount)}</small>
            </span>
            {t.resume} <ArrowRight size={17} />
          </button>
        )}

        <section className="loader-card" aria-label={t.source}>
          <div className="segmented-control loader-tabs" role="group" aria-label={t.source}>
            {(['upload', 'paste'] as const).map(tab => (
              <button type="button" key={tab} aria-pressed={activeTab === tab} disabled={isLoading}
                onClick={() => { setActiveTab(tab); setError(null); }}>
                {tab === 'upload' ? <Upload size={16} /> : <ClipboardPaste size={16} />}
                {t[tab]}
              </button>
            ))}
          </div>
          {error && <p className="loader-error" role="alert"><AlertCircle size={16} />{t.errors[error]}</p>}

          {activeTab === 'upload' ? (
            <>
              <input ref={fileInputRef} type="file" hidden
                accept=".txt,.md,.markdown,.pdf,.epub,text/plain,text/markdown,application/pdf,application/epub+zip"
                onChange={event => {
                  const file = event.target.files?.[0];
                  if (file) void handleFile(file);
                  event.target.value = '';
                }}
              />
              <button type="button" className={`dropzone${isDragging ? ' is-dragging' : ''}`}
                disabled={isLoading}
                onDragOver={event => { event.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={event => {
                  event.preventDefault();
                  setIsDragging(false);
                  const file = event.dataTransfer.files[0];
                  if (file) void handleFile(file);
                }}
                onClick={() => fileInputRef.current?.click()}>
                {isLoading ? (
                  <><Loader2 size={26} className="spin-icon" /><span role="status">{t.loading}</span></>
                ) : (
                  <>
                    <Upload size={27} strokeWidth={1.6} />
                    <span>{t.drop} <strong>{t.browse}</strong></span>
                    <small>TXT · Markdown · PDF · EPUB</small>
                  </>
                )}
              </button>
            </>
          ) : (
            <form className="paste-form" onSubmit={handlePasteSubmit}>
              <label>{t.optionalTitle}
                <input type="text" dir="auto" value={pastedTitle}
                  onChange={event => setPastedTitle(event.target.value)} />
              </label>
              <label>{t.text}
                <textarea dir="auto" rows={7} placeholder={t.placeholder} value={pastedText}
                  onChange={event => setPastedText(event.target.value)} />
                <small>{t.manual}</small>
              </label>
              <div className="paste-form__footer">
                <small>{t.words(pastedText.trim() ? pastedText.trim().split(/\s+/).length : 0)}</small>
                <button type="submit" className="btn-primary">{t.open}<ArrowRight size={16} /></button>
              </div>
            </form>
          )}
          <p className="local-note"><LockKeyhole size={13} />{t.local}</p>
        </section>

        <section className="samples-section" aria-labelledby="sample-title">
          <h2 id="sample-title">{t.samples}</h2>
          {SAMPLE_DOCUMENTS.map(sample => (
            <button key={sample.id} type="button" className="sample-card" disabled={isLoading}
              onClick={() => handleLoadSample(sample)}>
              <span>{t.languages[sample.language]}</span>
              <strong lang={sample.language}>{sample.title}</strong>
              <ArrowRight size={16} />
            </button>
          ))}
        </section>
      </main>
    </>
  );
}
