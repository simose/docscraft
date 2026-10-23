import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
  Sparkles,
  Copy,
  Download,
  BookOpen,
  Check,
  AlertCircle,
  Link as LinkIcon,
  ChevronDown,
  ChevronUp,
  FileText,
  Edit3,
  Trash2,
  Plus,
  Settings,
  Globe,
  Loader2,
  Languages,
} from 'lucide-react';
import { TweetItem, TweetUnit, RenderMode, RecognizeResult, TranslationConfig, CardTheme, AppStyle } from './types';
import { getBuiltinRawExample, parseTweetHtmlInput, extractTickers, formatCleanTime } from './utils/parser';
import { renderCardToCanvas, savePNG, copyCanvas } from './utils/exporter';
import { TweetCard } from './components/TweetCard';
import { UrlRecognizeModal } from './components/UrlRecognizeModal';
import { SystemSettingsModal } from './components/SystemSettingsModal';
import { loadTranslationConfig, saveTranslationConfig } from './utils/translationStorage';
import { CARD_THEMES } from './utils/themePresets';
import { getLanguageName, getDefaultPreviewTweet, detectSystemLanguage, TARGET_LANGUAGES } from './utils/languages';

/** 系统风格默认色卡（必有颜色，无「无色」项）；须与 index.css :root 的 --app-accent 一致 */
const DEFAULT_APP_ACCENT = '#6366f1';

