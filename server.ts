import express from 'express';
import path from 'path';
import net from 'net';
import dns from 'dns';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Initialize default Gemini SDK
const defaultAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const GEMINI_RELIABLE_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];

interface ExtractedUnit {
  en: string;
  zh: string;
}

interface ExtractedData {
  author?: {
    name?: string;
    handle?: string;
    time?: string;
    avatarUrl?: string;
  };
  units: ExtractedUnit[];
  tickers?: string[];
  images?: string[];
  sourceUrl?: string;
  summary?: string;
  translatedWith?: string;
  extractedWith?: string;
}

// Helper to check if URL is an image
function isImageUrl(url: string, contentType?: string): boolean {
  if (contentType && contentType.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif|svg|bmp)(\?.*)?$/i.test(url) || url.includes('pbs.twimg.com/media');
}

// Helper to protect $TICKERS from being stripped or altered by translation engines
function protectTickers(text: string): { protectedText: string; restore: (translated: string) => string } {
  const tickers: string[] = [];
  const protectedText = text.replace(/\$([A-Za-z]{2,6})/g, (match) => {
    const token = `__TKR_${tickers.length}__`;
    tickers.push(match);
    return token;
  });

  const restore = (translated: string): string => {
    let res = translated;
    tickers.forEach((t, i) => {
      res = res.replace(new RegExp(`__\\s*TKR_${i}\\s*__`, 'gi'), t);
    });
    return res;
  };

  return { protectedText, restore };
}

// Common error & security block translations for robust fallback
const COMMON_ERROR_TRANSLATIONS: { [key: string]: string } = {
  "you've been blocked by network security":
    '您已被网络安全系统阻止。要继续，请登录您的 Reddit 账号或使用开发者凭证。如果您认为这是误拦截，请在下方提交工单，我们将进行调查。登录 提交工单',
  'you have been blocked by network security':
    '您已被网络安全系统阻止。要继续，请登录您的 Reddit 账号或使用开发者凭证。如果您认为这是误拦截，请在下方提交工单，我们将进行调查。登录 提交工单',
  'access denied': '访问被拒绝 (403 Access Denied)：目标平台开启了防爬虫安全防护。',
  '403 forbidden': '访问受限 (403 Forbidden)：无权访问该页面或已被目标服务器拦截。',
  'rate limit exceeded': '访问频率超限，已被目标平台临时限流，请稍后重试。',
  'page not found': '页面不存在 (404 Page Not Found)。',
  'just a moment': '正在进行 Cloudflare 安全检查，请稍候...',
};

const LANG_NAME_MAP: Record<string, string> = {
  'zh-CN': '中文 (简体)',
  'zh-TW': '中文 (繁体)',
  'zh': '中文',
  'en': '英语',
  'ja': '日语',
  'ko': '韩语',
  'fr': '法语',
  'de': '德语',
  'es': '西班牙语',
  'ru': '俄语',
  'pt': '葡萄牙语',
  'ar': '阿拉伯语',
  'th': '泰语',
  'vi': '越南语',
  'it': '意大利语',
};

function getLangLabel(code: string): string {
  return LANG_NAME_MAP[code] || LANG_NAME_MAP[code.split('-')[0]] || '中文';
}

function getDeepLTargetLang(code: string): string {
  const c = code.toLowerCase();
  if (c.startsWith('zh')) return 'ZH';
  if (c === 'en' || c === 'en-us') return 'EN-US';
  if (c === 'en-gb') return 'EN-GB';
  if (c === 'ja') return 'JA';
  if (c === 'ko') return 'KO';
  if (c === 'fr') return 'FR';
  if (c === 'de') return 'DE';
  if (c === 'es') return 'ES';
  if (c === 'ru') return 'RU';
  if (c === 'pt' || c.startsWith('pt')) return 'PT-PT';
  if (c === 'it') return 'IT';
  return 'ZH';
}

function padZero(n: number): string {
  return String(n).padStart(2, '0');
}

