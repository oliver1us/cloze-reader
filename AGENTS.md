---
description: Architecture, current capabilities, workflows, and security conventions for ClozeReader.
---

# AGENTS.md — ClozeReader

## Project Overview

**ClozeReader** is a client-side, multilingual interactive text reader with fill-in-the-blank exercises, built with **React 18 + Vite 6 + TypeScript** and packaged for hardened container deployment with **Nginx (unprivileged)** via Docker / Podman Compose.

All file parsing and cloze generation run locally in the browser with zero backend database or external API dependencies.

---

## What We Can Do So Far (Current Capabilities)

### 1. Document Ingestion & File Formats (`src/parsers/`)
- **File upload (drag-and-drop or file picker)**:
  - **`.txt`** (`src/parsers/txtParser.ts`): Plain-text normalization and paragraph segmentation.
  - **`.md` / `.markdown`** (`src/parsers/mdParser.ts`): Extracts structured blocks (`heading`, `paragraph`, `quote`, `list-item`) while stripping inline Markdown formatting so syntax characters never interfere with cloze tokenization.
  - **`.pdf`** (`src/parsers/pdfParser.ts`): Lazy-loads `pdfjs-dist` with a bundled local Web Worker (`pdf.worker.min.mjs`) to reconstruct lines and paragraphs page-by-page.
  - **`.epub`** (`src/parsers/epubParser.ts`): Unpacks EPUB archives in memory via `jszip`, resolves `META-INF/container.xml` and the OPF `<manifest>` / `<spine>`, and extracts chapter headings, paragraphs, quotes, and list items in reading order using `DOMParser`.
- **Direct Paste**: Paste raw text or Markdown with an optional custom title.
- **Manual Cloze Syntax**: Any word or phrase wrapped in `{{double braces}}` (e.g., `{{sin embargo}}`) is always converted into an interactive blank regardless of automatic mode.
- **Built-in Sample Readings** (`src/data/sampleTexts.ts`): One-click sample essays in **Spanish**, **English**, and **Portuguese**.

### 2. Multilingual Cloze Engine (`src/cloze/`)
- **Supported Languages**: English (`en`), Spanish (`es`), and Portuguese (`pt`).
- **Automatic Language Detection** (`src/cloze/languageDetector.ts`): Scores characteristic function words, morphological patterns, and diacritics (`en` / `es` / `pt`), with manual override in the toolbar.
- **Target Modes** (`ClozeTargetMode`):
  - `connectors`: Multi-word and single-word discourse markers, conjunctions, and prepositions (longest phrases matched first, e.g., *"on the other hand"*, *"por lo tanto"*, *"no entanto"*).
  - `discourse-only`: Strictly logical/transitional discourse connectors.
  - `prepositions`: Prepositions and common conjunctions.
  - `every-n`: General vocabulary cloze every `N` eligible words (`4..15`).
- **Smart Multiple-Choice Distractors** (`src/cloze/clozeEngine.ts`):
  - Generates 4 options per blank drawn from the same language and grammatical category (or document word pool for `every-n`).
  - Matches original answer capitalization (e.g., sentence-initial Title Case vs. lowercase) so casing never leaks the answer.
  - Deterministic seeded PRNG prevents options from flickering across re-renders, while allowing on-demand reshuffling (*"Variar distractores / huecos"*).
- **Configurable Blank Density**: `low`, `medium`, and `high` minimum character spacing between blanks so paragraphs stay readable.

### 3. Interactive Reader & Exercise Modes (`src/components/`)
- **Navigation Modes**:
  - Sticky `Pages / Infinite scroll` and `Multiple choice / Type answer` controls remain available on small screens. Changing layout keeps the current paragraph in view, and switching either mode preserves attempts and stats.
  - **Pagination** (`layoutMode: 'pagination'`): Configurable blocks per page (`4`, `6`, `10`, `15`), top/bottom page controls, range slider jump, and `ArrowLeft` / `ArrowRight` keyboard navigation when not focused in an input.
  - **Infinite Scroll** (`layoutMode: 'infinite-scroll'`): Progressive batch rendering via `IntersectionObserver` (`+10` blocks per scroll trigger) with manual load-more fallback and scroll-to-top button.