export default function App() {
  const { t } = useTranslation();
  const builtinExample = getBuiltinRawExample(detectSystemLanguage().code);

  // Input HTML state (empty by default, no example content)
  const [srcHtml, setSrcHtml] = useState<string>('');

  // Render options state
  const [mode, setMode] = useState<RenderMode>('both');
  const [cardTheme, setCardTheme] = useState<CardTheme>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('tweet_card_theme_v1');
      if (saved && ['classic', 'dark', 'paper', 'indigo'].includes(saved)) {
        return saved as CardTheme;
      }
    }
    return 'classic';
  });
  const [showHead, setShowHead] = useState<boolean>(false);
  const [name, setName] = useState<string>('');
  const [handle, setHandle] = useState<string>('');
  const [time, setTime] = useState<string>('');

  const handleUpdateTheme = (newTheme: CardTheme) => {
    setCardTheme(newTheme);
    try {
      localStorage.setItem('tweet_card_theme_v1', newTheme);
    } catch (e) {}
  };

  // ===== 系统风格（应用级 UI 风格）=====
  // 默认柔和拟物（三种风格中排第一）
  const [appStyle, setAppStyle] = useState<AppStyle>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('app_style_v1');
      if (saved === 'glassmorphism' || saved === 'neumorphism' || saved === 'bento') return saved;
    }
    return 'neumorphism';
  });
  const [appAccent, setAppAccent] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('app_accent_v1');
      if (saved) return saved;
    }
    return DEFAULT_APP_ACCENT;
  });

  // 同步到 <html>：data-app-style 驱动全局 CSS，--app-accent 驱动整套风格配色
  useLayoutEffect(() => {
    const rootEl = document.documentElement;
    rootEl.dataset.appStyle =
      appStyle === 'neumorphism' ? 'neu' : appStyle === 'bento' ? 'bento' : 'glass';
    rootEl.style.setProperty('--app-accent', appAccent);
  }, [appStyle, appAccent]);

  const handleUpdateAppStyle = (next: AppStyle) => {
    setAppStyle(next);
    try {
      localStorage.setItem('app_style_v1', next);
    } catch (e) {}
  };

  const handleUpdateAppAccent = (next: string) => {
    setAppAccent(next);
    try {
      localStorage.setItem('app_accent_v1', next);
    } catch (e) {}
  };

  // Translation configuration (strictly saved in localStorage)
  const [translationConfig, setTranslationConfig] = useState<TranslationConfig>(() => loadTranslationConfig());
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

  // Tweets data state
  const [tweets, setTweets] = useState<TweetItem[]>([]);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  // Modal state for "输入图文地址，自动识别推文内容并分段翻译"
  const [isUrlModalOpen, setIsUrlModalOpen] = useState<boolean>(false);

  // Edit units panel accordion
  const [showEditor, setShowEditor] = useState<boolean>(false);

  // Card element references for export
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Export / copy status per card
  const [copyingIndex, setCopyingIndex] = useState<number | null>(null);
  const [exportingIndex, setExportingIndex] = useState<number | null>(null);

  // Show temporary toast message
  const showToast = (text: string, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => {
      setToast(null);
    }, 3200);
  };

  const handleUpdateTranslationConfig = (cfg: TranslationConfig) => {
    setTranslationConfig(cfg);
    saveTranslationConfig(cfg);
    showToast(t('toast.configUpdated'));
  };

  const [isExtractingUrl, setIsExtractingUrl] = useState<boolean>(false);
  const [isTranslatingInput, setIsTranslatingInput] = useState<boolean>(false);
  const [targetLangOpen, setTargetLangOpen] = useState<boolean>(false);
  const [targetLangPos, setTargetLangPos] = useState<{ top: number; left: number } | null>(null);
  const targetLangBtnRef = useRef<HTMLButtonElement | null>(null);

  // 打开目标语言弹层：用 portal 渲染到 body（避开玻璃拟态 section 的 stacking context 遮挡）
  const openTargetLang = () => {
    const el = targetLangBtnRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      const width = 224; // w-56
      const left = Math.min(r.left, window.innerWidth - width - 8);
      setTargetLangPos({ top: r.bottom + 8, left: Math.max(8, left) });
    }
    setTargetLangOpen(true);
  };
  const autoExtractTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Extract from HTML textarea or auto-recognize URL
  const handleExtractFromTextarea = async (htmlContent = srcHtml) => {
    setErrorMessage('');
    const trimmed = htmlContent.trim();

    // Check if the input is an HTTP URL (e.g. https://x.com/... or https://...)
    if (/^https?:\/\/\S+$/i.test(trimmed) || (trimmed.startsWith('http') && !trimmed.includes('<') && !trimmed.includes('\n'))) {
      setIsExtractingUrl(true);
      showToast(t('toast.urlDetected'));
      try {
        const res = await fetch('/api/recognize-and-translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: trimmed,
            enableTranslation: translationConfig.enableTranslation,
            targetLanguage: translationConfig.targetLanguage || 'zh-CN',
            engine: translationConfig.engine,
            customSettings: translationConfig.customSettings,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || t('url.errorGeneric'));
        }
        handleApplyRecognizeResult(json.data, translationConfig.enableTranslation ? 'both' : 'en');
        showToast(t('toast.recognizeSuccess'));
      } catch (err: any) {
        setErrorMessage(err.message || t('toast.recognizeFail'));
        showToast(err.message || t('toast.recognizeFail'), true);
      } finally {
        setIsExtractingUrl(false);
      }
      return;
    }

    // 当非输入解析非链接的时候：自动清空该项内容显示头部信息(昵称/账号/时间)
    setName('');
    setHandle('');
    setTime('');
    setShowHead(false);

    const res = parseTweetHtmlInput(htmlContent);
    if (!res.ok || res.tweets.length === 0) {
      setErrorMessage(res.error || t('error.noTweet'));
      setTweets([]);
      return;
    }

    const items: TweetItem[] = res.tweets.map((unitList, idx) => ({
      id: `tw-${idx}-${Date.now()}`,
      author: {
        name: '',
        handle: '',
        time: '',
      },
      units: unitList,
      tickers: extractTickers(unitList),
      rawSource: htmlContent,
    }));

    setTweets(items);
    showToast(t('toast.extractedTweets', { count: items.length }));
  };

  // 输入变化时防抖自动触发「提取并渲染」；程序化 setSrcHtml 不会触发 onChange，故不会死循环
  const handleSrcChange = (value: string) => {
    setSrcHtml(value);
    if (autoExtractTimer.current) clearTimeout(autoExtractTimer.current);
    const trimmed = value.trim();
    if (!trimmed) {
      setErrorMessage('');
      return;
    }
    autoExtractTimer.current = setTimeout(() => {
      handleExtractFromTextarea(value);
    }, 600);
  };

  // 目标语言选择（Panel ② 左侧按钮）：更新并持久化到 translationConfig
  const handleSelectTargetLang = (code: string) => {
    handleUpdateTranslationConfig({ ...translationConfig, targetLanguage: code });
    setTargetLangOpen(false);
  };

  // Panel ①「翻译」按钮：将输入的地址或内容翻译为目标语言
  const handleTranslateInput = async () => {
    const content = srcHtml.trim();
    if (!content) {
      setErrorMessage(t('error.emptyInput'));
      showToast(t('error.emptyInput'), true);
      return;
    }
    setIsTranslatingInput(true);
    setErrorMessage('');
    try {
      const isUrl =
        /^https?:\/\/\S+$/i.test(content) ||
        (content.startsWith('http') && !content.includes('<') && !content.includes('\n'));

      if (isUrl) {
        const res = await fetch('/api/recognize-and-translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: content,
            enableTranslation: true,
            targetLanguage: translationConfig.targetLanguage || 'zh-CN',
            engine: translationConfig.engine,
            customSettings: translationConfig.customSettings,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || t('url.errorGeneric'));
        }
        handleApplyRecognizeResult(json.data, 'both');
        showToast(t('toast.recognizeSuccess'));
      } else {
        const res = parseTweetHtmlInput(content);
        if (!res.ok || res.tweets.length === 0) {
          setErrorMessage(res.error || t('error.noTweet'));
          showToast(res.error || t('error.noTweet'), true);
          return;
        }
        const units = res.tweets.flat();
        const sources = units.map((u) => u.en || u.zh).filter((s) => s.trim().length > 0);
        if (sources.length === 0) {
          setErrorMessage(t('error.noTweet'));
          showToast(t('error.noTweet'), true);
          return;
        }
        const tRes = await fetch('/api/translate-text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            texts: sources,
            targetLanguage: translationConfig.targetLanguage || 'zh-CN',
            engine: translationConfig.engine,
            customSettings: translationConfig.customSettings,
          }),
        });
        const tData = await tRes.json();
        const translations: string[] =
          tData.translations && Array.isArray(tData.translations) ? tData.translations : [];
        const translatedUnits: TweetUnit[] = units.map((u, idx) => {
          const src = u.en || u.zh;
          const zh = translations[idx] || '';
          return { id: u.id || `tr-u-${idx}-${Date.now()}`, en: src, zh };
        });
        const newItem: TweetItem = {
          id: `translated-input-${Date.now()}`,
          author: { name: name || '', handle: handle || '', time: time || '' },
          units: translatedUnits,
          tickers: extractTickers(translatedUnits),
        };
        setTweets([newItem]);
        setMode('both');
        setShowHead(!!(name || handle || time));
        showToast(t('toast.translatedUnits', { count: translatedUnits.length }));
      }
    } catch (err: any) {
      setErrorMessage(err.message || t('toast.translateFail'));
      showToast(err.message || t('toast.translateFail'), true);
    } finally {
      setIsTranslatingInput(false);
    }
  };

  // Load built-in example (Twitter HTML)
  const handleLoadBuiltin = () => {
    setSrcHtml(builtinExample);
    setName('Laser Market Desk');
    setHandle('@LaserAnalyst');
    setTime('2026年9月');
    setShowHead(true);
    const res = parseTweetHtmlInput(builtinExample);
    if (res.ok && res.tweets.length > 0) {
      const items: TweetItem[] = res.tweets.map((unitList, idx) => ({
        id: `tw-${idx}-${Date.now()}`,
        author: {
          name: 'Laser Market Desk',
          handle: '@LaserAnalyst',
          time: '2026年9月',
        },
        units: unitList,
        tickers: extractTickers(unitList),
        rawSource: builtinExample,
      }));
      setTweets(items);
      showToast(t('toast.loadedExample'));
    }
  };

  // Clear all
  const handleClear = () => {
    setSrcHtml('');
    setTweets([]);
    setName('');
    setHandle('');
    setTime('');
    setShowHead(false);
    setErrorMessage(t('toast.cleared'));
  };

  // Apply result from URL AI recognition
  const handleApplyRecognizeResult = (result: RecognizeResult, autoMode?: 'both' | 'en') => {
    if (result.author) {
      if (result.author.name) setName(result.author.name);
      if (result.author.handle) setHandle(result.author.handle);
      if (result.author.time) setTime(formatCleanTime(result.author.time));
      setShowHead(true);
    }

    const units: TweetUnit[] = result.units.map((u, i) => ({
      id: `rec-u-${i}-${Date.now()}`,
      en: u.en,
      zh: u.zh || '',
    }));

    const detectedTickers = result.tickers && result.tickers.length > 0 ? result.tickers : extractTickers(units);

    const newItem: TweetItem = {
      id: `rec-tweet-${Date.now()}`,
      author: {
        name: result.author?.name || name || t('url.author'),
        handle: result.author?.handle || handle || '',
        time: formatCleanTime(result.author?.time || time || ''),
      },
      units,
      tickers: detectedTickers,
    };

    setTweets([newItem]);

    if (autoMode) {
      setMode(autoMode);
    } else {
      const hasZh = units.some((u) => !!u.zh.trim());
      setMode(hasZh ? 'both' : 'en');
    }

    // Also update readable text representation in textarea
    const textRepresentation = units
      .map((u) => (u.zh ? `${u.en}\n\n${u.zh}` : u.en))
      .join('\n\n---\n\n');
    setSrcHtml(textRepresentation);
    setErrorMessage('');

    const hasZh = units.some((u) => !!u.zh.trim());
    if (hasZh) {
      showToast(t('toast.translatedUnits', { count: units.length }));
    } else {
      showToast(t('toast.extractedUnits', { count: units.length }));
    }
  };

  const defaultPreviewTweet = getDefaultPreviewTweet(detectSystemLanguage().code);

  const activeCards = tweets.length > 0 ? tweets : [defaultPreviewTweet];

  // Export card to PNG
  const handleExportPNG = (index: number) => {
    const el = cardRefs.current[index];
    if (!el) {
      showToast(t('toast.noCardDomExport'), true);
      return;
    }
    setExportingIndex(index);
    renderCardToCanvas(el, async (canvas, err) => {
      setExportingIndex(null);
      if (!canvas || err) {
        showToast(t('toast.exportFail', { msg: err?.message || t('common.unknownError') }), true);
        return;
      }
      const filename = activeCards.length > 1 ? `推文文案卡片_${index + 1}.png` : '推文文案卡片.png';
      await savePNG(canvas, filename);
      showToast(t('toast.exportSuccess', { filename, width: canvas.width, height: canvas.height }));
    });
  };

  // Copy card image to clipboard
  const handleCopyImage = (index: number) => {
    const el = cardRefs.current[index];
    if (!el) {
      showToast(t('toast.noCardDomCopy'), true);
      return;
    }
    setCopyingIndex(index);
    renderCardToCanvas(el, async (canvas, err) => {
      if (!canvas || err) {
        setCopyingIndex(null);
        showToast(t('toast.genImageFail', { msg: err?.message || t('common.unknownError') }), true);
        return;
      }
      const res = await copyCanvas(canvas);
      setCopyingIndex(null);
      showToast(res.message, !res.ok);
    });
  };

  // Copy pure text
  const handleCopyText = (index: number) => {
    const tweet = activeCards[index];
    if (!tweet) return;
    const lines = tweet.units
      .map((u) => {
        if (mode === 'en') return u.en || u.zh;
        if (mode === 'zh') return u.zh || u.en;
        if (u.zh && u.en && u.zh.trim() !== u.en.trim()) {
          return `${u.en}\n${u.zh}`;
        }
        return u.zh || u.en;
      })
      .join('\n\n');

    navigator.clipboard
      .writeText(lines)
      .then(() => {
        showToast(t('toast.copyTextSuccess'));
      })
      .catch(() => {
        showToast(t('toast.copyTextFail'), true);
      });
  };

  // Unit edits
  const handleUpdateUnit = (tweetIdx: number, unitIdx: number, field: 'en' | 'zh', val: string) => {
    setTweets((prev) => {
      const next = [...prev];
      const t = { ...next[tweetIdx] };
      const u = [...t.units];
      u[unitIdx] = { ...u[unitIdx], [field]: val };
      t.units = u;
      t.tickers = extractTickers(u);
      next[tweetIdx] = t;
      return next;
    });
  };

  const handleDeleteUnit = (tweetIdx: number, unitIdx: number) => {
    setTweets((prev) => {
      const next = [...prev];
      const t = { ...next[tweetIdx] };
      t.units = t.units.filter((_, i) => i !== unitIdx);
      t.tickers = extractTickers(t.units);
      next[tweetIdx] = t;
      return next;
    });
  };

  const handleTranslateSingleUnit = async (tweetIdx: number, unitIdx: number) => {
    const tweet = tweets[tweetIdx];
    if (!tweet || !tweet.units[unitIdx]) return;
    const text = tweet.units[unitIdx].en;
    if (!text.trim()) return;

    showToast(t('toast.translatingSegment'));
    try {
      const res = await fetch('/api/translate-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          targetLanguage: translationConfig.targetLanguage || 'zh-CN',
          engine: translationConfig.engine,
          customSettings: translationConfig.customSettings,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.text) {
        handleUpdateUnit(tweetIdx, unitIdx, 'zh', data.text);
        showToast(t('toast.translatedSegment'));
      } else {
        showToast(data.error || t('toast.translateFail'), true);
      }
    } catch (e: any) {
      showToast(t('toast.translateRequestFail', { msg: e.message }), true);
    }
  };

  const handleAddUnit = (tweetIdx: number) => {
    setTweets((prev) => {
      const next = [...prev];
      const t = { ...next[tweetIdx] };
      t.units = [...t.units, { id: `add-${Date.now()}`, en: '', zh: '' }];
      next[tweetIdx] = t;
      return next;
    });
  };

  // Auto extract on initial mount：预填系统语言对应的默认说明文案（渲染卡片 + 写入输入框）
  useEffect(() => {
    setSrcHtml(builtinExample);
    handleExtractFromTextarea(builtinExample);
  }, []);

  // Update tweet author when fields change
  useEffect(() => {
    setTweets((prev) =>
      prev.map((t) => ({
        ...t,
        author: {
          ...t.author,
          name,
          handle,
          time,
        },
      }))
    );
  }, [name, handle, time]);

  // 目标语言弹层：随滚动/缩放重新定位，Escape 关闭（portal 渲染在 body 层级）
  useEffect(() => {
    if (!targetLangOpen) return;
    const update = () => {
      const el = targetLangBtnRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const width = 224;
      const left = Math.min(r.left, window.innerWidth - width - 8);
      setTargetLangPos({ top: r.bottom + 8, left: Math.max(8, left) });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTargetLangOpen(false);
    };
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      window.removeEventListener('keydown', onKey);
    };
  }, [targetLangOpen]);

  const totalUnits = tweets.reduce((acc, t) => acc + t.units.length, 0);

  const getEngineShortName = () => {
    switch (translationConfig.engine) {
      case 'openai':
        return t('settings.apiOpenai');
      case 'deepl':
        return t('settings.apiDeepl');
      case 'gemini':
        return t('settings.apiGemini');
      case 'google':
      default:
        return t('settings.apiGoogle');
    }
  };

  return (
    <div className="min-h-screen bg-[#eef1f5] text-[#1a1a1a] app-root">
      {/* Top Sticky Header */}
      <header className="app-panel sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#e3e8ee] px-3.5 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2.5">
          <img
            src="/docscraft.png"
            alt="docscraft"
            className="w-8 h-8 rounded-lg object-cover shadow-sm shrink-0"
          />
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2">
          {/* System Settings button */}
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="app-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 active:scale-[0.98] text-gray-800 text-xs font-semibold transition-all cursor-pointer min-h-[36px] border border-gray-200 shadow-2xs"
            title={t('header.systemSettingsDesc')}
          >
            <Settings className="w-3.5 h-3.5 text-gray-600" />
            <span>{t('header.systemSettings')}</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-[860px] mx-auto px-3 sm:px-4 py-3 sm:py-6 pb-24 space-y-3 sm:space-y-4">
        {/* Toast Notification */}
        {toast && (
          <div
            className={`fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl shadow-lg text-xs font-medium flex items-center gap-2 transition-all ${
              toast.isError
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-emerald-500/10'
            }`}
          >
            {toast.isError ? (
              <AlertCircle className="w-4 h-4 text-red-500" />
            ) : (
              <Check className="w-4 h-4 text-emerald-600" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Panel ①: 原始内容输入与识别 */}
        <section className="bg-white border border-[#e3e8ee] rounded-2xl p-3.5 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2.5 sm:mb-3">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                1
              </span>
              <h2 className="text-sm font-bold text-gray-900">{t('input.title')}</h2>
            </div>
              <span className="text-[11px] sm:text-xs text-[#8a94a3] hidden sm:inline">
                {t('input.hint')}
              </span>
          </div>

          <textarea
            value={srcHtml}
            onChange={(e) => handleSrcChange(e.target.value)}
            spellCheck={false}
            placeholder={t('input.placeholder')}
            className="w-full min-h-[120px] sm:min-h-[140px] p-3 sm:p-3.5 border border-[#e3e8ee] rounded-xl text-sm sm:text-xs font-mono leading-relaxed bg-[#fbfcfe] text-[#333] focus:outline-none focus:border-blue-500 focus:bg-white resize-y transition-colors"
          />

          {/* Action Button Row */}
          <div className="flex items-center justify-between flex-wrap gap-2.5 mt-3 pt-1">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                disabled={isExtractingUrl}
                onClick={() => handleExtractFromTextarea()}
                className="app-btn-primary flex-1 sm:flex-initial px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-60 text-white text-xs font-semibold transition-all shadow-xs cursor-pointer flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px]"
              >
                {isExtractingUrl ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t('input.recognizing')}</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{t('input.extract')}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isTranslatingInput || isExtractingUrl}
                onClick={handleTranslateInput}
                className="app-btn flex-1 sm:flex-initial px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg bg-white border border-blue-200 hover:bg-blue-50 active:scale-[0.98] disabled:opacity-60 text-blue-600 text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px]"
              >
                {isTranslatingInput ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t('input.translating')}</span>
                  </>
                ) : (
                  <>
                    <Languages className="w-3.5 h-3.5" />
                    <span>{t('input.translate')}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleClear}
                className="app-btn px-3.5 py-2.5 sm:py-2 rounded-xl sm:rounded-lg bg-gray-100 hover:bg-gray-200 active:scale-[0.98] text-gray-600 text-xs font-medium transition-all cursor-pointer min-h-[42px] sm:min-h-[36px]"
              >
                {t('input.clear')}
              </button>
            </div>

            {errorMessage && (
              <span className="w-full sm:w-auto text-xs text-red-600 bg-red-50 border border-red-100 px-3 py-1.5 rounded-lg flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {errorMessage}
              </span>
            )}
          </div>
        </section>

        {/* Panel ②: 推文渲染与翻译 */}
        <section className="bg-white border border-[#e3e8ee] rounded-2xl p-3.5 sm:p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                2
              </span>
              <h2 className="text-sm font-bold text-gray-900">{t('render.title')}</h2>
            </div>
          </div>

          {/* Controls row: Mode & Header Toggle */}
          <div className="flex items-center justify-between flex-wrap gap-2.5 pt-1">
            {/* Target language selector (left) */}
            <div className="relative">
              <button
                ref={targetLangBtnRef}
                type="button"
                onClick={() => (targetLangOpen ? setTargetLangOpen(false) : openTargetLang())}
                className="app-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl sm:rounded-lg bg-white border border-gray-200 hover:bg-gray-50 active:scale-[0.98] text-gray-700 text-xs font-medium transition-all cursor-pointer min-h-[36px] shadow-2xs"
              >
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                <span className="text-[#6b7686]">{t('render.targetLang')}</span>
                <span className="font-semibold text-gray-800">{getLanguageName(translationConfig.targetLanguage || 'zh-CN')}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${targetLangOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {targetLangOpen && targetLangPos && createPortal(
              <>
                <div className="fixed inset-0 z-[999]" onClick={() => setTargetLangOpen(false)} />
                <div
                  style={{ top: targetLangPos.top, left: targetLangPos.left }}
                  className="fixed z-[1000] w-56 max-h-72 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-lg p-1.5 space-y-0.5"
                >
                  <div className="px-2 py-1 text-[11px] font-bold text-gray-400">{t('render.targetLangPopover')}</div>
                  {TARGET_LANGUAGES.map((lang) => {
                    const sel = (translationConfig.targetLanguage || 'zh-CN') === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => handleSelectTargetLang(lang.code)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                          sel ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <span className="flex flex-col">
                          <span className="text-xs font-medium">{lang.name}</span>
                          <span className="text-[10px] text-gray-400">{lang.nativeName}</span>
                        </span>
                        {sel && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </>,
              document.body
            )}

            <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
              <span className="text-xs font-medium text-[#6b7686] shrink-0">{t('render.modeLabel')}</span>
              <div className="app-segmented inline-flex bg-[#eef1f5] rounded-xl p-1 gap-1 text-xs w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setMode('both')}
                  aria-pressed={mode === 'both'}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg transition-all cursor-pointer text-center ${
                    mode === 'both' ? 'bg-white text-blue-600 font-bold shadow-xs' : 'text-[#5a6572]'
                  }`}
                >
                  {t('render.modeBoth')}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('en')}
                  aria-pressed={mode === 'en'}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg transition-all cursor-pointer text-center ${
                      mode === 'en' ? 'bg-white text-blue-600 font-bold shadow-xs' : 'text-[#5a6572]'
                    }`}
                  >
                    {t('render.modeEn')}
                  </button>
                <button
                  type="button"
                  onClick={() => setMode('zh')}
                  aria-pressed={mode === 'zh'}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg transition-all cursor-pointer text-center ${
                      mode === 'zh' ? 'bg-white text-blue-600 font-bold shadow-xs' : 'text-[#5a6572]'
                    }`}
                  >
                    {t('render.modeZh')}
                  </button>
              </div>
            </div>

            {/* Show Header Checkbox */}
            <label className="flex items-center gap-2 text-xs text-[#444] cursor-pointer select-none py-1">
              <input
                type="checkbox"
                checked={showHead}
                onChange={(e) => setShowHead(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 accent-blue-600 cursor-pointer"
              />
              <span className="font-medium">{t('render.showHead')}</span>
            </label>
          </div>

          {/* Author Meta inputs */}
          {showHead && (
            <div className="pt-2 border-t border-dashed border-[#e3e8ee] space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="app-inset flex items-center gap-2 bg-[#fbfcfe] px-3 py-1 rounded-xl border border-[#e3e8ee]">
                  <span className="text-[#8a94a3] text-[11px] shrink-0">{t('render.authorNickname')}</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="可留空"
                    className="w-full bg-transparent text-xs py-1 focus:outline-none"
                  />
                </div>

                <div className="app-inset flex items-center gap-2 bg-[#fbfcfe] px-3 py-1 rounded-xl border border-[#e3e8ee]">
                  <span className="text-[#8a94a3] text-[11px] shrink-0">{t('render.authorHandle')}</span>
                  <input
                    type="text"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    placeholder="@xxx"
                    className="w-full bg-transparent text-xs py-1 focus:outline-none"
                  />
                </div>

                <div className="app-inset flex items-center gap-2 bg-[#fbfcfe] px-3 py-1 rounded-xl border border-[#e3e8ee]">
                  <span className="text-[#8a94a3] text-[11px] shrink-0">{t('render.authorTime')}</span>
                  <input
                    type="text"
                    value={time}
                    onChange={(e) => setTime(formatCleanTime(e.target.value))}
                    placeholder="如 2026年9月"
                    className="w-full bg-transparent text-xs py-1 focus:outline-none"
                  />
                </div>
              </div>

              {/* Toggle Paragraph Editor */}
              {tweets.length > 0 && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setShowEditor(!showEditor)}
                    className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 cursor-pointer py-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{showEditor ? t('render.editorToggleClose') : t('render.editorToggleOpen')}</span>
                    {showEditor ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Collapsible Unit Editor */}
          {showEditor && tweets.length > 0 && (
            <div className="p-3 sm:p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-3 mt-2">
              <div className="flex items-center justify-between text-xs text-gray-700 font-bold">
                <span>{t('render.editorTitle')}</span>
                <button
                  type="button"
                  onClick={() => handleAddUnit(0)}
                  className="flex items-center gap-1 text-blue-600 hover:text-blue-700 text-xs font-normal cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> {t('render.addUnit')}
                </button>
              </div>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {tweets[0]?.units.map((unit, uIdx) => (
                  <div
                    key={unit.id || uIdx}
                    className="p-3 bg-white border border-gray-200 rounded-xl text-xs space-y-1.5 relative"
                  >
                    <div className="flex items-center justify-between text-gray-400 text-[11px]">
                      <span>{t('render.unit')} {uIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteUnit(0, uIdx)}
                        className="text-gray-400 hover:text-red-500"
                        title={t('render.deleteUnit')}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <div>
                      <span className="text-[11px] text-gray-500 font-medium">{t('render.original')}</span>
                      <textarea
                        value={unit.en}
                        onChange={(e) => handleUpdateUnit(0, uIdx, 'en', e.target.value)}
                        rows={2}
                        className="w-full mt-0.5 p-1.5 text-xs bg-gray-50 border border-gray-200 rounded text-gray-800"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-blue-600 font-medium">{t('render.translationLabel')}</span>
                        <button
                          type="button"
                          onClick={() => handleTranslateSingleUnit(0, uIdx)}
                          className="text-[10px] text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer font-normal"
                        >
                          <Sparkles className="w-2.5 h-2.5" />
                          <span>{unit.zh ? t('render.retranslate') : t('render.fillTranslate')}</span>
                        </button>
                      </div>
                      <textarea
                        value={unit.zh}
                        onChange={(e) => handleUpdateUnit(0, uIdx, 'zh', e.target.value)}
                        placeholder={t('render.translationPlaceholder')}
                        rows={2}
                        className="w-full mt-0.5 p-1.5 text-xs bg-blue-50/50 border border-blue-200 rounded text-gray-800"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Panel ③: 渲染预览与单卡导出 */}
        <section id="card-preview-section" className="bg-white border border-[#e3e8ee] rounded-2xl p-3.5 sm:p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                3
              </span>
              <h2 className="text-sm font-bold text-gray-900">{t('preview.title')}</h2>
            </div>
            <span className="text-xs text-[#8a94a3]">
              {tweets.length > 0
                ? totalUnits === 1
                  ? t('preview.single')
                  : t('preview.multi', { count: tweets.length, units: totalUnits })
                : t('preview.empty')}
            </span>
          </div>

          {/* Cards Stage */}
          <div className="flex flex-col items-center gap-6 py-1">
            {activeCards.map((tweet, idx) => (
              <div key={tweet.id || idx} className="w-full max-w-[560px] flex flex-col gap-3 mx-auto">
                {activeCards.length > 1 && (
                  <div className="text-xs font-bold text-blue-600 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                    {t('preview.tweetCounter', { index: idx + 1, total: activeCards.length })}
                  </div>
                )}

                {/* High Quality Card */}
                <TweetCard
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  tweet={tweet}
                  mode={mode}
                  showHead={showHead}
                  theme={cardTheme}
                />

                {/* Card Action Bar (Optimized for Mobile Touch) */}
                <div className="pt-1 w-full">
                  <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:justify-end sm:gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyText(idx)}
                      className="app-btn py-2.5 sm:py-1.5 px-3 rounded-xl sm:rounded-lg bg-gray-100 hover:bg-gray-200 active:scale-[0.98] text-gray-700 text-xs font-medium transition-all cursor-pointer flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px]"
                      title={t('preview.copyTextTitle')}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{t('preview.copyText')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyImage(idx)}
                      disabled={copyingIndex === idx || exportingIndex === idx}
                      className="app-btn py-2.5 sm:py-1.5 px-3 rounded-xl sm:rounded-lg bg-[#eef2ff] hover:bg-[#e2e9ff] active:scale-[0.98] disabled:opacity-50 text-blue-600 text-xs font-medium transition-all cursor-pointer flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px]"
                    >
                      {copyingIndex === idx ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copyingIndex === idx ? t('preview.copying') : t('preview.copyImage')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportPNG(idx)}
                      disabled={copyingIndex === idx || exportingIndex === idx}
                      className="app-btn-primary py-2.5 sm:py-1.5 px-3 rounded-xl sm:rounded-lg bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50 text-white text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs min-h-[42px] sm:min-h-[36px]"
                    >
                      {exportingIndex === idx ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>{exportingIndex === idx ? t('preview.exporting') : t('preview.exportPng')}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Modal Dialog for Recognizing Tweet from URL */}
      <UrlRecognizeModal
        isOpen={isUrlModalOpen}
        onClose={() => setIsUrlModalOpen(false)}
        onApplyResult={handleApplyRecognizeResult}
        translationConfig={translationConfig}
        onUpdateTranslationConfig={handleUpdateTranslationConfig}
      />

      {/* System Settings Modal */}
      <SystemSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        config={translationConfig}
        onUpdateConfig={handleUpdateTranslationConfig}
        currentTheme={cardTheme}
        onUpdateTheme={handleUpdateTheme}
        appStyle={appStyle}
        onUpdateAppStyle={handleUpdateAppStyle}
        appAccent={appAccent}
        onUpdateAppAccent={handleUpdateAppAccent}
      />
    </div>
  );
}
