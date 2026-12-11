# docscraft · Text-to-Image

[![React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF.svg)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38BDF8.svg)](https://tailwindcss.com/)
[![Express](https://img.shields.io/badge/Express-4-lightgrey.svg)](https://expressjs.com/)

> Recognize tweets and long-form content, split them into smart segments, translate them, and export polished cards as high-resolution images.
>
> The interface defaults to Chinese and supports 7 languages.

[简体中文](./README.md) · English

---

## Features

- **Multi-source extraction**: Paste a tweet / article URL (X/Twitter, Reddit, …) to auto-fetch, or paste raw tweet HTML / Markdown to parse directly.
- **Bilingual layouts**: Original / translated / side-by-side modes with live, paragraph-level editing.
- **Multiple translation engines**:
  - Google Translate (default, zero-config, works out of the box)
  - Gemini API, OpenAI-compatible endpoints (DeepSeek / GPT-4o / SiliconFlow, etc.), DeepL API
  - Custom API keys are **stored only in your browser** and never sent to the server; missing keys or failures fall back to Google automatically.
  - 10-second timeout guard that aborts stalled requests with a clear notice.
- **Selectable recognition model**: No-AI direct link parsing (fxtwitter / vxtwitter, recommended) or Gemini models; 
- **Avatar & media**: Render the author avatar and tweet images; all images go through a same-origin server proxy to avoid CORS issues on export.
- **Visual styles**: 3 app UI styles (Neumorphism / Glassmorphism / Bento) × 4 card themes (Classic White / Dark Night / Vintage Paper / Aurora Glow).
- **Hi-res export**: Export card as PNG, copy image to clipboard, or copy plain text. The action bar sticks to the bottom when content overflows.
- **Internationalization**: Simplified Chinese, English, Deutsch, Français, Español, 日本語, 한국어.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, i18next / react-i18next, lucide-react, motion, marked |
| Backend | Express 4, tsx (TypeScript runtime) |
| Translation | Google Translate, @google/genai, OpenAI-compatible APIs, DeepL |
| Image export | html-to-image |
| Deployment | Single-port server: Vite middleware in dev, static `dist/` hosting in production |

## Quick Start

### Prerequisites

- Node.js 18+ (20 or 22 recommended) and npm

### Install & Run

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev
```

Then open **http://localhost:3000** in your browser.

> On Windows you can also double-click `start-local.bat` to launch with one click: the script prefers the WorkBuddy-managed Node and automatically frees port 3000 if occupied. This script is a local helper and is not tracked in the repository.

The port is fixed at `3000` (see the `PORT` constant at the top of `server.ts`). To change it, update that constant.

## Environment Variables

The app works **without any environment variables** (Google Translate + direct-link parsing by default). To configure a server-side Gemini fallback credential, create a `.env` file in the project root:

```env
GEMINI_API_KEY=your_gemini_key
APP_URL=http://localhost:3000
```

See `.env.example` for the template. API keys entered in the UI are stored in the browser's `localStorage` and are independent of the server-side credential here.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server (Express + Vite middleware) |
| `npm run build` | Build the frontend into `dist/` |
| `npm run start` | Start the server via tsx (same as dev) |
| `npm run preview` | Preview the production build |
| `npm run lint` | TypeScript type check (`tsc --noEmit`) |
| `npm run clean` | Remove `dist/` and `server.js` |

## API Endpoints

| Method & Path | Description |
| --- | --- |
| `POST /api/recognize-and-translate` | Fetch a URL, extract and segment content, optionally translate |
| `POST /api/translate-text` | Translate text or a batch of texts |
| `GET /api/image-proxy?url=...` | Same-origin image proxy with SSRF protection |

## Project Structure

```text
.
├── server.ts                      # Express server, API routes, static hosting
├── src/
│   ├── App.tsx                    # Main application UI
│   ├── components/                # Tweet card, URL modal, settings modals
│   ├── i18n/locales/              # 7 language JSON files
│   ├── types.ts                   # Shared TypeScript types
│   └── utils/                     # Export, parser, image proxy, timeout, themes, i18n helpers
├── index.html
├── vite.config.ts
└── package.json
```

## Privacy

Any API keys and endpoints you enter are stored **only in your browser's local storage** and are never uploaded to or stored on the server. The built-in image proxy validates and restricts upstream hosts to prevent SSRF.

---

[简体中文](./README.md) · English