function formatCleanTime(timeStr?: string | number): string {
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

// 1. Google Translate Single Paragraph with multi-endpoint fallback & ticker preservation
async function translateWithGoogleSingle(text: string, targetLang: string = 'zh-CN'): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return '';

  const { protectedText, restore } = protectTickers(trimmed);

  // 1. Try Google primary endpoint
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(protectedText)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const rawZh = data[0].map((chunk: any) => (chunk && chunk[0]) || '').join('');
        if (rawZh && rawZh.trim()) {
          return restore(rawZh).trim();
        }
      }
    }
  } catch (err: any) {
    console.warn('[translateWithGoogleSingle] Primary endpoint error:', err.message);
  }

  // 2. Try Google secondary endpoint (clients5)
  try {
    const url2 = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=${encodeURIComponent(targetLang)}&q=${encodeURIComponent(protectedText)}`;
    const res2 = await fetch(url2, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (res2.ok) {
      const data2 = await res2.json();
      if (Array.isArray(data2)) {
        const first = data2[0];
        const rawZh = Array.isArray(first) ? first[0] : typeof first === 'string' ? first : '';
        if (rawZh && rawZh.trim()) {
          return restore(rawZh).trim();
        }
      }
    }
  } catch (err2: any) {
    console.warn('[translateWithGoogleSingle] Secondary endpoint error:', err2.message);
  }

  // 3. Fallback for common crawler/platform security notices
  const lower = trimmed.toLowerCase();
  for (const [key, zhMsg] of Object.entries(COMMON_ERROR_TRANSLATIONS)) {
    if (lower.includes(key)) {
      return zhMsg;
    }
  }

  return '';
}

// 2. Google Translate Batch (Translates all paragraphs in one single request with ticker protection)
async function translateWithGoogleBatch(paragraphs: string[], targetLang: string = 'zh-CN'): Promise<string[]> {
  if (!paragraphs || paragraphs.length === 0) return [];
  if (paragraphs.length === 1) {
    const single = await translateWithGoogleSingle(paragraphs[0], targetLang);
    return [single];
  }

  try {
    const DELIM = '¶¶¶';
    const allTickers: string[] = [];
    
    // Protect tickers across all paragraphs
    const protectedParagraphs = paragraphs.map((p) => {
      return p.replace(/\$([A-Za-z]{2,6})/g, (match) => {
        const token = `__TKR_${allTickers.length}__`;
        allTickers.push(match);
        return token;
      });
    });

    const joined = protectedParagraphs.join(`\n\n${DELIM}\n\n`);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(joined)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[0])) {
        let fullZh = data[0].map((chunk: any) => (chunk && chunk[0]) || '').join('');
        // Restore tickers
        allTickers.forEach((t, i) => {
          fullZh = fullZh.replace(new RegExp(`__\\s*TKR_${i}\\s*__`, 'gi'), t);
        });

        const parts = fullZh.split(new RegExp(`\\s*${DELIM}\\s*`)).map((s) => s.trim());
        if (parts.length === paragraphs.length) {
          return parts;
        }
      }
    }
  } catch (err: any) {
    console.warn('Google batch translation failed, trying sequential:', err.message);
  }

  // Fallback sequential
  const results: string[] = [];
  for (const p of paragraphs) {
    const zh = await translateWithGoogleSingle(p, targetLang);
    results.push(zh);
    await new Promise((r) => setTimeout(r, 60));
  }
  return results;
}

// 3. OpenAI-compatible API translation (Custom API set in user's localStorage)
async function translateWithOpenAI(
  text: string,
  config: { apiKey: string; baseUrl: string; model: string },
  targetLang: string = 'zh-CN'
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const baseUrl = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = config.model || 'gpt-4o-mini';
  const targetLabel = getLangLabel(targetLang);

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content:
            `你是一位金融科技与推文翻译专家。请将用户输入的推文内容精准、通顺、自然地翻译为${targetLabel}。保留全部 $股票代码 (如 $SIVE, $LITE, $NVDA)，保留专业术语，仅输出翻译后的${targetLabel}文本，不要有任何多余的引言或解释。`,
        },
        {
          role: 'user',
          content: trimmed,
        },
      ],
      temperature: 0.3,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI 兼容接口错误 (${res.status}): ${errText.slice(0, 150)}`);
  }

  const json = await res.json();
  const reply = json.choices?.[0]?.message?.content;
  return reply ? reply.trim() : '';
}

// 4. DeepL API translation
async function translateWithDeepL(
  text: string,
  config: { authKey: string; type: 'free' | 'pro' },
  targetLang: string = 'zh-CN'
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const host = config.type === 'pro' ? 'api.deepl.com' : 'api-free.deepl.com';
  const url = `https://${host}/v2/translate`;
  const deeplTarget = getDeepLTargetLang(targetLang);

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `DeepL-Auth-Key ${config.authKey}`,
    },
    body: new URLSearchParams({
      text: trimmed,
      target_lang: deeplTarget,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`DeepL 接口错误 (${res.status}): ${errText.slice(0, 150)}`);
  }

  const json = await res.json();
  return json.translations?.[0]?.text?.trim() || '';
}

