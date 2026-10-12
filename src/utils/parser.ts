import { TweetUnit } from '../types';
import { getPreviewCopy } from './languages';
import i18n from '../i18n';

export function getBuiltinRawExample(langCode: string = 'zh-CN'): string {
  // 预填 / 示例内容随系统语言变化，展示对应语言的默认说明文案
  return getPreviewCopy(langCode);
}

export function normalizeWhitespace(s: string): string {
  let str = String(s || '').replace(/\u00a0/g, ' ');
  str = str.replace(/[ \t]+/g, ' ');
  str = str.replace(/\n{3,}/g, '\n\n');
  str = str.replace(/ ?\n ?/g, '\n');
  return str.trim();
}

export function extractTickers(units: TweetUnit[]): string[] {
  const seen: string[] = [];
  const regex = /(\$[A-Za-z]{2,6})/g;

  for (const unit of units) {
    const text = `${unit.en} ${unit.zh}`;
    const matches = text.match(regex);
    if (matches) {
      for (const t of matches) {
        if (!seen.includes(t)) {
          seen.push(t);
        }
      }
    }
  }
  return seen;
}

export function extractUnitsFromHtml(root: Element): TweetUnit[] {
  const units: TweetUnit[] = [];
  let enParts: string[] = [];
  let unitCount = 0;

  function isTransRoot(el: Element): boolean {
    if (!el.getAttribute || !el.getAttribute('data-immersive-translate-translation-element-mark')) {
      return false;
    }
    let p = el.parentElement;
    while (p && p !== root) {
      if (p.getAttribute && p.getAttribute('data-immersive-translate-translation-element-mark')) {
        return false;
      }
      p = p.parentElement;
    }
    return true;
  }

  function flush(zhText?: string) {
    const e = normalizeWhitespace(enParts.join(''));
    const z = normalizeWhitespace(zhText || '');
    if (e || z) {
      unitCount++;
      units.push({
        id: `u-${unitCount}-${Date.now()}`,
        en: e,
        zh: z,
      });
    }
    enParts = [];
  }

  function walk(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      enParts.push(node.nodeValue || '');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as Element;
    if (el.tagName === 'BR') {
      enParts.push('\n');
      return;
    }

    if (isTransRoot(el)) {
      flush(el.textContent || '');
      return;
    }

    const children = el.childNodes;
    for (let i = 0; i < children.length; i++) {
      walk(children[i]);
    }
  }

  walk(root);
  flush('');
  return units;
}

/**
 * Splits raw markdown text into logical paragraphs / block elements,
 * protecting code blocks and separating headers, lists, and quotes.
 */
export function splitMarkdownBlocks(text: string): string[] {
  const norm = text.replace(/\r\n/g, '\n');

  // Protect fenced code blocks (``` ... ```)
  const parts: { type: 'code' | 'text'; content: string }[] = [];
  const codeBlockRegex = /```[\s\S]*?```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = codeBlockRegex.exec(norm)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', content: norm.slice(lastIndex, match.index) });
    }
    parts.push({ type: 'code', content: match[0] });
    lastIndex = codeBlockRegex.lastIndex;
  }
  if (lastIndex < norm.length) {
    parts.push({ type: 'text', content: norm.slice(lastIndex) });
  }

  const blocks: string[] = [];
  for (const part of parts) {
    if (part.type === 'code') {
      const trimmed = part.content.trim();
      if (trimmed) blocks.push(trimmed);
    } else {
      // Split non-code text by double newlines
      const rawParas = part.content.split(/\n{2,}/);
      for (const rawP of rawParas) {
        const trimmed = rawP.trim();
        if (!trimmed) continue;

        // If paragraph starts with a header on line 1 followed by body text, split the header cleanly
        if (/^#{1,6}\s+/.test(trimmed) && trimmed.includes('\n')) {
          const lines = trimmed.split('\n');
          const firstLine = lines[0].trim();
          const rest = lines.slice(1).join('\n').trim();
          if (firstLine) blocks.push(firstLine);
          if (rest) blocks.push(rest);
        } else {
          blocks.push(trimmed);
        }
      }
    }
  }

  return blocks.filter(Boolean);
}

/**
 * Parses markdown input text into a single cohesive tweet card.
 * Markdown 内容无需分段，`---` 作为 Markdown 标准水平分割线（<hr>）渲染，
 * 整篇 Markdown 保持为一个完整单一 Unit，不拆分、不割裂。
 */
export function parseMarkdownInput(rawText: string): TweetUnit[][] {
  const norm = rawText.replace(/\r\n/g, '\n').trim();
  if (!norm) return [];

  // 当为 Markdown 内容时，绝不按 --- 分隔，整篇保持为一个整体卡片和单一 Unit
  const hasZh = /[\u4e00-\u9fa5]/.test(norm);
  const hasEn = /[a-zA-Z]{3,}/.test(norm);

  let en = norm;
  let zh = '';

  if (hasZh && !hasEn) {
    // 纯中文 Markdown
    en = '';
    zh = norm;
  } else {
    en = norm;
    zh = '';
  }

  return [
    [
      {
        id: `u-md-0-${Date.now()}`,
        en,
        zh,
      },
    ],
  ];
}

