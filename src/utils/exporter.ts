import { toCanvas, toPng } from 'html-to-image';
import { CARD_THEMES } from './themePresets';
import i18n from '../i18n';

const XHTMLNS = 'http://www.w3.org/1999/xhtml';

/** 从卡片元素类名解析主题 id（如 xcard-theme-dark → 'dark'） */
function getThemeIdFromEl(cardEl: HTMLElement): string {
  const m = (cardEl.className || '').match(/xcard-theme-([a-z]+)/i);
  return m ? m[1] : 'classic';
}

/**
 * 取主题的画布衬底色（backing color）：
 * 纯色背景直接用；渐变背景取第一个色值。深色暗夜 → #0f1419，避免导出白底白字。
 */
function getThemeBackingColor(themeId: string): string {
  const def = (CARD_THEMES as Record<string, any>)[themeId] || CARD_THEMES.classic;
  const bg: string = (def.styles && def.styles.background) || '#ffffff';
  const trimmed = bg.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed) || /^rgb/i.test(trimmed)) return trimmed;
  const firstColor = trimmed.match(/#[0-9a-fA-F]{3,8}/);
  return firstColor ? firstColor[0] : '#ffffff';
}

function buildCardCss(themeId: string): string {
  const def = (CARD_THEMES as Record<string, any>)[themeId] || CARD_THEMES.classic;
  const st = def.styles;
  return `
/* <![CDATA[ */
* { margin:0; padding:0; box-sizing:border-box; }
.xcard {
  width: 100%;
  max-width: 560px;
  background: ${st.background};
  border: ${st.border};
  border-radius: 18px;
  padding: 22px 24px 20px;
  font-family: ${st.fontFamily};
  color: ${st.color};
  box-shadow: ${st.boxShadow};
  box-sizing: border-box;
}
.xcard .xh {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}
.xcard .xav {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  flex: 0 0 42px;
  background: ${st.avatarBg || 'linear-gradient(135deg, #ff8a4c, #e14b5a)'};
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 16px;
}
.xcard .xn {
  font-size: 14.5px;
  font-weight: 700;
  line-height: 1.3;
  color: ${st.authorNameColor};
}
.xcard .xs {
  font-size: 12.5px;
  color: ${st.authorHandleColor};
  margin-top: 1px;
}
.xcard .xt {
  font-size: 11.5px;
  color: ${st.timeColor};
  margin-left: auto;
  white-space: nowrap;
}
.xcard .unit {
  font-size: 15px;
  line-height: 1.75;
  color: ${st.unitEnColor};
  word-break: break-word;
}
.xcard .unit + .unit {
  margin-top: 14px;
}
.xcard .en {
  white-space: normal;
}
.xcard .zh {
  margin-top: 5px;
  font-size: 14.5px;
  line-height: 1.8;
  color: ${st.unitZhColor};
}
.xcard .tk {
  color: #1d9bf0;
  font-weight: 600;
  white-space: nowrap;
}
.xcard .tweet-images {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 14px;
}
.xcard .tweet-images img {
  display: block;
  width: auto;
  max-width: 100%;
  height: auto;
  object-fit: contain;
  border-radius: 12px;
  align-self: flex-start;
}
.xcard .divider {
  height: 1px;
  background: ${st.dividerColor};
  margin: 16px 0 10px;
}
.xcard .chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}
.xcard .chip {
  font-size: 12px;
  font-weight: 600;
  color: ${st.chipColor};
  background: ${st.chipBg};
  border: 1px solid ${st.chipBorder};
  border-radius: 20px;
  padding: 2px 10px;
}
.xcard .markdown-content { width: 100%; }
.xcard .markdown-content p { margin: 0; line-height: inherit; color: ${st.unitEnColor}; }
.xcard .markdown-content p + p { margin-top: 6px; }
.xcard .markdown-content h1, .xcard .markdown-content h2, .xcard .markdown-content h3, .xcard .markdown-content h4 { color: ${st.unitEnColor}; font-weight: 750; line-height: 1.35; margin: 8px 0 4px; }
.xcard .markdown-content h1 { font-size: 18px; }
.xcard .markdown-content h2 { font-size: 16.5px; }
.xcard .markdown-content h3 { font-size: 15px; }
.xcard .markdown-content h4 { font-size: 14px; }
.xcard .markdown-content strong { font-weight: 700; color: inherit; }
.xcard .markdown-content em { font-style: italic; }
.xcard .markdown-content del { text-decoration: line-through; opacity: 0.75; }
.xcard .markdown-content code { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 0.88em; background: rgba(127, 127, 127, 0.16); color: inherit; padding: 1.5px 5.5px; border-radius: 4px; border: 1px solid rgba(127, 127, 127, 0.18); }
.xcard .markdown-content pre { margin: 8px 0; padding: 10px 12px; background: rgba(127, 127, 127, 0.12); border: 1px solid rgba(127, 127, 127, 0.2); border-radius: 8px; overflow-x: auto; font-size: 12.5px; line-height: 1.5; }
.xcard .markdown-content pre code { background: transparent; padding: 0; border: none; color: inherit; font-size: inherit; }
.xcard .markdown-content blockquote { margin: 8px 0; padding: 6px 12px; border-left: 3.5px solid #1d9bf0; background: rgba(29, 155, 240, 0.1); border-radius: 0 8px 8px 0; color: ${st.unitZhColor}; font-style: normal; }
.xcard .markdown-content ul { list-style-type: disc; margin: 6px 0; padding-left: 20px; }
.xcard .markdown-content ol { list-style-type: decimal; margin: 6px 0; padding-left: 20px; }
.xcard .markdown-content li { margin: 3px 0; line-height: 1.6; }
.xcard .markdown-content li > p { display: inline; }
.xcard .markdown-content a { color: #1d9bf0; text-decoration: underline; text-underline-offset: 2px; }
.xcard .markdown-content hr { border: none; border-top: 1px solid ${st.dividerColor}; margin: 12px 0; }
.xcard .markdown-content table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 13px; }
.xcard .markdown-content th, .xcard .markdown-content td { border: 1px solid ${st.dividerColor}; padding: 5px 8px; text-align: left; }
.xcard .markdown-content th { background: rgba(127, 127, 127, 0.12); font-weight: 600; }
/* ]]> */
`;
}