- **Answer Modes**:
  - **Multiple Choice (`Opciones`)**: Inline blank opens a floating 4-option popover; supports keyboard shortcuts `1`–`4`, `Escape` to close, hints, reveal, and automatic focus advance to the next unresolved blank upon a correct pick.
  - **Typing (`Escribir`)**: Auto-width inline text input validated on `Enter` or check button, with optional accent/diacritic forgiveness (`ignoreAccents: true/false`), masked character hints (`?`), and single or batch reveal (`👁`).
- **Session Tracking & Reader Customization**:
  - Live progress bar, completed blank count, accuracy percentage, and current streak counter.
  - Side drawer with stepped sliders and −/+ buttons for font sizes (`sm`, `md`, `lg`, `xl`) and column widths (`narrow`, `normal`, `wide`, `xwide`), segmented blank density (`low`, `medium`, `high`), visual themes (`light`, `sepia`, `dark`) and reading font previews (`charter`, `helvetica`, `open-sans`, `times-new-roman`, `jost` — with `Open Sans` and `Jost` self-hosted locally via `@fontsource-variable`), all persisted in `localStorage`.
  - Floating choices and typing tools adapt to the viewport. Correct answers have a solid underline and a brief highlight respecting reduced motion; revealed answers use a dashed underline.
  - Per-paragraph Text-to-Speech (**TTS**) pronunciation button via Web Speech API (`en-US`, `es-ES`, `pt-BR`).

### 4. Hardened Container Deployment (`Dockerfile`, `compose.yml`, `docker/nginx.conf`)
- **Multi-stage build**: Compiles static assets in `docker.io/library/node:22-alpine` using `npm ci --include=dev --ignore-scripts` and serves from `docker.io/nginxinc/nginx-unprivileged:1.27-alpine-slim`.
- **Runtime security**:
  - Runs strictly as non-root `USER 101:101` on unprivileged port `8080`.
  - Read-only root filesystem (`read_only: true`) with ephemeral `/tmp` `tmpfs` (`rw,noexec,nosuid,nodev,size=64m`).
  - `cap_drop: [ALL]`, `security_opt: [no-new-privileges:true]`, stripped SUID/SGID bits, and resource caps (`mem_limit: 256m`, `cpus: 1.0`, `pids_limit: 128`).
  - Hardened Nginx headers (`server_tokens off`, `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`), explicit `.mjs` JavaScript MIME mapping for PDF.js workers, and `/healthz` endpoint.
- **All-interface network binding**: Published on `0.0.0.0:${APP_PORT:-8080}:8080` so the app is reachable across localhost, LAN (`eth0`), and VPN/Tailscale (`tailscale0`).

---

## Repository Structure

