import { TweetItem } from '../types';

export interface TargetLanguageOption {
  code: string;
  name: string;
  nativeName: string;
  googleCode: string;
  deeplCode?: string;
}

export const TARGET_LANGUAGES: TargetLanguageOption[] = [
  { code: 'zh-CN', name: '中文 (简体)', nativeName: '中文 (简体)', googleCode: 'zh-CN', deeplCode: 'ZH' },
  { code: 'zh-TW', name: '中文 (繁体)', nativeName: '中文 (繁體)', googleCode: 'zh-TW', deeplCode: 'ZH' },
  { code: 'en', name: '英语', nativeName: 'English', googleCode: 'en', deeplCode: 'EN-US' },
  { code: 'ja', name: '日语', nativeName: '日本語', googleCode: 'ja', deeplCode: 'JA' },
  { code: 'ko', name: '韩语', nativeName: '한국어', googleCode: 'ko', deeplCode: 'KO' },
  { code: 'fr', name: '法语', nativeName: 'Français', googleCode: 'fr', deeplCode: 'FR' },
  { code: 'de', name: '德语', nativeName: 'Deutsch', googleCode: 'de', deeplCode: 'DE' },
  { code: 'es', name: '西班牙语', nativeName: 'Español', googleCode: 'es', deeplCode: 'ES' },
  { code: 'ru', name: '俄语', nativeName: 'Русский', googleCode: 'ru', deeplCode: 'RU' },
  { code: 'pt', name: '葡萄牙语', nativeName: 'Português', googleCode: 'pt', deeplCode: 'PT-PT' },
  { code: 'ar', name: '阿拉伯语', nativeName: 'العربية', googleCode: 'ar', deeplCode: 'AR' },
  { code: 'th', name: '泰语', nativeName: 'ไทย', googleCode: 'th' },
  { code: 'vi', name: '越南语', nativeName: 'Tiếng Việt', googleCode: 'vi' },
  { code: 'it', name: '意大利语', nativeName: 'Italiano', googleCode: 'it', deeplCode: 'IT' },
];

export function detectSystemLanguage(): { code: string; label: string } {
  if (typeof navigator === 'undefined') return { code: 'zh-CN', label: '中文 (简体)' };
  const raw = (navigator.language || (navigator as any).userLanguage || 'zh-CN').toLowerCase();

  if (raw.startsWith('zh-tw') || raw.startsWith('zh-hk') || raw.startsWith('zh-mo')) {
    return { code: 'zh-TW', label: '中文 (繁体)' };
  }
  if (raw.startsWith('zh')) {
    return { code: 'zh-CN', label: '中文 (简体)' };
  }
  if (raw.startsWith('en')) {
    return { code: 'en', label: '英语 (English)' };
  }
  if (raw.startsWith('ja')) {
    return { code: 'ja', label: '日语 (日本語)' };
  }
  if (raw.startsWith('ko')) {
    return { code: 'ko', label: '韩语 (한국어)' };
  }
  if (raw.startsWith('fr')) {
    return { code: 'fr', label: '法语 (Français)' };
  }
  if (raw.startsWith('de')) {
    return { code: 'de', label: '德语 (Deutsch)' };
  }
  if (raw.startsWith('es')) {
    return { code: 'es', label: '西班牙语 (Español)' };
  }
  if (raw.startsWith('ru')) {
    return { code: 'ru', label: '俄语 (Русский)' };
  }
  if (raw.startsWith('pt')) {
    return { code: 'pt', label: '葡萄牙语 (Português)' };
  }
  if (raw.startsWith('ar')) {
    return { code: 'ar', label: '阿拉伯语 (العربية)' };
  }
  if (raw.startsWith('th')) {
    return { code: 'th', label: '泰语 (ไทย)' };
  }
  if (raw.startsWith('vi')) {
    return { code: 'vi', label: '越南语 (Tiếng Việt)' };
  }
  if (raw.startsWith('it')) {
    return { code: 'it', label: '意大利语 (Italiano)' };
  }
  return { code: 'zh-CN', label: '中文 (简体)' };
}

export function getLanguageName(code: string): string {
  const found = TARGET_LANGUAGES.find((l) => l.code === code);
  return found ? found.name : code;
}

export function getGoogleLangCode(code: string): string {
  const found = TARGET_LANGUAGES.find((l) => l.code === code);
  return found ? found.googleCode : code;
}

export function getDeepLLangCode(code: string): string {
  const found = TARGET_LANGUAGES.find((l) => l.code === code);
  return (found && found.deeplCode) ? found.deeplCode : 'ZH';
}

export const PREVIEW_COPY_BY_LANG: Record<string, string> = {
  'zh-CN': '推文（识别并翻译）与 Markdown 文档渲染为图片',
  'zh': '推文（识别并翻译）与 Markdown 文档渲染为图片',
  'zh-TW': '推文（識別並翻譯）與 Markdown 文件渲染為圖片',
  'en': 'Tweets (recognized and translated) and Markdown documents rendered as images',
  'ja': 'ツイート（認識・翻訳済み）と Markdown ドキュメントの画像化',
  'ko': '트윗(인식 및 번역됨)과 Markdown 문서의 이미지 렌더링',
  'es': 'Tweets (reconocidos y traducidos) y documentos Markdown renderizados como imágenes',
  'fr': "Tweets (reconnus et traduits) et documents Markdown rendus sous forme d'images",
  'de': 'Tweets (erkannt und übersetzt) und Markdown-Dokumente als Bilder gerendert',
  'ru': 'Твиты (распознанные и переведенные) и документы Markdown, отображаемые как изображения',
  'pt': 'Tweets (reconhecidos e traduzidos) e documentos Markdown renderizados como imagens',
  'it': 'Tweet (riconosciuti e tradotti) e documenti Markdown visualizzati come immagini',
  'ar': 'التغريدات (المتعرف عليها والمترجمة) ومستندات Markdown المعروضة كصور',
  'th': 'ทวีต (ที่รับรู้และแปลแล้ว) และเอกสาร Markdown ที่แสดงผลเป็นรูปภาพ',
  'vi': 'Tweet (đã nhận dạng và dịch) và tài liệu Markdown được hiển thị dưới dạng hình ảnh',
};

export function getPreviewCopy(langCode: string): string {
  const code = (langCode || 'zh-CN').trim();
  return (
    PREVIEW_COPY_BY_LANG[code] ||
    PREVIEW_COPY_BY_LANG[code.split('-')[0]] ||
    PREVIEW_COPY_BY_LANG['zh-CN']
  );
}

/**
 * 统一的「默认/示例」预览卡片数据源。
 * 设置中的「卡片视觉风格」预览、主界面渲染预览、以及导出图片三处共用同一份数据，
 * 以保证默认文案完全一致；正文随目标语言变化（多语言）。
 */
export function getDefaultPreviewTweet(langCode: string): TweetItem {
  const copy = getPreviewCopy(langCode);
  // 默认/示例卡片不含任何预设的作者、标签等示例内容；
  // 仅展示与系统语言对应的默认说明文案（见 PREVIEW_COPY_BY_LANG）。
  return {
    id: 'default-preview-card',
    author: { name: '', handle: '', time: '' },
    units: [{ id: 'u-preview-default', en: copy, zh: copy }],
    tickers: [],
  };
}
