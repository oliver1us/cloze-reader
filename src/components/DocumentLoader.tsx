import React, { useRef, useState } from 'react';
import {
  Upload,
  FileText,
  ClipboardPaste,
  Sparkles,
  AlertCircle,
  Loader2,
  BookOpen,
} from 'lucide-react';
import { ParsedDocument } from '../types/reader';
import {
  buildParsedDocument,
  parseMarkdownToBlocks,
  parsePastedContent,
  parseUploadedFile,
} from '../parsers';
import { SAMPLE_DOCUMENTS, SampleDocumentPreset } from '../data/sampleTexts';

interface DocumentLoaderProps {
  onDocumentReady: (doc: ParsedDocument) => void;
  hasActiveDocument?: boolean;
  onCancel?: () => void;
}

export const DocumentLoader: React.FC<DocumentLoaderProps> = ({
  onDocumentReady,
  hasActiveDocument = false,
  onCancel,
}) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'paste'>('upload');
  const [pastedTitle, setPastedTitle] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const parsed = await parseUploadedFile(file);
      if (parsed.blocks.length === 0) {
        throw new Error(
          'No se encontró texto legible en el archivo. Verifica que el PDF o EPUB contenga texto seleccionable.'
        );
      }
      onDocumentReady(parsed);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Ocurrió un error al procesar el archivo.';
      setErrorMsg(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!pastedText.trim()) {
      setErrorMsg('Pega o escribe algún texto antes de comenzar la lectura.');
      return;
    }
    const doc = parsePastedContent(pastedText, pastedTitle);
    if (doc.blocks.length === 0) {
      setErrorMsg('No se pudo extraer ningún párrafo del texto ingresado.');
      return;
    }
    onDocumentReady(doc);
  };

  const handleLoadSample = (sample: SampleDocumentPreset) => {
    setErrorMsg(null);
    const blocks = parseMarkdownToBlocks(sample.markdown, sample.id);
    const doc = buildParsedDocument(sample.title, 'sample', blocks);
    doc.detectedLanguage = sample.language;
    onDocumentReady(doc);
  };

  return (
    <div className="loader-container">
      <div className="loader-hero">
        <div className="loader-brand">
          <span className="loader-brand__icon">
            <BookOpen size={26} />
          </span>
          <div>
            <h1 className="loader-brand__title">ClozeReader</h1>
            <p className="loader-brand__subtitle">
              Lector interactivo con huecos y conectores estilo Clozemaster (EN · ES · PT)
            </p>
          </div>
        </div>

        {hasActiveDocument && onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Volver al texto actual
          </button>
        )}
      </div>

      <div className="loader-card">
        <div className="loader-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'upload'}
            className={`loader-tab ${activeTab === 'upload' ? 'is-active' : ''}`}
            onClick={() => {
              setActiveTab('upload');
              setErrorMsg(null);
            }}
          >
            <Upload size={17} />
            <span>Subir archivo</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'paste'}
            className={`loader-tab ${activeTab === 'paste' ? 'is-active' : ''}`}
            onClick={() => {
              setActiveTab('paste');
              setErrorMsg(null);
            }}
          >
            <ClipboardPaste size={17} />
            <span>Pegar texto</span>
          </button>
        </div>

        {errorMsg && (
          <div className="loader-error" role="alert">
            <AlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}

        {activeTab === 'upload' ? (
          <div
            className={`dropzone ${isDragging ? 'is-dragging' : ''} ${
              isLoading ? 'is-loading' : ''
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => !isLoading && fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.markdown,.pdf,.epub,text/plain,text/markdown,application/pdf,application/epub+zip"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = '';
              }}
            />

            {isLoading ? (
              <div className="dropzone__content">
                <Loader2 size={38} className="spin-icon" />
                <p className="dropzone__title">Extrayendo texto y preparando capítulos…</p>
                <p className="dropzone__hint">Procesando localmente en tu navegador</p>
              </div>
            ) : (
              <div className="dropzone__content">
                <div className="dropzone__icon-circle">
                  <FileText size={30} />
                </div>
                <p className="dropzone__title">
                  Arrastra tu archivo aquí o haz clic para seleccionarlo
                </p>
                <p className="dropzone__hint">
                  Todo se procesa de forma local e instantánea
                </p>
                <div className="format-badges">
                  <span className="format-badge">.TXT</span>
                  <span className="format-badge">.MD</span>
                  <span className="format-badge">.PDF</span>
                  <span className="format-badge">.EPUB</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          <form className="paste-form" onSubmit={handlePasteSubmit}>
            <div className="form-group">
              <label htmlFor="paste-title">Título opcional</label>
              <input
                id="paste-title"
                type="text"
                placeholder="Ej. Capítulo 1 — Mi artículo en inglés o portugués"
                value={pastedTitle}
                onChange={(e) => setPastedTitle(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="paste-textarea">
                Texto o Markdown{' '}
                <span className="label-tip">
                  (Tip: también puedes encerrar palabras entre {'{{dobles llaves}}'} para forzar un
                  hueco específico)
                </span>
              </label>
              <textarea
                id="paste-textarea"
                rows={10}
                placeholder="Pega aquí tu texto en inglés, español o portugués..."
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
              />
            </div>

            <div className="paste-form__footer">
              <span className="word-counter">
                {pastedText.trim() ? pastedText.trim().split(/\s+/).length : 0} palabras
              </span>
              <button type="submit" className="btn-primary">
                Abrir en el Cloze Reader
              </button>
            </div>
          </form>
        )}
      </div>

      <section className="samples-section" aria-label="Textos de ejemplo">
        <div className="samples-header">
          <Sparkles size={16} />
          <h2>O prueba al instante con una lectura de muestra</h2>
        </div>
        <div className="samples-grid">
          {SAMPLE_DOCUMENTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              className="sample-card"
              onClick={() => handleLoadSample(sample)}
            >
              <span className="sample-card__lang">{sample.languageLabel}</span>
              <strong className="sample-card__title">{sample.title}</strong>
              <span className="sample-card__desc">{sample.subtitle}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