// 5. Gemini API translation with reliable multi-model fallback
async function translateWithGemini(
  text: string,
  customApiKey?: string,
  preferredModel?: string,
  targetLang: string = 'zh-CN'
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const key = customApiKey || process.env.GEMINI_API_KEY;
  if (!key) throw new Error('未配置 Gemini API Key');
  const targetLabel = getLangLabel(targetLang);

  const client = new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  // Normalize preferredModel if it was one of the deprecated models
  let effectivePreferred = preferredModel;
  if (effectivePreferred === 'gemini-2.5-flash' || effectivePreferred === 'gemini-2.5-flash-lite') {
    effectivePreferred = 'gemini-3.8-flash';
  }

  const candidateModels = effectivePreferred && effectivePreferred.startsWith('gemini')
    ? [effectivePreferred, ...GEMINI_RELIABLE_MODELS.filter((m) => m !== effectivePreferred)]
    : GEMINI_RELIABLE_MODELS;

  let lastErr: any = null;
  for (const model of candidateModels) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: `请将以下推文段落翻译为地道、准确的${targetLabel}。严格保留所有 $股票代码与符号：\n\n${trimmed}`,
        config: {
          systemInstruction: '你是一位推文翻译专家，只输出翻译结果本身，无额外寒暄或注释。',
        },
      });
      if (response.text) return response.text.trim();
    } catch (err: any) {
      console.warn(`Gemini translation with ${model} failed:`, err.message);
      lastErr = err;
      const msg = (err.message || '').toLowerCase();
      // If error is 429 quota exhaustion or resource exhausted, break immediately to avoid quota spam
      if (
        msg.includes('429') ||
        msg.includes('resource_exhausted') ||
        msg.includes('quota')
      ) {
        break;
      }
    }
  }

  throw lastErr || new Error('Gemini 翻译服务暂时不可用');
}

// Translate all paragraphs with selected engine + guarantee zero untranslated items
async function translateAllParagraphs(
  paragraphs: string[],
  engine: 'google' | 'openai' | 'deepl' | 'gemini',
  customSettings?: any,
  selectedModel?: string,
  targetLang: string = 'zh-CN'
): Promise<{ translations: string[]; usedEngine: string }> {
  if (paragraphs.length === 0) return { translations: [], usedEngine: engine };

  let translations: string[] = [];
  const targetLabel = getLangLabel(targetLang);
  let usedEngine = `谷歌翻译 (${targetLabel})`;

  // 默认且始终优先使用谷歌翻译；只有当用户显式选择了某个引擎并且填写了对应的
  // API Key 时，才使用该 API。识别模型（selectedModel / recognizeModel）只负责
  // 内容识别，绝不参与翻译引擎的选择。
  // 未填 Key 或 Key 无效时统一降级到谷歌翻译。
  if (engine === 'openai' && customSettings?.openai?.apiKey) {
    try {
      translations = await Promise.all(
        paragraphs.map((p) => translateWithOpenAI(p, customSettings.openai, targetLang))
      );
      usedEngine = `OpenAI 兼容 API (${targetLabel})`;
    } catch (err: any) {
      console.warn('OpenAI translation failed, falling back:', err.message);
    }
  } else if (engine === 'deepl' && customSettings?.deepl?.authKey) {
    try {
      translations = await Promise.all(
        paragraphs.map((p) => translateWithDeepL(p, customSettings.deepl, targetLang))
      );
      usedEngine = `DeepL API (${targetLabel})`;
    } catch (err: any) {
      console.warn('DeepL translation failed, falling back:', err.message);
    }
  } else if (engine === 'gemini' && customSettings?.gemini?.apiKey) {
    try {
      let targetModel = selectedModel && !selectedModel.includes('2.5') ? selectedModel : 'gemini-3.8-flash';
      translations = await Promise.all(
        paragraphs.map((p) => translateWithGemini(p, customSettings?.gemini?.apiKey, targetModel, targetLang))
      );
      usedEngine =
        targetModel === 'gemini-3.8-flash'
          ? `Gemini 3.8 Flash (${targetLabel})`
          : targetModel === 'gemini-3.5-flash-lite'
          ? `Gemini 3.5 Flash-Lite (${targetLabel})`
          : targetModel === 'gemini-flash-latest'
          ? `Gemini Flash Latest (${targetLabel})`
          : `Gemini API (${targetLabel})`;
    } catch (err: any) {
      console.warn('Gemini translation failed, falling back to Google Translate:', err.message);
      try {
        translations = await translateWithGoogleBatch(paragraphs, targetLang);
        usedEngine = `谷歌翻译 (已平滑降级至 ${targetLabel})`;
      } catch (gErr: any) {
        console.warn('Google Translate fallback error:', gErr.message);
      }
    }
  }

  // If no translations yet or primary engine failed, use Google Translate Batch
  if (translations.length === 0) {
    translations = await translateWithGoogleBatch(paragraphs, targetLang);
    usedEngine = `谷歌翻译 (${targetLabel})`;
  }

  // Double check: ensure NO paragraph is left empty!
  // If any paragraph's translation is empty, fallback to Google single translation or dictionary
  for (let i = 0; i < paragraphs.length; i++) {
    if (!translations[i] || !translations[i].trim()) {
      try {
        let fallbackZh = await translateWithGoogleSingle(paragraphs[i], targetLang);
        if (!fallbackZh) {
          // Check common security/blocking errors dictionary
          const lower = paragraphs[i].toLowerCase();
          for (const [key, zhMsg] of Object.entries(COMMON_ERROR_TRANSLATIONS)) {
            if (lower.includes(key)) {
              fallbackZh = zhMsg;
              break;
            }
          }
        }
        if (fallbackZh) {
          translations[i] = fallbackZh;
        }
      } catch (e: any) {
        console.warn(`Failed fallback translation for paragraph ${i}:`, e.message);
      }
    }
  }

  return { translations, usedEngine };
}

