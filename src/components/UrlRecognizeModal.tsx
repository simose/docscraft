import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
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
import { fetchWithTimeout, isTimeoutError } from '../utils/fetchWithTimeout';

interface UrlRecognizeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyResult: (result: RecognizeResult, autoSetMode?: 'both' | 'en') => void;
  translationConfig: TranslationConfig;
  onUpdateTranslationConfig: (cfg: TranslationConfig) => void;
}

const PRESET_EXAMPLES = [
  {
    nameKey: 'preset.preset1',
    url: 'https://x.com/LaserMarketDesk/status/1839201948291028',
    mockText:
      "I'll let you decide that for yourself since that was an illustrative laser revenue modeling off $SIVE 100M CW DFB laser/year target.\n\nBut... do you want to know the main reason I like laser companies so much?\n\nThey don't just have to stay laser companies... just look at $LITE!\n\nIf we look at Lumentum's previous Cloud Light acquisition (pluggables)... it enabled more than a 5X+ expansion in served opportunity inside DCs.",
    author: { name: 'Tech Analyst', handle: '@tech_laser', time: '2026年9月' },
  },
  {
    nameKey: 'preset.preset2',
    url: 'https://x.com/SemiconductorHQ/status/183929948291028',
    mockText:
      'The demand for high-bandwidth co-packaged optics (CPO) is accelerating rapidly with the deployment of next-gen AI clusters by $NVDA.\n\nKey bottlenecks remain optical transceiver yields and thermal management at 1.6T speeds. $TSM advanced packaging capacity remains the golden constraint through 2027.',
    author: { name: 'Semi Insights', handle: '@SemiconductorHQ', time: '2026年9月' },
  },
  {
    nameKey: 'preset.preset3',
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
  const { t } = useTranslation();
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
        setError(t('url.errorClipboardInvalid'));
      }
    } catch (e) {
      setError(t('url.errorClipboardRead'));
    }
  };

  const handleStartRecognize = async () => {
    if (!url.trim()) {
      setError(t('url.errorEmptyUrl'));
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      setStepMsg(t('url.stepFetch'));

      const matchedPreset = PRESET_EXAMPLES.find((p) => p.url === url.trim());

      const res = await fetchWithTimeout('/api/recognize-and-translate', {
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

      setStepMsg(enableTranslation ? t('url.stepTranslate') : t('url.stepExtract'));

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || t('url.errorGeneric'));
      }

      const data: RecognizeResult = json.data;

      // Merge preset author if mock preset matched
      if (matchedPreset && (!data.author?.name || !data.author?.handle)) {
        data.author = { ...matchedPreset.author, ...data.author };
      }

      setResult(data);
    } catch (err: any) {
      console.error(err);
      setError(isTimeoutError(err) ? t('toast.translateTimeout') : err.message || t('url.errorProcess'));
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
        return t('url.modelDirect');
      case 'gemini-3.8-flash':
        return t('url.model38');
      case 'gemini-3.5-flash-lite':
        return t('url.model35lite');
      case 'gemini-flash-latest':
        return t('url.modelLatest');
      case 'gemini-2.5-flash':
      case 'gemini-2.5-flash-lite':
        return t('url.model38');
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
    setRetranslateNotice(
      t('url.retranslating', { model: getModelDisplayName(targetModel), count: emptyIndices.length })
    );

    const translatingMap: { [key: number]: boolean } = {};
    emptyIndices.forEach((idx) => {
      translatingMap[idx] = true;
    });
    setTranslatingUnits((prev) => ({ ...prev, ...translatingMap }));

    try {
      const nextUnits = [...result.units];
      const textsToTranslate = emptyIndices.map((i) => nextUnits[i].en);

      // Attempt batch translation with the newly selected model
      const res = await fetchWithTimeout('/api/translate-text', {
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
        setRetranslateNotice(t('url.retransDone', { model: data.engine || getModelDisplayName(targetModel) }));
        setTimeout(() => setRetranslateNotice(''), 3500);
      } else {
        // Fallback to sequential translation if batch fails
        for (const i of emptyIndices) {
          try {
            const singleRes = await fetchWithTimeout('/api/translate-text', {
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
        setRetranslateNotice(t('url.retransDoneSimple'));
        setTimeout(() => setRetranslateNotice(''), 3000);
      }
    } catch (e: any) {
      setRetranslateNotice(
        isTimeoutError(e)
          ? t('toast.translateTimeout')
          : t('url.retransFail', { msg: e.message || t('url.networkError') })
      );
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
        setRetranslateNotice(t('url.modelSwitched', { model: getModelDisplayName(newModel) }));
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
      const res = await fetchWithTimeout('/api/translate-text', {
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
        throw new Error(data.error || t('toast.translateFail'));
      }
    } catch (e: any) {
      alert(isTimeoutError(e) ? t('toast.translateTimeout') : t('url.retryFail', { msg: e.message }));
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
                  {t('url.title')}
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                    {t('url.tag')}
                  </span>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {t('url.desc')}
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
                  {t('url.label')}
                </span>
                <button
                  type="button"
                  onClick={handlePasteClipboardUrl}
                  className="text-xs text-blue-600 hover:text-blue-700 font-normal flex items-center gap-1 cursor-pointer"
                >
                  <Clipboard className="w-3 h-3" />
                  {t('url.pasteClipboard')}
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
                  placeholder={t('url.inputPlaceholder')}
                  className="w-full px-3.5 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 font-mono transition-all"
                />
                {url && (
                  <button
                    type="button"
                    onClick={() => setUrl('')}
                    className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600 text-xs cursor-pointer"
                  >
                    {t('url.clear')}
                  </button>
                )}
              </div>

              {/* Preset quick test links */}
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                <span className="text-[11px] text-gray-400">{t('url.quickFill')}</span>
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
                    {t(p.nameKey)}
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
                    <span className="text-xs font-bold text-gray-800">{t('url.enableTranslate')}</span>
                    <span className="text-[11px] text-gray-500 ml-1.5">
                      {t('url.enableTranslateHint')}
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
                  <span>{t('translateSettings.title')}</span>
                </button>
              </div>

              {/* Current engine indicator */}
              {enableTranslation ? (
                <div className="flex items-center justify-between pt-1 border-t border-gray-200/70 text-[11px] text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-600" />
                    {t('url.currentEngine')}
                    <span className="font-semibold text-gray-800">{getEngineBadge()}</span>
                  </span>
                  <span className="text-[10px] text-gray-400">{t('url.localOnly')}</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 pt-1 border-t border-gray-200/70 text-[11px] text-amber-700">
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('url.noTranslate')}</span>
                </div>
              )}
            </div>

            {/* Model Selector to permanently solve 503 issue */}
            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  {t('url.modelLabel')}
                </span>
                <span className="text-[11px] text-gray-400 font-normal">
                  {t('url.model503Hint')}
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
                    <span className="text-xs">{t('url.modelDirect')}</span>
                    <span className="text-[9px] px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded font-bold">{t('url.modelDirectTag')}</span>
                  </div>
                  <span className="text-[10px] text-gray-500 leading-tight">{t('url.modelDirectDesc')}</span>
                  {result && untranslatedCount > 0 && selectedModel !== 'direct' && (
                    <span className="text-[9px] text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-1 py-0.5 rounded text-center mt-1">
                      {t('url.modelDirectRetrans')}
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
                    <span className="text-xs">{t('url.model38')}</span>
                    <span className="text-[9px] px-1.5 py-0.2 bg-purple-100 text-purple-700 rounded font-bold">{t('url.model38Tag')}</span>
                  </div>
                  <span className="text-[10px] text-gray-500 leading-tight">{t('url.model38Desc')}</span>
                  {result && untranslatedCount > 0 && selectedModel !== 'gemini-3.8-flash' && (
                    <span className="text-[9px] text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-1 py-0.5 rounded text-center mt-1">
                      {t('url.modelDirectRetrans')}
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
                    <span className="text-xs">{t('url.model35lite')}</span>
                    <span className="text-[9px] px-1.5 py-0.2 bg-blue-100 text-blue-700 rounded font-bold">{t('url.model35liteTag')}</span>
                  </div>
                  <span className="text-[10px] text-gray-500 leading-tight">{t('url.model35liteDesc')}</span>
                  {result && untranslatedCount > 0 && selectedModel !== 'gemini-3.5-flash-lite' && (
                    <span className="text-[9px] text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-1 py-0.5 rounded text-center mt-1">
                      {t('url.modelDirectRetrans')}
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
                    <span className="text-xs">{t('url.modelLatest')}</span>
                    <span className="text-[9px] px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded font-bold">{t('url.modelLatestTag')}</span>
                  </div>
                  <span className="text-[10px] text-gray-500 leading-tight">{t('url.modelLatestDesc')}</span>
                  {result && untranslatedCount > 0 && selectedModel !== 'gemini-flash-latest' && (
                    <span className="text-[9px] text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-1 py-0.5 rounded text-center mt-1">
                      {t('url.modelDirectRetrans')}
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
                  <span>{stepMsg}</span>
                </>
              ) : enableTranslation ? (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{t('url.recognizeAndTranslate')}</span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" />
                  <span>{t('url.recognizeOriginal')}</span>
                </>
              )}
            </button>

            {/* Recognition Results Preview Area */}
            {result && (
              <div className="space-y-4 pt-3 border-t border-gray-200">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-gray-800">{t('url.resultTitle')}</span>
                    <span className="text-[11px] px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full font-medium">
                      {t('url.extracted', { count: result.units.length })}
                    </span>
                    {result.extractedWith && (
                      <span className="text-[10px] px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200/60 rounded-full">
                        {t('url.parsed')}{result.extractedWith}
                      </span>
                    )}
                    {result.translatedWith && (
                      <span className="text-[10px] px-2 py-0.5 bg-purple-50 text-purple-700 border border-purple-200/60 rounded-full">
                        {t('url.translated')}{result.translatedWith}
                      </span>
                    )}
                    {!enableTranslation && (
                      <span className="text-[10px] px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">
                        {t('url.originalMode')}
                      </span>
                    )}
                  </div>
                  {result.tickers && result.tickers.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-gray-400">{t('url.detectedTickers')}</span>
                      {result.tickers.map((tk, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded"
                        >
                          {tk}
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
                      <span>{t('url.untranslatedBanner', { count: untranslatedCount })}</span>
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
                          <span>{t('url.retranslatingLabel')}</span>
                        </>
                      ) : (
                        <>
                          <RotateCw className="w-3 h-3" />
                          <span>{t('url.fillAllUntranslated', { model: getModelDisplayName(selectedModel) })}</span>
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
                      <span className="font-bold text-gray-900">{result.author.name || t('url.author')}</span>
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
                        <span className="font-medium text-gray-600">{t('url.paragraph', { index: idx + 1 })}</span>
                        <div className="flex items-center gap-2">
                          {enableTranslation && (
                            <button
                              type="button"
                              disabled={translatingUnits[idx]}
                              onClick={() => handleRetranslateSingleUnit(idx)}
                              className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-[11px] cursor-pointer"
                              title={t('url.retranslateSegment')}
                            >
                              <RotateCw className={`w-3 h-3 ${translatingUnits[idx] ? 'animate-spin text-blue-600' : ''}`} />
                              <span>{translatingUnits[idx] ? t('url.translating') : unit.zh ? t('url.retranslateSegment') : t('url.fillSegment')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteUnit(idx)}
                            className="text-gray-400 hover:text-red-500 transition-colors"
                            title={t('url.deleteSegment')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-medium text-gray-500 mb-0.5">
                          {enableTranslation ? t('url.originalLabel') : t('url.originalParagraphLabel')}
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
                            <span className="text-[11px] font-medium text-blue-600">{t('url.translationLabel')}</span>
                            {!unit.zh && (
                              <span className="text-[10px] text-amber-600">{t('url.untranslatedHint')}</span>
                            )}
                          </div>
                          <textarea
                            value={unit.zh}
                            onChange={(e) => handleUnitEdit(idx, 'zh', e.target.value)}
                            placeholder={t('url.translationPlaceholder')}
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
                    {enableTranslation ? t('url.applyTranslate') : t('url.applyOriginal')}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between text-xs text-gray-500">
            <span>
              {enableTranslation
                ? t('url.defaultEngine')
                : t('url.currentModeNoTranslate')}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
            >
              {t('common.close')}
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
