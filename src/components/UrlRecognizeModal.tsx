import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Link as LinkIcon,
  X,
  Check,
  Loader2,
  AlertCircle,
  Clipboard,
  Settings,
  Globe,
  FileText,
  Trash2,
  RotateCw,
} from 'lucide-react';
import { RecognizeResult, TranslationConfig, RecognizeModel } from '../types';
import { TranslationSettingsModal } from './TranslationSettingsModal';

interface UrlRecognizeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyResult: (result: RecognizeResult, autoSetMode?: 'both' | 'en') => void;
  translationConfig: TranslationConfig;
  onUpdateTranslationConfig: (cfg: TranslationConfig) => void;
}

const PRESET_EXAMPLES = [
  {
    name: '示例1: 激光光模块推文 (含 $SIVE, $LITE)',
    url: 'https://x.com/LaserMarketDesk/status/1839201948291028',
    mockText:
      "I'll let you decide that for yourself since that was an illustrative laser revenue modeling off $SIVE 100M CW DFB laser/year target.\n\nBut... do you want to know the main reason I like laser companies so much?\n\nThey don't just have to stay laser companies... just look at $LITE!\n\nIf we look at Lumentum's previous Cloud Light acquisition (pluggables)... it enabled more than a 5X+ expansion in served opportunity inside DCs.",
    author: { name: 'Tech Analyst', handle: '@tech_laser', time: '2026年9月' },
  },
  {
    name: '示例2: AI与半导体光学供应链 (含 $NVDA, $TSM)',
    url: 'https://x.com/SemiconductorHQ/status/183929948291028',
    mockText:
      'The demand for high-bandwidth co-packaged optics (CPO) is accelerating rapidly with the deployment of next-gen AI clusters by $NVDA.\n\nKey bottlenecks remain optical transceiver yields and thermal management at 1.6T speeds. $TSM advanced packaging capacity remains the golden constraint through 2027.',
    author: { name: 'Semi Insights', handle: '@SemiconductorHQ', time: '2026年9月' },
  },
  {
    name: '示例3: Reddit 投资讨论短链 (Anthropic IPO)',
    url: 'https://www.reddit.com/r/stocks/s/SempOBqoND',
  },
];