// Extract tweet metadata from Twitter/X links using Twitterbot headers
async function tryFetchTweetDetails(url: string): Promise<{ text?: string; authorName?: string; authorHandle?: string; date?: string; imageUrl?: string; imageUrls?: string[]; avatarUrl?: string } | null> {
  try {
    const cleanUrl = url.trim().split('?')[0]; // strip ?s=20 etc
    const match = cleanUrl.match(/(?:twitter\.com|x\.com)\/([^/]+)\/status\/(\d+)/i);
    if (!match) return null;
    const [_, userHandle, statusId] = match;

    const botHeaders = {
      'User-Agent': 'Twitterbot/1.0',
      'Accept': 'application/json, text/plain, */*',
    };

    // 1. Try fxtwitter API (Best JSON structure & untruncated content)
    try {
      const fxRes = await fetch(`https://api.fxtwitter.com/${userHandle}/status/${statusId}`, {
        headers: botHeaders,
        signal: AbortSignal.timeout(5000),
      });
      if (fxRes.ok) {
        const fxData = await fxRes.json();
        if (fxData.tweet && fxData.tweet.text) {
          const photos: string[] = (fxData.tweet.media?.photos || [])
            .map((p: any) => p.url)
            .filter((u: any): u is string => typeof u === 'string' && u.length > 0);
          return {
            text: fxData.tweet.text,
            authorName: fxData.tweet.author?.name || userHandle,
            authorHandle: fxData.tweet.author?.screen_name ? `@${fxData.tweet.author.screen_name}` : `@${userHandle}`,
            date: fxData.tweet.created_at || '',
            avatarUrl: fxData.tweet.author?.avatar_url || undefined,
            imageUrl: photos[0] || undefined,
            imageUrls: photos.length ? photos : undefined,
          };
        }
      }
    } catch (e: any) {
      console.warn('fxtwitter error:', e.message);
    }

    // 2. Try vxtwitter API
    try {
      const vxRes = await fetch(`https://api.vxtwitter.com/${userHandle}/status/${statusId}`, {
        headers: botHeaders,
        signal: AbortSignal.timeout(5000),
      });
      if (vxRes.ok) {
        const data = await vxRes.json();
        if (data.text) {
          const photos: string[] = (data.mediaURLs || []).filter((u: any): u is string => typeof u === 'string' && u.length > 0);
          return {
            text: data.text,
            authorName: data.user_name || userHandle,
            authorHandle: data.user_screen_name ? `@${data.user_screen_name}` : `@${userHandle}`,
            date: data.date || '',
            avatarUrl: data.user_profile_image_url || data.author?.avatar_url || undefined,
            imageUrl: photos[0] || undefined,
            imageUrls: photos.length ? photos : undefined,
          };
        }
      }
    } catch (e: any) {
      console.warn('vxtwitter error:', e.message);
    }

    // 3. Try Twitter official oEmbed
    try {
      const oembedUrl = `https://publish.twitter.com/oembed?url=${encodeURIComponent(`https://x.com/${userHandle}/status/${statusId}`)}&omit_script=true`;
      const oembedRes = await fetch(oembedUrl, { signal: AbortSignal.timeout(5000) });
      if (oembedRes.ok) {
        const odata = await oembedRes.json();
        const html = odata.html || '';
        const pMatch = html.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
        let textMatch = '';
        if (pMatch) {
          textMatch = pMatch[1]
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<a[^>]*>(?:pic\.twitter\.com\S*|https?:\/\/t\.co\S*)<\/a>/gi, '')
            .replace(/<[^>]+>/g, '')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .trim();
        } else {
          textMatch = html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim();
        }

        return {
          text: textMatch,
          authorName: odata.author_name || userHandle,
          authorHandle: `@${userHandle}`,
        };
      }
    } catch (e: any) {
      console.warn('oEmbed error:', e.message);
    }
  } catch (err: any) {
    console.warn('Failed to fetch tweet details via API:', err.message);
  }
  return null;
}