function serializeXHTML(node: Node): string {
  try {
    let s = new XMLSerializer().serializeToString(node);
    if (s && !s.includes(`xmlns="${XHTMLNS}"`)) {
      s = s.replace(/^<([a-zA-Z][\w:-]*)/, `<$1 xmlns="${XHTMLNS}"`);
    }
    // ensure self-closing void elements for valid XML
    s = s.replace(/<(br|hr|img|input)([^>]*)(?<!\/)>/gi, '<$1$2/>');
    // Escape naked ampersands that are not already valid XML entities
    s = s.replace(/&(?!(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');
    return s;
  } catch (e) {
    const el = node as HTMLElement;
    let s = el.outerHTML || '';
    s = s.replace(/<(br|hr|img|input)([^>]*)(?<!\/)>/gi, '<$1$2/>');
    s = s.replace(/&(?!(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');
    return `<div xmlns="${XHTMLNS}">${s}</div>`;
  }
}

function renderWithSvgForeignObject(cardEl: HTMLElement): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    try {
      const W = Math.max(320, cardEl.offsetWidth || 560);
      const themeId = getThemeIdFromEl(cardEl);
      const backing = getThemeBackingColor(themeId);
      const host = document.createElement('div');
      host.style.cssText = `position:fixed;left:-20000px;top:0;width:${W}px;background:${backing};z-index:-5;visibility:hidden;`;

      const clone = cardEl.cloneNode(true) as HTMLElement;
      // 避免主题切换过渡动画被快照到中间态
      clone.style.transition = 'none';
      host.appendChild(clone);
      document.body.appendChild(host);

      const H = Math.max(40, Math.ceil(host.getBoundingClientRect().height || cardEl.offsetHeight || 300));
      const xml = serializeXHTML(clone);
      document.body.removeChild(host);

      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
        <foreignObject x="0" y="0" width="100%" height="100%">
          <div xmlns="${XHTMLNS}" style="width:${W}px;box-sizing:border-box;background:${backing};">
            <style>
              ${buildCardCss(themeId)}
            </style>
            ${xml}
          </div>
        </foreignObject>
      </svg>`;

      let sc = 2;
      if (H * sc > 16384) sc = Math.max(1, Math.floor(16384 / H));

      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = Math.round(W * sc);
          c.height = Math.round(H * sc);
          const ctx = c.getContext('2d');
          if (!ctx) {
            reject(new Error(i18n.t('exporter.canvasInit')));
            return;
          }
          ctx.fillStyle = backing;
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c);
        } catch (e: any) {
          reject(e);
        }
      };
      img.onerror = () => {
        reject(new Error(i18n.t('exporter.renderFail')));
      };

      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    } catch (err: any) {
      reject(err);
    }
  });
}

export async function renderCardToCanvasAsync(cardEl: HTMLElement): Promise<HTMLCanvasElement> {
  // 按卡片主题取衬底色：深色暗夜卡片导出底色同步为深色，避免白底白字
  const themeId = getThemeIdFromEl(cardEl);
  const backing = getThemeBackingColor(themeId);

  // Method 1: toCanvas via html-to-image (Retina 2x resolution, accurate layout & styling)
  try {
    const canvas = await toCanvas(cardEl, {
      pixelRatio: 2,
      backgroundColor: backing,
      cacheBust: true,
      // 必须保留 query：图片均为 /api/image-proxy?url=...，
      // 库默认缓存 key 会抹掉 ? 后的内容导致所有图片共用同一 key，
      // 换推文后导出会命中上一篇的图片 dataURL（页面展示正常但导出是旧图）。
      includeQueryParams: true,
      skipFonts: true,
      style: {
        margin: '0',
        transform: 'none',
        transition: 'none',
      },
    });
    if (canvas && canvas.width > 0 && canvas.height > 0) {
      return canvas;
    }
  } catch (err) {
    console.warn('html-to-image toCanvas failed, attempting toPng fallback:', err);
  }

  // Method 2: toPng fallback
  try {
    const dataUrl = await toPng(cardEl, {
      pixelRatio: 2,
      backgroundColor: backing,
      cacheBust: true,
      includeQueryParams: true,
      skipFonts: true,
    });
    if (dataUrl) {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = reject;
        img.src = dataUrl;
      });
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = backing;
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0);
        return c;
      }
    }
  } catch (err) {
    console.warn('html-to-image toPng failed, attempting SVG foreignObject fallback:', err);
  }

  // Method 3: Safe SVG foreignObject fallback
  return renderWithSvgForeignObject(cardEl);
}

export function renderCardToCanvas(
  cardEl: HTMLElement,
  cb: (canvas: HTMLCanvasElement | null, err?: Error) => void
): void {
  renderCardToCanvasAsync(cardEl)
    .then((canvas) => cb(canvas))
    .catch((err) => cb(null, err instanceof Error ? err : new Error(String(err || i18n.t('exporter.unknownRender')))));
}

export function savePNG(canvas: HTMLCanvasElement, filename: string): Promise<boolean> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        a.remove();
        resolve(true);
      }, 4000);
    }, 'image/png');
  });
}

export async function copyCanvas(canvas: HTMLCanvasElement): Promise<{ ok: boolean; message: string }> {
  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        resolve({ ok: false, message: i18n.t('exporter.genFail') });
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof window.ClipboardItem !== 'undefined') {
        try {
          const item = new ClipboardItem({ 'image/png': blob });
          await navigator.clipboard.write([item]);
          resolve({ ok: true, message: i18n.t('toast.copySuccess', { width: canvas.width, height: canvas.height }) });
          return;
        } catch (e1: any) {
          try {
            // Safari Promise-based fallback
            const item = new ClipboardItem({ 'image/png': Promise.resolve(blob) });
            await navigator.clipboard.write([item]);
            resolve({ ok: true, message: i18n.t('toast.copySuccess', { width: canvas.width, height: canvas.height }) });
            return;
          } catch (e2: any) {
            console.warn('Clipboard write error:', e1, e2);
            resolve({
              ok: false,
              message: i18n.t('exporter.clipboardRestricted'),
            });
            return;
          }
        }
      } else {
        resolve({
          ok: false,
          message: i18n.t('exporter.clipboardUnsupported'),
        });
      }
    }, 'image/png');
  });
}