```text
.
├── AGENTS.md                         # Agent context, capabilities, and project rules
├── Dockerfile                        # Hardened multi-stage build (Node 22 -> nginx-unprivileged)
├── compose.yml                       # Hardened Compose config bound to 0.0.0.0:8080
├── docker/
│   └── nginx.conf                    # Read-only-safe Nginx config, CSP, .mjs MIME, /healthz
├── src/
│   ├── App.tsx                       # Top-level state, settings persistence, session stats
│   ├── main.tsx                      # React root mount
│   ├── types/
│   │   └── reader.ts                 # Core TypeScript types and interfaces
│   ├── parsers/
│   │   ├── index.ts                  # Unified file/paste dispatcher & document builder
│   │   ├── txtParser.ts              # Plain-text block parser & word counter
│   │   ├── mdParser.ts               # Markdown structural block parser
│   │   ├── pdfParser.ts              # PDF text extraction via pdfjs-dist
│   │   └── epubParser.ts             # EPUB OPF/spine/XHTML parser via jszip + DOMParser
│   ├── cloze/
│   │   ├── connectors.ts             # Curated EN / ES / PT connector & preposition lexicons
│   │   ├── languageDetector.ts       # Heuristic EN / ES / PT language detector
│   │   └── clozeEngine.ts            # Tokenizer, distractor generator, hints, answer checker
│   ├── components/
│   │   ├── DocumentLoader.tsx        # File dropzone, paste form, and sample selector
│   │   ├── ReaderToolbar.tsx         # Quick mode switches, stats strip, settings drawer
│   │   ├── SteppedSlider.tsx         # Stepped size and width controls with −/+ buttons
│   │   ├── ReaderView.tsx            # Pagination, Infinite Scroll observer, TTS controls
│   │   └── ClozeBlank.tsx            # Inline multiple-choice popover & typing blank UI
│   ├── data/
│   │   └── sampleTexts.ts            # Built-in ES, EN, and PT sample readings
│   ├── styles/
│   │   └── app.css                   # Theme variables (Light/Sepia/Dark) & responsive layout
│   └── __tests__/
│       ├── clozeAndParsers.test.ts   # Vitest suite covering cloze, parsers and reader settings
│       └── readerInteraction.test.tsx # Keyboard, feedback, focus and mode switching tests
└── vite.config.ts                    # Vite React configuration
```

---

## Development, Testing & Operations Commands

### Local Development & Verification
```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server
npm test             # Run Vitest unit & parser tests (jsdom)
npm run build        # Run strict tsc -b typecheck + production Vite bundle
```

### Container Lifecycle (Podman / Docker Compose)
> Note: This host uses `podman` and `podman-compose` (`docker` CLI is not installed), though `Dockerfile` and `compose.yml` are 100% compatible with both `podman-compose` and `docker compose`.

```bash
podman-compose up -d --build   # Rebuild and start container on 0.0.0.0:8080
podman-compose ps              # Check running status
podman-compose logs -f         # Tail Nginx access/error logs
podman-compose down            # Stop and remove container
curl -i http://127.0.0.1:8080/healthz
```

---

## Guidelines for Future Agent Modifications

1. **Always verify before finishing**: Run `npm run build && npm test` after any code edit. `tsconfig.app.json` enforces `strict: true`, `noUnusedLocals: true`, and `noUnusedParameters: true`.
2. **Adding a new language**:
   - Extend `SupportedLanguage` in `src/types/reader.ts`.
   - Add lexicon tiers (`discourse`, `conjunctions`, `prepositions`, `fallbackVocab`) in `src/cloze/connectors.ts`.
   - Add detection markers/signals in `src/cloze/languageDetector.ts` and unit tests in `src/__tests__/clozeAndParsers.test.ts`.
   - Add display labels in `src/i18n/locales/` and a TTS locale in `src/components/ReaderView.tsx` (plus an optional preset in `src/data/sampleTexts.ts`).
   - Interface language is independent of text language. To add a UI translation, implement `Messages` in `src/i18n/locales/` and register it in `src/i18n/index.tsx`. The default UI language is English.
3. **Preserving container & CSP hardening**:
   - Do not remove `read_only: true`, `USER 101:101`, `cap_drop: [ALL]`, or `no-new-privileges:true` in `compose.yml` / `Dockerfile`.
   - Any writable runtime path in Nginx must live under `/tmp`.
   - Keep `worker-src 'self' blob:;` and the `.mjs` `text/javascript` location block in `docker/nginx.conf` so `pdfjs-dist` Web Workers continue loading under strict CSP and `X-Content-Type-Options: nosniff`.
   - Rebuild the container (`podman-compose up -d --build`) whenever frontend code or Nginx config changes so the live service on port `8080` reflects the latest build.