export const UrlRecognizeModal: React.FC<UrlRecognizeModalProps> = ({
  isOpen,
  onClose,
  onApplyResult,
  translationConfig,
  onUpdateTranslationConfig,
}) => {
  const [url, setUrl] = useState('');
  const [enableTranslation, setEnableTranslation] = useState<boolean>(translationConfig.enableTranslation);
  const [selectedModel, setSelectedModel] = useState<RecognizeModel>(
    (translationConfig.recognizeModel as RecognizeModel) || 'direct'
  );
  const [loading, setLoading] = useState(false);
  const [stepMsg, setStepMsg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecognizeResult | null>(null);

  // Retranslation state per unit
  const [translatingUnits, setTranslatingUnits] = useState<{ [key: number]: boolean }>({});
  const [isRetranslatingAll, setIsRetranslatingAll] = useState(false);
  const [retranslateNotice, setRetranslateNotice] = useState<string>('');

  // Settings modal
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Sync settings when modal opens
  useEffect(() => {
    if (isOpen) {
      setEnableTranslation(translationConfig.enableTranslation);
      setSelectedModel((translationConfig.recognizeModel as RecognizeModel) || 'direct');
    }
  }, [isOpen, translationConfig.enableTranslation, translationConfig.recognizeModel]);

  if (!isOpen) return null;

  const handlePasteClipboardUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim().startsWith('http')) {
        setUrl(text.trim());
        setError(null);
      } else {
        setError('剪贴板中未找到以 http 开头的有效网页或图文链接');
      }
    } catch (e) {
      setError('无法读取剪贴板，请直接在输入框中按 Ctrl+V 粘贴链接');
    }
  };

  const handleStartRecognize = async () => {
    if (!url.trim()) {
      setError('请输入图文地址或推文网址');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      setStepMsg('正在获取推文内容与结构分析...');

      const matchedPreset = PRESET_EXAMPLES.find((p) => p.url === url.trim());

      const res = await fetch('/api/recognize-and-translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          text: matchedPreset ? matchedPreset.mockText : undefined,
          enableTranslation,
          engine: translationConfig.engine,
          recognizeModel: selectedModel,
          customSettings: translationConfig.customSettings,
        }),
      });

      setStepMsg(enableTranslation ? '正在进行语义分段与翻译...' : '正在提取推文原文段落...');

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || '识别失败，请检查图文链接是否有效');
      }

      const data: RecognizeResult = json.data;

      // Merge preset author if mock preset matched
      if (matchedPreset && (!data.author?.name || !data.author?.handle)) {
        data.author = { ...matchedPreset.author, ...data.author };
      }

      setResult(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || '识别提取过程中发生错误，请稍后重试');
    } finally {
      setLoading(false);
      setStepMsg('');
    }
  };

  const handleApply = () => {
    if (!result) return;
    // If translation was disabled, prompt to render original English mode directly
    const autoMode = enableTranslation ? 'both' : 'en';
    onApplyResult(result, autoMode);
    onClose();
  };

  const handleUnitEdit = (idx: number, field: 'en' | 'zh', value: string) => {
    if (!result) return;
    const newUnits = [...result.units];
    newUnits[idx] = { ...newUnits[idx], [field]: value };
    setResult({ ...result, units: newUnits });
  };

  const handleDeleteUnit = (idx: number) => {
    if (!result) return;
    const newUnits = result.units.filter((_, i) => i !== idx);
    setResult({ ...result, units: newUnits });
  };

  const getModelDisplayName = (modelKey: string) => {
    switch (modelKey) {
      case 'direct':
        return '免 AI 直链解析 (推荐)';
      case 'gemini-3.8-flash':
        return 'Gemini 3.8 Flash';
      case 'gemini-3.5-flash-lite':
        return 'Gemini 3.5 Flash-Lite';
      case 'gemini-flash-latest':
        return 'Gemini Flash Latest';
      case 'gemini-2.5-flash':
      case 'gemini-2.5-flash-lite':
        return 'Gemini 3.8 Flash';
      default:
        return modelKey;
    }
  };

  // Retranslate untranslated units using the target model
  const retranslateUntranslatedWithModel = async (targetModel: string) => {
    if (!result || !result.units || result.units.length === 0) return;
    const emptyIndices = result.units
      .map((u, i) => (!u.zh || !u.zh.trim() ? i : -1))
      .filter((i) => i !== -1);

    if (emptyIndices.length === 0) return;

    setIsRetranslatingAll(true);
    setRetranslateNotice(`正在使用「${getModelDisplayName(targetModel)}」重新翻译未翻译的 ${emptyIndices.length} 个段落...`);

    const translatingMap: { [key: number]: boolean } = {};
    emptyIndices.forEach((idx) => {
      translatingMap[idx] = true;
    });
    setTranslatingUnits((prev) => ({ ...prev, ...translatingMap }));

    try {
      const nextUnits = [...result.units];
      const textsToTranslate = emptyIndices.map((i) => nextUnits[i].en);

      // Attempt batch translation with the newly selected model
      const res = await fetch('/api/translate-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          texts: textsToTranslate,
          model: targetModel,
          recognizeModel: targetModel,
          engine: translationConfig.engine,
          customSettings: translationConfig.customSettings,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.translations)) {
        emptyIndices.forEach((unitIdx, arrIdx) => {
          if (data.translations[arrIdx]) {
            nextUnits[unitIdx] = {
              ...nextUnits[unitIdx],
              zh: data.translations[arrIdx],
            };
          }
        });
        setResult({
          ...result,
          units: nextUnits,
          translatedWith: data.engine || getModelDisplayName(targetModel),
        });
        setRetranslateNotice(`已使用 ${data.engine || getModelDisplayName(targetModel)} 成功补全翻译！`);
        setTimeout(() => setRetranslateNotice(''), 3500);
      } else {
        // Fallback to sequential translation if batch fails
        for (const i of emptyIndices) {
          try {
            const singleRes = await fetch('/api/translate-text', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: nextUnits[i].en,
                model: targetModel,
                recognizeModel: targetModel,
                engine: translationConfig.engine,
                customSettings: translationConfig.customSettings,
              }),
            });
            const singleData = await singleRes.json();
            if (singleData.success && singleData.text) {
              nextUnits[i] = { ...nextUnits[i], zh: singleData.text };
            }
          } catch (err) {
            console.error(err);
          } finally {
            setTranslatingUnits((prev) => ({ ...prev, [i]: false }));
          }
        }
        setResult({ ...result, units: nextUnits });
        setRetranslateNotice(`已完成补全翻译！`);
        setTimeout(() => setRetranslateNotice(''), 3000);
      }
    } catch (e: any) {
      setRetranslateNotice(`重新翻译失败: ${e.message || '网络异常'}`);
    } finally {
      setIsRetranslatingAll(false);
      setTranslatingUnits({});
    }
  };

  // Model click handler:
  // 当检测到未翻译时，切换上面模型，立即触发重新翻译！
  const handleModelClick = (newModel: RecognizeModel) => {
    setSelectedModel(newModel);
    onUpdateTranslationConfig({
      ...translationConfig,
      recognizeModel: newModel,
    });

    if (result && result.units && result.units.length > 0) {
      const hasUntranslated = result.units.some((u) => !u.zh || !u.zh.trim());
      if (hasUntranslated) {
        retranslateUntranslatedWithModel(newModel);
      } else {
        setRetranslateNotice(`已切换模型为「${getModelDisplayName(newModel)}」`);
        setTimeout(() => setRetranslateNotice(''), 2500);
      }
    }
  };

  // Retranslate single unit using current selectedModel
  const handleRetranslateSingleUnit = async (idx: number) => {
    if (!result || !result.units[idx]) return;
    const unit = result.units[idx];
    if (!unit.en.trim()) return;

    setTranslatingUnits((prev) => ({ ...prev, [idx]: true }));
    try {
      const res = await fetch('/api/translate-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: unit.en,
          model: selectedModel,
          recognizeModel: selectedModel,
          engine: translationConfig.engine,
          customSettings: translationConfig.customSettings,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.text) {
        const nextUnits = [...result.units];
        nextUnits[idx] = { ...nextUnits[idx], zh: data.text };
        setResult({
          ...result,
          units: nextUnits,
          translatedWith: data.engine || getModelDisplayName(selectedModel),
        });
      } else {
        throw new Error(data.error || '翻译接口未返回结果');
      }
    } catch (e: any) {
      alert(`重试翻译失败: ${e.message}`);
    } finally {
      setTranslatingUnits((prev) => ({ ...prev, [idx]: false }));
    }
  };

  // Retranslate all untranslated units using current selectedModel
  const handleRetranslateAllEmpty = async () => {
    await retranslateUntranslatedWithModel(selectedModel);
  };

  // Get readable engine name
  const getEngineBadge = () => {
    switch (translationConfig.engine) {
      case 'openai':
        return 'OpenAI 兼容 API (本地存储配置)';
      case 'deepl':
        return 'DeepL API (本地存储配置)';
      case 'gemini':
        return 'Gemini API (本地存储配置)';
      case 'google':
      default:
        return '谷歌翻译 (默认 · 免Key)';
    }
  };

  const untranslatedCount = result
    ? result.units.filter((u) => !u.zh || !u.zh.trim()).length
    : 0;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
        <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-linear-to-r from-blue-50/50 via-indigo-50/30 to-purple-50/40">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  输入图文地址识别
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                    可自选翻译 / 直出原文
                  </span>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  输入推文网址或图文地址，自动提取文案并智能分段，支持按需翻译或直接渲染原文
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content Body */}
          <div className="p-6 overflow-y-auto flex-1 space-y-5 text-xs">
            {/* URL Input Box */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-gray-700 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-blue-600" />
                  图文地址 / 推文网址 (URL)
                </span>
                <button
                  type="button"
                  onClick={handlePasteClipboardUrl}
                  className="text-xs text-blue-600 hover:text-blue-700 font-normal flex items-center gap-1 cursor-pointer"
                >
                  <Clipboard className="w-3 h-3" />
                  粘贴剪贴板链接
                </button>
              </label>

              <div className="relative">
                <input
                  type="text"
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    setError(null);
                  }}
                  placeholder="例如: https://x.com/user/status/... 或 https://domain.com/article.html"
                  className="w-full px-3.5 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 font-mono transition-all"
                />
                {url && (
                  <button
                    type="button"
                    onClick={() => setUrl('')}
                    className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600 text-xs cursor-pointer"
                  >
                    清空
                  </button>
                )}
              </div>

              {/* Preset quick test links */}
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                <span className="text-[11px] text-gray-400">快速填入测试示例:</span>
                {PRESET_EXAMPLES.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setUrl(p.url);
                      setError(null);
                    }}
                    className="text-[11px] px-2 py-0.5 rounded-md bg-gray-100 hover:bg-blue-50 hover:text-blue-600 text-gray-600 border border-gray-200/80 transition-colors cursor-pointer"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Translation switch and engine bar */}
            <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 space-y-3">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={enableTranslation}
                    onChange={(e) => {
                      setEnableTranslation(e.target.checked);
                      onUpdateTranslationConfig({ ...translationConfig, enableTranslation: e.target.checked });
                    }}
                    className="w-4 h-4 rounded text-blue-600 accent-blue-600 cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-bold text-gray-800">启用自动分段翻译</span>
                    <span className="text-[11px] text-gray-500 ml-1.5">
                      (勾选则自动翻译为中文；取消则仅提取原文并直接渲染)
                    </span>
                  </div>
                </label>

                {/* API Settings button */}
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-700 font-medium px-2.5 py-1 bg-white border border-blue-200 rounded-lg shadow-2xs hover:bg-blue-50/50 transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>翻译引擎与 API 设置</span>
                </button>
              </div>

              {/* Current engine indicator */}
              {enableTranslation ? (
                <div className="flex items-center justify-between pt-1 border-t border-gray-200/70 text-[11px] text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-600" />
                    当前翻译服务: <span className="font-semibold text-gray-800">{getEngineBadge()}</span>
                  </span>
                  <span className="text-[10px] text-gray-400">所有 API 配置仅保存在您的本地浏览器</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 pt-1 border-t border-gray-200/70 text-[11px] text-amber-700">
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>未开启翻译：识别后将按原文自然段落切分，直接渲染原文排版卡片。</span>
                </div>
              )}
            </div>

            {/* Model Selector to permanently solve 503 issue */}
            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  推文内容识别模型 (全部免费可自选):
                </span>
                <span className="text-[11px] text-gray-400 font-normal">
                  遇到 503 拥堵时，可在此随时切换备选模型
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => handleModelClick('direct')}
                  className={`p-2.5 rounded-xl border text-left flex flex-col gap-0.5 cursor-pointer transition-all relative ${
                    selectedModel === 'direct'
                      ? 'border-blue-500 bg-blue-50/70 text-blue-900 ring-2 ring-blue-100 font-semibold shadow-2xs'
                      : 'border-gray-200 hover:border-gray-300 text-gray-700 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs">免 AI 直链解析</span>
                    <span className="text-[9px] px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded font-bold">推荐</span>
                  </div>
                  <span className="text-[10px] text-gray-500 leading-tight">0额度消耗 · 100%稳定无阻</span>
                  {result && untranslatedCount > 0 && selectedModel !== 'direct' && (
                    <span className="text-[9px] text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-1 py-0.5 rounded text-center mt-1">
                      点击以该模式重译
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleModelClick('gemini-3.8-flash')}
                  className={`p-2.5 rounded-xl border text-left flex flex-col gap-0.5 cursor-pointer transition-all relative ${
                    selectedModel === 'gemini-3.8-flash'
                      ? 'border-blue-500 bg-blue-50/70 text-blue-900 ring-2 ring-blue-100 font-semibold shadow-2xs'
                      : 'border-gray-200 hover:border-gray-300 text-gray-700 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs">Gemini 3.8 Flash</span>
                    <span className="text-[9px] px-1.5 py-0.2 bg-purple-100 text-purple-700 rounded font-bold">最新推荐</span>
                  </div>
                  <span className="text-[10px] text-gray-500 leading-tight">深度理解 · 官方最新</span>
                  {result && untranslatedCount > 0 && selectedModel !== 'gemini-3.8-flash' && (
                    <span className="text-[9px] text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-1 py-0.5 rounded text-center mt-1">
                      点击以该模型重译
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleModelClick('gemini-3.5-flash-lite')}
                  className={`p-2.5 rounded-xl border text-left flex flex-col gap-0.5 cursor-pointer transition-all relative ${
                    selectedModel === 'gemini-3.5-flash-lite'
                      ? 'border-blue-500 bg-blue-50/70 text-blue-900 ring-2 ring-blue-100 font-semibold shadow-2xs'
                      : 'border-gray-200 hover:border-gray-300 text-gray-700 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs">3.5 Flash-Lite</span>
                    <span className="text-[9px] px-1.5 py-0.2 bg-blue-100 text-blue-700 rounded font-bold">低延迟</span>
                  </div>
                  <span className="text-[10px] text-gray-500 leading-tight">超大并发 · 毫秒级响应</span>
                  {result && untranslatedCount > 0 && selectedModel !== 'gemini-3.5-flash-lite' && (
                    <span className="text-[9px] text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-1 py-0.5 rounded text-center mt-1">
                      点击以该模型重译
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleModelClick('gemini-flash-latest')}
                  className={`p-2.5 rounded-xl border text-left flex flex-col gap-0.5 cursor-pointer transition-all relative ${
                    selectedModel === 'gemini-flash-latest'
                      ? 'border-blue-500 bg-blue-50/70 text-blue-900 ring-2 ring-blue-100 font-semibold shadow-2xs'
                      : 'border-gray-200 hover:border-gray-300 text-gray-700 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs">Flash Latest</span>
                    <span className="text-[9px] px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded font-bold">通用</span>
                  </div>
                  <span className="text-[10px] text-gray-500 leading-tight">通用别名 · 自动容灾</span>
                  {result && untranslatedCount > 0 && selectedModel !== 'gemini-flash-latest' && (
                    <span className="text-[9px] text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-1 py-0.5 rounded text-center mt-1">
                      点击以该模型重译
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>{error}</div>
              </div>
            )}

            {/* Action Trigger Button */}
            <button
              type="button"
              disabled={loading || !url.trim()}
              onClick={handleStartRecognize}
              className="w-full py-3 px-4 bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium text-sm rounded-xl shadow-md shadow-blue-500/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{stepMsg || '处理中...'}</span>
                </>
              ) : enableTranslation ? (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>识别推文内容并自动分段翻译</span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" />
                  <span>识别推文内容并直接渲染原文</span>
                </>
              )}
            </button>

            {/* Recognition Results Preview Area */}
            {result && (
              <div className="space-y-4 pt-3 border-t border-gray-200">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-gray-800">识别与分段结果</span>
                    <span className="text-[11px] px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full font-medium">
                      已提取 {result.units.length} 个段落
                    </span>
                    {result.extractedWith && (
                      <span className="text-[10px] px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200/60 rounded-full">
                        解析: {result.extractedWith}
                      </span>
                    )}
                    {result.translatedWith && (
                      <span className="text-[10px] px-2 py-0.5 bg-purple-50 text-purple-700 border border-purple-200/60 rounded-full">
                        翻译: {result.translatedWith}
                      </span>
                    )}
                    {!enableTranslation && (
                      <span className="text-[10px] px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">
                        原文直出模式
                      </span>
                    )}
                  </div>
                  {result.tickers && result.tickers.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-gray-400">检测代码:</span>
                      {result.tickers.map((t, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Retranslation live status notice */}
                {retranslateNotice && (
                  <div className="p-2.5 px-3 bg-blue-50 border border-blue-200 text-blue-800 rounded-xl text-xs flex items-center justify-between gap-2 shadow-2xs">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin shrink-0" />
                      <span>{retranslateNotice}</span>
                    </span>
                  </div>
                )}

                {/* Banner if some paragraphs are untranslated */}
                {enableTranslation && untranslatedCount > 0 && (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs text-amber-800 flex-wrap gap-2">
                    <span className="flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>检测到有 <strong className="text-amber-900">{untranslatedCount}</strong> 个段落暂无翻译</span>
                      <span className="text-[11px] text-amber-700/80 hidden sm:inline">（直接点击上方任意模型可切换并立即重新翻译，或点击右侧一键补全）</span>
                    </span>
                    <button
                      type="button"
                      disabled={isRetranslatingAll}
                      onClick={handleRetranslateAllEmpty}
                      className="px-3 py-1 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white rounded-lg font-medium text-[11px] flex items-center gap-1 cursor-pointer transition-colors shadow-2xs ml-auto"
                    >
                      {isRetranslatingAll ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>正在重新翻译...</span>
                        </>
                      ) : (
                        <>
                          <RotateCw className="w-3 h-3" />
                          <span>一键补全未翻译段落 ({getModelDisplayName(selectedModel)})</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Author info recognized */}
                {result.author && (result.author.name || result.author.handle || result.author.time) && (
                  <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl flex items-center gap-3 text-xs">
                    <div className="w-7 h-7 rounded-full bg-linear-to-tr from-amber-500 to-red-500 text-white font-bold flex items-center justify-center text-xs">
                      {(result.author.name || 'X').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <span className="font-bold text-gray-900">{result.author.name || '推文作者'}</span>
                      {result.author.handle && (
                        <span className="text-gray-500 ml-1.5">{result.author.handle}</span>
                      )}
                      {result.author.time && (
                        <span className="text-gray-400 ml-2">· {result.author.time}</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Units List */}
                <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                  {result.units.map((unit, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border text-xs space-y-2 relative group transition-colors ${
                        enableTranslation && !unit.zh.trim()
                          ? 'bg-amber-50/50 border-amber-200'
                          : 'bg-gray-50 border-gray-200'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-gray-400">
                        <span className="font-medium text-gray-600">段落 {idx + 1}</span>
                        <div className="flex items-center gap-2">
                          {enableTranslation && (
                            <button
                              type="button"
                              disabled={translatingUnits[idx]}
                              onClick={() => handleRetranslateSingleUnit(idx)}
                              className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-[11px] cursor-pointer"
                              title="重新翻译此段"
                            >
                              <RotateCw className={`w-3 h-3 ${translatingUnits[idx] ? 'animate-spin text-blue-600' : ''}`} />
                              <span>{translatingUnits[idx] ? '翻译中...' : unit.zh ? '重新翻译' : '补全翻译'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteUnit(idx)}
                            className="text-gray-400 hover:text-red-500 transition-colors"
                            title="删除该段"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-medium text-gray-500 mb-0.5">
                          {enableTranslation ? '原文:' : '推文正文段落:'}
                        </div>
                        <textarea
                          value={unit.en}
                          onChange={(e) => handleUnitEdit(idx, 'en', e.target.value)}
                          rows={2}
                          className="w-full p-1.5 text-xs bg-white border border-gray-200 rounded-lg text-gray-800 resize-y"
                        />
                      </div>
                      {enableTranslation && (
                        <div>
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-[11px] font-medium text-blue-600">中文翻译:</span>
                            {!unit.zh && (
                              <span className="text-[10px] text-amber-600">未翻译 (可点击右上角补全)</span>
                            )}
                          </div>
                          <textarea
                            value={unit.zh}
                            onChange={(e) => handleUnitEdit(idx, 'zh', e.target.value)}
                            placeholder="点击右上角「补全翻译」或在此手动输入中文..."
                            rows={2}
                            className={`w-full p-1.5 text-xs bg-white rounded-lg text-gray-800 resize-y border ${
                              !unit.zh.trim() ? 'border-amber-300' : 'border-blue-200'
                            }`}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Apply Button */}
                <button
                  type="button"
                  onClick={handleApply}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {enableTranslation ? '一键导入到双语排版卡片并完成渲染' : '一键导入并直接渲染原文排版卡片'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between text-xs text-gray-500">
            <span>
              {enableTranslation
                ? `默认使用谷歌翻译，也可在设置中配置其它 API (仅存本地)`
                : `当前模式：不翻译，仅提取原文直接渲染`}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
            >
              关闭
            </button>
          </div>
        </div>
      </div>

      {/* Translation Settings Modal */}
      <TranslationSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        config={translationConfig}
        onUpdateConfig={onUpdateTranslationConfig}
      />
    </>
  );
};