export function parseTweetHtmlInput(rawHtml: string): { ok: boolean; tweets: TweetUnit[][]; error?: string } {
  const raw = rawHtml.trim();
  if (!raw) {
    return { ok: false, tweets: [], error: i18n.t('error.emptyInput') };
  }

  // Check if input is Twitter/X HTML or Immersive Translate HTML container
  const isTwitterHtml =
    raw.includes('data-testid="tweetText"') ||
    raw.includes('data-immersive-translate') ||
    (raw.includes('<div') && (raw.includes('class=') || raw.includes('dir="auto"')));

  // If input is not Twitter HTML, first attempt Markdown / plain text parsing
  if (!isTwitterHtml) {
    const mdTweets = parseMarkdownInput(raw);
    if (mdTweets.length > 0) {
      return { ok: true, tweets: mdTweets };
    }
  }

  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(raw, 'text/html');
  } catch (err: any) {
    return { ok: false, tweets: [], error: i18n.t('error.htmlParse', { msg: err.message }) };
  }

  // Look for tweet containers
  let roots: Element[] = Array.from(doc.querySelectorAll('[data-testid="tweetText"]'));
  if (roots.length === 0) {
    roots = Array.from(doc.body.children).filter((c) => {
      return c.tagName && c.textContent && c.textContent.trim().length > 0;
    });
  }
  if (roots.length === 0) {
    roots = [doc.body];
  }

  const result: TweetUnit[][] = [];
  for (const root of roots) {
    const u = extractUnitsFromHtml(root);
    if (u.length > 0) {
      result.push(u);
    }
  }

  if (result.length === 0) {
    // If no immersive-translate units, parse as Markdown / raw text blocks
    const mdTweets = parseMarkdownInput(raw);
    if (mdTweets.length > 0) {
      return { ok: true, tweets: mdTweets };
    }
  }

  if (result.length === 0) {
    return { ok: false, tweets: [], error: i18n.t('error.noTweet') };
  }

  return { ok: true, tweets: result };
}

function padZero(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Formats time string without milliseconds into clean readable format
 * E.g., "Thu Oct 01 12:54:47 +0000 2026" -> "2026-10-01 12:54:47"
 * E.g., "2026-10-04T02:47:51.123Z" -> "2026-10-04 02:47:51"
 */
export function formatCleanTime(timeStr?: string | number): string {
  if (timeStr === undefined || timeStr === null) return '';
  let str = String(timeStr).trim();
  if (!str) return '';

  // 1. If numeric timestamp in seconds (10 digits) or milliseconds (13 digits)
  if (/^\d{10}$/.test(str)) {
    const d = new Date(parseInt(str, 10) * 1000);
    if (!isNaN(d.getTime())) {
      return `${d.getUTCFullYear()}-${padZero(d.getUTCMonth() + 1)}-${padZero(d.getUTCDate())} ${padZero(d.getUTCHours())}:${padZero(d.getUTCMinutes())}:${padZero(d.getUTCSeconds())}`;
    }
  }
  if (/^\d{13}$/.test(str)) {
    const d = new Date(parseInt(str, 10));
    if (!isNaN(d.getTime())) {
      return `${d.getUTCFullYear()}-${padZero(d.getUTCMonth() + 1)}-${padZero(d.getUTCDate())} ${padZero(d.getUTCHours())}:${padZero(d.getUTCMinutes())}:${padZero(d.getUTCSeconds())}`;
    }
  }

  // 2. Check if standard date string like "Thu Oct 01 12:54:47 +0000 2026" or "2026-10-04T02:47:51.123Z"
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime()) && parsed.getFullYear() >= 1990 && parsed.getFullYear() <= 2100) {
    if (str.includes(':')) {
      return `${parsed.getUTCFullYear()}-${padZero(parsed.getUTCMonth() + 1)}-${padZero(parsed.getUTCDate())} ${padZero(parsed.getUTCHours())}:${padZero(parsed.getUTCMinutes())}:${padZero(parsed.getUTCSeconds())}`;
    } else {
      return `${parsed.getUTCFullYear()}-${padZero(parsed.getUTCMonth() + 1)}-${padZero(parsed.getUTCDate())}`;
    }
  }

  // 3. Fallback for custom user strings (e.g. "2026年9月"): strip milliseconds and timezone tails
  str = str.replace(/\.\d{1,9}(?=[Z\+\-\s]|$)/gi, '');
  str = str.replace(/\.\d{1,9}$/gi, '');
  str = str.replace(/T(\d{2}:\d{2}(?::\d{2})?)/gi, ' $1');
  str = str.replace(/Z$/gi, '');
  str = str.replace(/\+00:?00/gi, '');
  return str.trim();
}