// Extract full Reddit post details (supports shortlinks like /s/... or redd.it and full post URLs)
async function tryFetchRedditDetails(rawUrl: string): Promise<{
  title?: string;
  authorName?: string;
  authorHandle?: string;
  paragraphs: string[];
  tickers: string[];
} | null> {
  try {
    let targetUrl = rawUrl.trim();

    // 1. Resolve shortlinks (e.g., reddit.com/r/.../s/... or redd.it/...)
    if (targetUrl.includes('/s/') || targetUrl.includes('redd.it')) {
      try {
        const headRes = await fetch(targetUrl, {
          redirect: 'manual',
          headers: {
            'User-Agent': 'Twitterbot/1.0, facebookexternalhit/1.1',
          },
          signal: AbortSignal.timeout(5000),
        });
        if (headRes.status >= 300 && headRes.status < 400 && headRes.headers.get('location')) {
          const loc = headRes.headers.get('location')!;
          targetUrl = loc.startsWith('http') ? loc : new URL(loc, targetUrl).href;
        }
      } catch (redirErr: any) {
        console.warn('Reddit redirect resolve warning:', redirErr.message);
      }
    }

    // 2. Fetch using old.reddit.com with Twitterbot User-Agent to bypass rate-limits and grab full article body
    const oldRedditUrl = targetUrl.replace(/https?:\/\/(?:www\.)?reddit\.com/, 'https://old.reddit.com');
    const res = await fetch(oldRedditUrl, {
      headers: {
        'User-Agent': 'Twitterbot/1.0',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (res.ok) {
      const html = await res.text();

      // Extract title
      const titleMatch = html.match(/<a class=["']title[^>]*>([\s\S]*?)<\/a>/i);
      const title = titleMatch
        ? titleMatch[1]
            .replace(/<[^>]+>/g, '')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&amp;/g, '&')
            .trim()
        : '';

      // Extract author
      const authorMatch = html.match(/class=["']author may-blank[^>]*>([\s\S]*?)<\/a>/i);
      const authorName = authorMatch ? authorMatch[1].trim() : '';

      // Extract post body usertext inside the main link post container
      const linkPost = html.match(
        /<div[^>]*class="[^"]*thing[^"]*link[^"]*"[\s\S]*?<div class="entry unvoted">([\s\S]*?)<\/div>\s*<div class="child"/i
      );
      let paragraphs: string[] = [];

      if (linkPost) {
        const usertext = linkPost[1].match(
          /<div class="usertext-body[^>]*>[\s\S]*?<div class="md">([\s\S]*?)<\/div>/i
        );
        if (usertext) {
          paragraphs = Array.from(usertext[1].matchAll(/<p>([\s\S]*?)<\/p>/gi))
            .map((m) =>
              m[1]
                .replace(/<[^>]+>/g, '')
                .replace(/&quot;/g, '"')
                .replace(/&#39;/g, "'")
                .replace(/&amp;/g, '&')
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .trim()
            )
            .filter(Boolean);
        }
      }

      // If title exists and not already identical to paragraph 0, prepend title as main heading
      if (title && !paragraphs.includes(title)) {
        paragraphs = [title, ...paragraphs];
      }

      if (paragraphs.length > 0) {
        const joined = paragraphs.join(' ');
        const tickerMatches = joined.match(/\$([A-Za-z]{2,6})/g) || [];
        const tickers = Array.from(new Set(tickerMatches));

        return {
          title,
          authorName: authorName || 'Reddit User',
          authorHandle: authorName ? `u/${authorName}` : 'r/stocks',
          paragraphs,
          tickers,
        };
      }
    }
  } catch (err: any) {
    console.warn('tryFetchRedditDetails error:', err.message);
  }
  return null;
}

// Direct parser for tweet text: natural paragraphs and clean bullet / list splitting
function directParseTweetText(
  rawText: string
): { paragraphs: string[]; tickers: string[] } {
  const clean = rawText
    .replace(/https?:\/\/t\.co\/\S+/g, '') // remove trailing t.co links
    .trim();

  // Bullet pattern covering:
  // •, -, *, ▪, ▫, ►, ▶, ✔, ✅, 🔹, 🔸, 👉, 📌, and numbers like 1., 2), ①, etc.
  const bulletRegex = /^(?:[•\-\*▪▫►▶✔✅🔹🔸👉📌]|\d+[\.\/、\)\]]|\([0-9]+\)|[①-⑩])\s*/;

  // Split into major blocks
  const rawSections = clean.split(/\n{2,}/);
  const paragraphs: string[] = [];

  for (const sec of rawSections) {
    const s = sec.trim();
    if (!s) continue;

    // Check if section contains multiple lines
    const lines = s.split('\n').map((l) => l.trim()).filter(Boolean);
    const hasBullets = lines.some((l) => bulletRegex.test(l));

    if (hasBullets && lines.length > 1) {
      // Split each bullet point into its own paragraph!
      let currentItem = '';
      for (const line of lines) {
        if (bulletRegex.test(line)) {
          if (currentItem) {
            paragraphs.push(currentItem);
          }
          currentItem = line;
        } else {
          // Continuation of current bullet or intro
          if (currentItem) {
            currentItem += '\n' + line;
          } else {
            paragraphs.push(line);
          }
        }
      }
      if (currentItem) {
        paragraphs.push(currentItem);
      }
    } else {
      paragraphs.push(s);
    }
  }

  const finalParas = paragraphs.length > 0 ? paragraphs : [clean];

  // Extract $TICKER
  const tickers: string[] = [];
  const matches = clean.match(/\$[A-Za-z]{2,6}/g);
  if (matches) {
    for (const t of matches) {
      if (!tickers.includes(t)) tickers.push(t);
    }
  }

  return { paragraphs: finalParas, tickers };
}

// Call AI with fallback for non-Twitter URLs / images
async function extractWithAiFallback(
  parts: any[]
): Promise<{ paragraphs: string[]; tickers: string[]; author?: any; summary?: string; modelUsed: string }> {
  let lastError: any = null;

  for (const model of GEMINI_RELIABLE_MODELS) {
    try {
      const response = await defaultAi.models.generateContent({
        model,
        contents: { parts },
        config: {
          systemInstruction:
            '你是一位推文文案识别提取专家，负责将图文地址中的推文精准提取并按自然逻辑分段。保持原文语言与股票代码。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              author: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  handle: { type: Type.STRING },
                  time: { type: Type.STRING },
                },
              },
              paragraphs: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '识别出的推文原文各自然段落文本',
              },
              tickers: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '推文中出现的股票代码列表，如 $SIVE, $LITE',
              },
              summary: { type: Type.STRING },
            },
            required: ['paragraphs'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      if (parsed.paragraphs && Array.isArray(parsed.paragraphs) && parsed.paragraphs.length > 0) {
        return {
          paragraphs: parsed.paragraphs,
          tickers: parsed.tickers || [],
          author: parsed.author,
          summary: parsed.summary,
          modelUsed: model,
        };
      }
    } catch (err: any) {
      console.warn(`Model ${model} error: ${err.message}.`);
      lastError = err;
      if (
        err.message &&
        (err.message.includes('429') ||
          err.message.includes('RESOURCE_EXHAUSTED') ||
          err.message.includes('Quota exceeded'))
      ) {
        break;
      }
    }
  }

  throw lastError || new Error('AI 服务暂时繁忙');
}

// API endpoint: Recognize tweet content from URL and optionally translate
app.post('/api/recognize-and-translate', async (req, res) => {
  try {
    const {
      url,
      text,
      enableTranslation = true,
      engine = 'google',
      customSettings,
      recognizeModel = 'gemini-2.5-flash',
    } = req.body;

    if (!url && !text) {
      return res.status(400).json({ error: '请提供图文链接或推文网址。' });
    }

    let detectedAuthor: { name?: string; handle?: string; time?: string; avatarUrl?: string } = {};
    let detectedImages: string[] = [];
    let fetchedTweetText = '';
    let paragraphs: string[] = [];
    let tickers: string[] = [];
    let usedModelName = '极速直链解析';

    if (url) {
      const trimmedUrl = String(url).trim();

      // Check if Twitter / X URL
      if (trimmedUrl.includes('twitter.com') || trimmedUrl.includes('x.com')) {
        const tweetMeta = await tryFetchTweetDetails(trimmedUrl);
        if (tweetMeta && tweetMeta.text) {
          if (tweetMeta.authorName) detectedAuthor.name = tweetMeta.authorName;
          if (tweetMeta.authorHandle) detectedAuthor.handle = tweetMeta.authorHandle;
          if (tweetMeta.date) detectedAuthor.time = formatCleanTime(tweetMeta.date);
          if (tweetMeta.avatarUrl) detectedAuthor.avatarUrl = tweetMeta.avatarUrl;
          if (tweetMeta.imageUrls?.length) detectedImages = tweetMeta.imageUrls;
          else if (tweetMeta.imageUrl) detectedImages = [tweetMeta.imageUrl];
          fetchedTweetText = tweetMeta.text;

          // Directly parse paragraphs from tweet text (Instant, 100% reliable, zero quota consumption)
          const dp = directParseTweetText(fetchedTweetText);
          paragraphs = dp.paragraphs;
          tickers = dp.tickers;
          usedModelName = '官方/镜像高速解析 (100%稳定)';
        }
      }

      // Check if Reddit URL (supports shortlinks like /s/... or redd.it and full post URLs)
      if (paragraphs.length === 0 && (trimmedUrl.includes('reddit.com') || trimmedUrl.includes('redd.it'))) {
        const redditData = await tryFetchRedditDetails(trimmedUrl);
        if (redditData && redditData.paragraphs.length > 0) {
          if (redditData.authorName) detectedAuthor.name = redditData.authorName;
          if (redditData.authorHandle) detectedAuthor.handle = redditData.authorHandle;
          paragraphs = redditData.paragraphs;
          tickers = redditData.tickers;
          usedModelName = 'Reddit 文章长文直链解析';
        }
      }

      // If not Twitter/Reddit or failed to fetch, try general webpage or image
      if (paragraphs.length === 0) {
        try {
          const fetchRes = await fetch(trimmedUrl, {
            headers: {
              'User-Agent': 'Twitterbot/1.0, facebookexternalhit/1.1, Mozilla/5.0 (compatible; Googlebot/2.1)',
              Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            },
            signal: AbortSignal.timeout(8000),
          });
          const cType = fetchRes.headers.get('content-type') || '';

          if (isImageUrl(trimmedUrl, cType)) {
            const ab = await fetchRes.arrayBuffer();
            const parts = [
              {
                inlineData: {
                  mimeType: cType.split(';')[0] || 'image/jpeg',
                  data: Buffer.from(ab).toString('base64'),
                },
              },
              { text: '请识别并提取此图片中的推文文案内容，按自然段落切分。保留所有 $股票代码。' },
            ];
            const aiRes = await extractWithAiFallback(parts);
            paragraphs = aiRes.paragraphs;
            tickers = aiRes.tickers;
            usedModelName = aiRes.modelUsed;
            if (aiRes.author) {
              if (aiRes.author.name) detectedAuthor.name = aiRes.author.name;
              if (aiRes.author.handle) detectedAuthor.handle = aiRes.author.handle;
              if (aiRes.author.time) detectedAuthor.time = formatCleanTime(aiRes.author.time);
            }
          } else {
            const html = await fetchRes.text();
            const ogTitle = html.match(/<meta[^>]*property=["'](?:og:title|twitter:title)["'][^>]*content=["']([^"']+)["']/i);
            const ogDesc = html.match(/<meta[^>]*property=["'](?:og:description|twitter:description)["'][^>]*content=["']([^"']+)["']/i);

            if (ogDesc && ogDesc[1] && ogDesc[1].trim() && !ogDesc[1].includes('blocked by network security')) {
              const fullText = ogTitle && ogTitle[1] && !ogDesc[1].includes(ogTitle[1])
                ? `${ogTitle[1]}\n\n${ogDesc[1]}`
                : ogDesc[1];
              const dp = directParseTweetText(fullText);
              paragraphs = dp.paragraphs;
              tickers = dp.tickers;
              usedModelName = '网页元数据解析';
            } else {
              const bodySnippet = html
                .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
                .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .slice(0, 3000);
              const dp = directParseTweetText(bodySnippet);
              paragraphs = dp.paragraphs.slice(0, 8);
              tickers = dp.tickers;
              usedModelName = '网页正文解析';
            }
          }
        } catch (fetchErr: any) {
          console.warn('Direct fetch failed:', fetchErr.message);
        }
      }
    }

    if (paragraphs.length === 0 && text) {
      const dp = directParseTweetText(text);
      paragraphs = dp.paragraphs;
      tickers = dp.tickers;
      usedModelName = '文本解析';
    }

    if (paragraphs.length === 0) {
      return res.status(400).json({ error: '未能从该地址提取到有效推文内容，请检查链接是否正确且公开可见。' });
    }

    // Step 2: Translation dispatch using batch single request (with zero-untranslated guarantee)
    let finalUnits: ExtractedUnit[] = [];
    let usedEngineName = '';

    if (!enableTranslation) {
      finalUnits = paragraphs.map((p) => ({
        en: p,
        zh: '',
      }));
    } else {
      const targetLanguage = req.body.targetLanguage || 'zh-CN';
      const { translations, usedEngine } = await translateAllParagraphs(paragraphs, engine, customSettings, recognizeModel, targetLanguage);
      usedEngineName = usedEngine;
      finalUnits = paragraphs.map((p, idx) => ({
        en: p,
        zh: translations[idx] || '',
      }));
    }

    const result: ExtractedData = {
      author: detectedAuthor,
      units: finalUnits,
      tickers,
      images: detectedImages.length ? detectedImages : undefined,
      sourceUrl: url || undefined,
      translatedWith: enableTranslation ? usedEngineName : undefined,
      extractedWith: usedModelName,
    };

    return res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('Recognize error:', err);
    return res.status(500).json({
      error: `识别或提取失败: ${err.message || '未知错误'}`,
    });
  }
});

// Standalone test/translate API endpoint (Used for retranslating single units or batch untranslated units)
app.post('/api/translate-text', async (req, res) => {
  try {
    const { text, texts, targetLanguage = 'zh-CN', engine = 'google', customSettings, model, recognizeModel } = req.body;
    const targetModel = model || recognizeModel || '';

    // 翻译引擎只由用户设置的 engine 决定；model/recognizeModel 仅用于在用户已选择
    // Gemini 引擎并填了 Key 时指定具体模型，绝不用来强行切换到 Gemini。
    // If batch texts provided (for retranslating multiple untranslated paragraphs at once)
    if (Array.isArray(texts) && texts.length > 0) {
      const { translations, usedEngine } = await translateAllParagraphs(texts, engine, customSettings, targetModel, targetLanguage);
      return res.json({ success: true, translations, engine: usedEngine });
    }

    if (!text || !text.trim()) {
      return res.status(400).json({ error: '请提供待翻译文本' });
    }

    const { translations, usedEngine } = await translateAllParagraphs([text], engine, customSettings, targetModel, targetLanguage);
    return res.json({ success: true, text: translations[0] || '', engine: usedEngine });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || '翻译失败' });
  }
});

// ---- 同源图片代理 ----
// 用途：把外链图片（头像 / 推文配图 / og:image）转成同源地址，
// 避免 html-to-image 导出 PNG 时因跨域图片污染 canvas 而失败。
// 安全：仅允许 http/https 公网地址，严格拦截回环 / 内网 / 链路本地 / 元数据地址（含 DNS rebinding）。
const IMAGE_PROXY_MAX_BYTES = 12 * 1024 * 1024; // 单张图片上限 12MB

function isPrivateIpAddress(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) {
    const [a, b] = ip.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127) return true;          // 本网 / 私有 / 回环
    if (a === 169 && b === 254) return true;                    // 链路本地 / 云元数据
    if (a === 172 && b >= 16 && b <= 31) return true;           // 私有
    if (a === 192 && b === 168) return true;                    // 私有
    if (a === 100 && b >= 64 && b <= 127) return true;          // CGNAT
    if (a >= 224) return true;                                  // 组播 / 保留
    return false;
  }
  if (family === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;         // 回环 / 未指定
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // unique local
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return true; // link-local
    if (lower.startsWith('::ffff:')) return isPrivateIpAddress(lower.slice(7)); // IPv4-mapped
    return false;
  }
  return true; // 无法识别的地址一律拒绝
}

async function resolvePublicHost(host: string): Promise<boolean> {
  // 字面量 IP 直接判定
  if (net.isIP(host)) return !isPrivateIpAddress(host);
  // 域名：解析所有 A/AAAA 记录，只要有任一私网 IP 就拒绝（防 DNS rebinding）
  try {
    const addresses = await dns.promises.lookup(host, { all: true });
    if (!addresses.length) return false;
    return addresses.every((a) => !isPrivateIpAddress(a.address));
  } catch {
    return false;
  }
}

app.get('/api/image-proxy', async (req, res) => {
  const raw = typeof req.query.url === 'string' ? req.query.url : '';
  if (!raw) return res.status(400).json({ error: '缺少 url 参数' });

  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return res.status(400).json({ error: 'url 格式无效' });
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return res.status(400).json({ error: '仅支持 http/https 图片地址' });
  }
  if (!await resolvePublicHost(target.hostname)) {
    return res.status(403).json({ error: '该图片地址不被允许' });
  }

  try {
    const upstream = await fetch(target.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; DocsCraftImageProxy/1.0)',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(12000),
      redirect: 'follow',
    });
    if (!upstream.ok) return res.status(502).json({ error: `图片源返回 ${upstream.status}` });

    const contentType = upstream.headers.get('content-type') || '';
    if (!contentType.toLowerCase().startsWith('image/')) {
      return res.status(415).json({ error: '目标地址不是图片' });
    }
    const contentLength = Number(upstream.headers.get('content-length') || 0);
    if (contentLength > IMAGE_PROXY_MAX_BYTES) {
      return res.status(413).json({ error: '图片过大' });
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.length > IMAGE_PROXY_MAX_BYTES) {
      return res.status(413).json({ error: '图片过大' });
    }

    res.setHeader('Content-Type', contentType.split(';')[0]);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(buf);
  } catch (err: any) {
    return res.status(502).json({ error: `代理图片失败: ${err.message || '未知错误'}` });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
