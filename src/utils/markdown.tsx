import React from 'react';
import { Marked } from 'marked';

// Initialize a custom Marked instance with GFM, line breaks, and cashtag support
const markedInstance = new Marked({
  gfm: true,
  breaks: true,
});

// Extension to detect and highlight $TICKER cashtags (e.g. $NVDA, $TSLA, $AAPL)
markedInstance.use({
  extensions: [
    {
      name: 'cashtag',
      level: 'inline',
      start(src) {
        return src.indexOf('$');
      },
      tokenizer(src) {
        const match = /^\$([A-Za-z]{2,6})\b/.exec(src);
        if (match) {
          return {
            type: 'cashtag',
            raw: match[0],
            ticker: match[0],
          };
        }
      },
      renderer(token) {
        return `<span class="tk" style="color: #1d9bf0; font-weight: 600; white-space: nowrap;">${token.ticker}</span>`;
      },
    },
  ],
});

// Custom renderer for links and images
markedInstance.use({
  renderer: {
    link({ href, title, text }) {
      const titleAttr = title ? ` title="${title}"` : '';
      const safeHref = href.startsWith('javascript:') ? '#' : href;
      return `<a href="${safeHref}"${titleAttr} target="_blank" rel="noopener noreferrer" style="color: #1d9bf0; text-decoration: underline; text-underline-offset: 2px;">${text}</a>`;
    },
  },
});

/**
 * Sanitizes dangerous HTML tags while preserving clean Markdown elements
 */
function sanitizeHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/on\w+="[^"]*"/gi, '')
    .replace(/on\w+='[^']*'/gi, '')
    .replace(/javascript:[^"']*/gi, '#');
}

/**
 * Parses a markdown string into clean, styled HTML
 */
export function renderMarkdownToHtml(markdown: string): string {
  if (!markdown) return '';
  try {
    const rawHtml = markedInstance.parse(markdown) as string;
    return sanitizeHtml(rawHtml);
  } catch (err) {
    console.warn('Markdown parsing failed, fallback to plain text:', err);
    return markdown
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\$([A-Za-z]{2,6})\b/g, '<span class="tk" style="color: #1d9bf0; font-weight: 600;">$$$1</span>')
      .replace(/\n/g, '<br/>');
  }
}

/**
 * Detects if a text string contains Markdown syntax elements
 */
export function isLikelyMarkdown(text: string): boolean {
  if (!text) return false;
  // Common Markdown patterns: headers (#), bold/italic (** or *), lists (- or * or 1.), quotes (>), code (``` or `), links ([x](y))
  const patterns = [
    /^#{1,6}\s+/m, // # Heading
    /\*\*[^*]+\*\*/, // **bold**
    /(^|\s)_[^_]+_(\s|$)/, // _italic_
    /~~[^~]+~~/, // ~~strike~~
    /`[^`]+`/, // `code`
    /```[\s\S]*?```/, // code block
    /^>\s+/m, // > quote
    /^[\*\-•]\s+/m, // - list item
    /^\d+\.\s+/m, // 1. list item
    /\[[^\]]+\]\([^\)]+\)/, // [text](url)
    /\|.+\|.+\|/, // table
  ];
  return patterns.some((p) => p.test(text));
}

/**
 * Component that renders Markdown content safely with card typography
 */
export const MarkdownBlock: React.FC<{
  text: string;
  className?: string;
  style?: React.CSSProperties;
}> = ({ text, className, style }) => {
  const html = renderMarkdownToHtml(text);

  return (
    <div
      className={`markdown-content ${className || ''}`}
      style={style}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
