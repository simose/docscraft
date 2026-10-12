import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Settings,
  Shield,
  Key,
  Globe,
  Check,
  X,
  Loader2,
  Sparkles,
  AlertCircle,
  Palette,
  Laptop,
  Languages,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { TranslationConfig, TranslationEngine, CardTheme, AppStyle } from '../types';
import { CARD_THEMES } from '../utils/themePresets';
import { TARGET_LANGUAGES, detectSystemLanguage, getLanguageName, getDefaultPreviewTweet } from '../utils/languages';
import { saveTranslationConfig } from '../utils/translationStorage';

interface SystemSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: TranslationConfig;
  onUpdateConfig: (newConfig: TranslationConfig) => void;
  currentTheme: CardTheme;
  onUpdateTheme: (newTheme: CardTheme) => void;
  appStyle: AppStyle;
  onUpdateAppStyle: (next: AppStyle) => void;
  /** 色卡主色：必有颜色（无「无色」项），用于改写整套风格的配色 */
  appAccent: string;
  onUpdateAppAccent: (next: string) => void;
}

const APP_STYLE_EN: Record<AppStyle, string> = {
  neumorphism: 'Neumorphism',
  glassmorphism: 'Glassmorphism',
  bento: 'Bento Layout',
};
const APP_STYLE_OPTIONS: { id: AppStyle; key: string }[] = [
  { id: 'neumorphism', key: 'neumorphism' },
  { id: 'glassmorphism', key: 'glassmorphism' },
  { id: 'bento', key: 'bento' },
];

const APP_ACCENT_PRESETS: string[] = [
  '#6366f1',
  '#0ea5e9',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#14b8a6',
];

export const SystemSettingsModal: React.FC<SystemSettingsModalProps> = ({
  isOpen,
  onClose,
  config,
  onUpdateConfig,
  currentTheme,
  onUpdateTheme,
  appStyle,
  onUpdateAppStyle,
  appAccent,
  onUpdateAppAccent,
}) => {
  const { t } = useTranslation();
  // Theme state
  const [selectedTheme, setSelectedTheme] = useState<CardTheme>(currentTheme);

  // Target Language state
  const systemLang = detectSystemLanguage();
  const [targetLanguage, setTargetLanguage] = useState<string>(
    config.targetLanguage || systemLang.code
  );

  // Engine state
  const [engine, setEngine] = useState<TranslationEngine>(config.engine);
  const [openaiKey, setOpenaiKey] = useState(config.customSettings.openai.apiKey);
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState(config.customSettings.openai.baseUrl);
  const [openaiModel, setOpenaiModel] = useState(config.customSettings.openai.model);
  const [deeplKey, setDeeplKey] = useState(config.customSettings.deepl.authKey);
  const [deeplType, setDeeplType] = useState<'free' | 'pro'>(config.customSettings.deepl.type);
  const [geminiKey, setGeminiKey] = useState(config.customSettings.gemini.apiKey);

  // Accordion state: default null (all closed)
  const [expandedSection, setExpandedSection] = useState<'appstyle' | 'theme' | 'language' | 'api' | null>(null);

  // Reset to all closed whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setExpandedSection(null);
      setSelectedTheme(currentTheme);
      setTargetLanguage(config.targetLanguage || detectSystemLanguage().code);
      setEngine(config.engine);
      setOpenaiKey(config.customSettings.openai.apiKey);
      setOpenaiBaseUrl(config.customSettings.openai.baseUrl);
      setOpenaiModel(config.customSettings.openai.model);
      setDeeplKey(config.customSettings.deepl.authKey);
      setDeeplType(config.customSettings.deepl.type);
      setGeminiKey(config.customSettings.gemini.apiKey);
      setTestResult(null);
    }
  }, [isOpen, currentTheme, config]);

  // Test state
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  if (!isOpen) return null;

  // 与渲染预览、导出共用同一份默认卡片数据源；
  // 设置内的「卡片视觉风格」预览跟随当前选择的翻译目标语言（targetLanguage）变化
  const previewTweet = getDefaultPreviewTweet(targetLanguage);

  const handleToggleSection = (sec: 'appstyle' | 'theme' | 'language' | 'api') => {
    setExpandedSection(expandedSection === sec ? null : sec);
  };

  const handleSave = () => {
    const updated: TranslationConfig = {
      ...config,
      engine,
      targetLanguage,
      customSettings: {
        openai: {
          apiKey: openaiKey.trim(),
          baseUrl: openaiBaseUrl.trim() || 'https://api.openai.com/v1',
          model: openaiModel.trim() || 'gpt-4o-mini',
        },
        deepl: {
          authKey: deeplKey.trim(),
          type: deeplType,
        },
        gemini: {
          apiKey: geminiKey.trim(),
        },
      },
    };
    saveTranslationConfig(updated);
    onUpdateConfig(updated);
    onUpdateTheme(selectedTheme);
    onClose();
  };

  const handleTestEngine = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const sample = "Tlife is like a boat.";
      const res = await fetch('/api/translate-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sample,
          engine,
          targetLanguage,
          customSettings: {
            openai: {
              apiKey: openaiKey.trim(),
              baseUrl: openaiBaseUrl.trim() || 'https://api.openai.com/v1',
              model: openaiModel.trim() || 'gpt-4o-mini',
            },
            deepl: {
              authKey: deeplKey.trim(),
              type: deeplType,
            },
            gemini: {
              apiKey: geminiKey.trim(),
            },
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || t('common.unknownError'));
      }
      setTestResult({
        ok: true,
        msg: t('translateSettings.testSuccess', { engine: data.engine, text: data.text }),
      });
    } catch (e: any) {
      setTestResult({
        ok: false,
        msg: t('translateSettings.testFail', { msg: e.message }),
      });
    } finally {
      setTesting(false);
    }
  };

  const engineNameMap: Record<TranslationEngine, string> = {
    google: t('settings.apiGoogle'),
    gemini: t('settings.apiGemini'),
    openai: t('settings.apiOpenai'),
    deepl: t('settings.apiDeepl'),
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="app-panel bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header (No verbose description) */}
        <div className="app-strip flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-[#fbfcfe]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <Settings className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-gray-900 leading-tight">{t('settings.title')}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Scrollable Body: 3 Independent Collapsible Rows */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3 text-xs text-gray-700">
          {/* 栏目 ⓪: 系统风格（应用级 UI 风格，选择即时生效） */}
          <div className="app-row border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-2xs transition-all">
            <button
              type="button"
              onClick={() => handleToggleSection('appstyle')}
              className="w-full px-4 py-3.5 flex items-center justify-between bg-[#fbfcfe] hover:bg-gray-50/80 transition-colors cursor-pointer text-left select-none"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-gray-900 text-xs">{t('settings.sectionAppStyle')}</div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    {t(`appStyle.${appStyle}`)} {APP_STYLE_EN[appStyle]}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {expandedSection === 'appstyle' ? (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                )}
              </div>
            </button>

            {/* Section 0 Expanded Content */}
            {expandedSection === 'appstyle' && (
              <div className="p-3.5 sm:p-4 border-t border-gray-100 space-y-4 bg-white animate-in fade-in duration-100">
                {/* 风格选项 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {APP_STYLE_OPTIONS.map((opt) => {
                    const isSelected = appStyle === opt.id;
                    const previewBg =
                      opt.id === 'glassmorphism'
                        ? 'linear-gradient(135deg, rgba(255,255,255,0.9), rgba(214,216,219,0.75))'
                        : opt.id === 'bento'
                          ? 'linear-gradient(135deg, #ffffff, #eef1f5)'
                          : '#e3e8f3';
                    const previewShadow =
                      opt.id === 'glassmorphism'
                        ? '0 6px 18px rgba(31,41,55,0.16)'
                        : opt.id === 'bento'
                          ? '0 8px 20px rgba(31,41,55,0.14)'
                          : '6px 6px 12px rgba(163,177,198,0.55), -6px -6px 12px rgba(255,255,255,0.95)';

                    return (
                      <div
                        key={opt.id}
                        onClick={() => onUpdateAppStyle(opt.id)}
                        className={`rounded-2xl border-2 p-3 transition-all cursor-pointer flex flex-col justify-between gap-2.5 text-left relative active:scale-[0.99] ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/40 shadow-xs ring-2 ring-blue-100'
                            : 'border-gray-200 hover:border-gray-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-6 h-6 rounded-lg border border-black/10 shrink-0"
                              style={{ background: previewBg, boxShadow: previewShadow }}
                            />
                            <div>
                              <div className="font-bold text-gray-900 text-xs">{t(`appStyle.${opt.key}`)}</div>
                              <div className="text-[10px] text-gray-400 font-mono">{APP_STYLE_EN[opt.id]}</div>
                            </div>
                          </div>
                          {isSelected && (
                            <span className="text-[10px] font-bold text-blue-600 flex items-center gap-0.5">
                              <Check className="w-3 h-3" /> {t('common.current')}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-gray-500 leading-relaxed">{t(`appStyle.${opt.key}Desc`)}</div>
                      </div>
                    );
                  })}
                </div>

                {/* 色卡：改写整套风格的主色（非仅按钮） */}
                <div className="pt-3 border-t border-gray-100">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-gray-800">{t('appStyle.accent')}</label>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {APP_ACCENT_PRESETS.map((c) => {
                      const isSel = appAccent.toLowerCase() === c.toLowerCase();
                      return (
                        <button
                          key={c}
                          type="button"
                          title={c}
                          onClick={() => onUpdateAppAccent(c)}
                          className={`w-7 h-7 rounded-full transition-all cursor-pointer ${
                            isSel ? 'ring-2 ring-offset-2 ring-gray-500 scale-110' : 'hover:scale-110'
                          }`}
                          style={{ background: c, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.12)' }}
                        />
                      );
                    })}
                    {/* 自定义色卡：原生取色器（未选中的自定义色不展示色值） */}
                    <label
                      className="relative flex items-center gap-1.5 h-7 pl-1 pr-2 rounded-full border border-dashed border-gray-300 hover:border-gray-400 transition-colors cursor-pointer"
                      title="自定义颜色"
                    >
                      <span
                        className="w-5 h-5 rounded-full shrink-0"
                        style={{
                          background:
                            'conic-gradient(from 0deg, #f87171, #fbbf24, #34d399, #60a5fa, #a78bfa, #f87171)',
                          boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.12)',
                        }}
                      />
                      <span className="text-[11px] text-gray-600">{t('appStyle.custom')}</span>
                      <input
                        type="color"
                        value={appAccent}
                        onChange={(e) => onUpdateAppAccent(e.target.value)}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 栏目 ①: 卡片视觉风格 */}
          <div className="app-row border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-2xs transition-all">
            <button
              type="button"
              onClick={() => handleToggleSection('theme')}
              className="w-full px-4 py-3.5 flex items-center justify-between bg-[#fbfcfe] hover:bg-gray-50/80 transition-colors cursor-pointer text-left select-none"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Palette className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-gray-900 text-xs">{t('settings.sectionCardTheme')}</div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    {t(`cardTheme.${CARD_THEMES[selectedTheme]?.nameKey}`)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                  style={{ background: CARD_THEMES[selectedTheme]?.bgPreview }}
                />
                {expandedSection === 'theme' ? (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                )}
              </div>
            </button>

            {/* Section 1 Expanded Content */}
            {expandedSection === 'theme' && (
              <div className="p-3.5 sm:p-4 border-t border-gray-100 space-y-3 bg-white animate-in fade-in duration-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Object.values(CARD_THEMES).map((thm) => {
                    const isSelected = selectedTheme === thm.id;
                    const st = thm.styles;

                    return (
                      <div
                        key={thm.id}
                        onClick={() => {
                          setSelectedTheme(thm.id);
                          onUpdateTheme(thm.id);
                        }}
                        className={`rounded-2xl border-2 p-3 transition-all cursor-pointer flex flex-col justify-between gap-2.5 text-left relative active:scale-[0.99] ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/40 shadow-xs ring-2 ring-blue-100'
                            : 'border-gray-200 hover:border-gray-300 bg-white'
                        }`}
                      >
                        {/* Header of Option Block */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                              style={{ background: thm.bgPreview }}
                            />
                            <span className="font-bold text-gray-900 text-xs">
                              {t(`cardTheme.${thm.nameKey}`)}
                            </span>
                            <span className="text-[10px] text-gray-400">
                              {thm.nameEn}
                            </span>
                          </div>

                          <div
                            className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-blue-600 text-white'
                                : 'border border-gray-300 bg-white text-transparent'
                            }`}
                          >
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </div>
                        </div>

                        {/* Live Mini Mockup Card */}
                        <div
                          className="rounded-xl p-2.5 border transition-transform overflow-hidden select-none"
                          style={{
                            background: st.background,
                            borderColor: st.border.split(' ')[2] || '#dde3ea',
                            color: st.color,
                            fontFamily: st.fontFamily,
                            boxShadow: st.boxShadow,
                          }}
                        >
                          <div className="text-[10.5px] leading-relaxed font-medium" style={{ color: st.unitZhColor || st.unitEnColor }}>
                            {previewTweet.units[0]?.en || ''}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 栏目 ②: 母语与目标语言 */}
          <div className="app-row border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-2xs transition-all">
            <button
              type="button"
              onClick={() => handleToggleSection('language')}
              className="w-full px-4 py-3.5 flex items-center justify-between bg-[#fbfcfe] hover:bg-gray-50/80 transition-colors cursor-pointer text-left select-none"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Languages className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-gray-900 text-xs">{t('settings.sectionLanguage')}</div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    {t('settings.languageTarget')}{getLanguageName(targetLanguage)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-blue-600 font-semibold hidden sm:inline">
                  {getLanguageName(targetLanguage)}
                </span>
                {expandedSection === 'language' ? (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                )}
              </div>
            </button>

            {/* Section 2 Expanded Content */}
            {expandedSection === 'language' && (
              <div className="p-3.5 sm:p-4 border-t border-gray-100 space-y-3.5 bg-white animate-in fade-in duration-100">
                {/* Native System Language */}
                <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-gray-700">
                    <Laptop className="w-4 h-4 text-gray-500 shrink-0" />
                    <span>{t('settings.systemNative')}</span>
                    <strong className="text-gray-900">{systemLang.label}</strong>
                  </div>
                  <span className="text-[10px] text-gray-400 font-mono">
                    {systemLang.code}
                  </span>
                </div>

                {/* Target Language Grid */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-800">
                    {t('settings.chooseTarget')}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {TARGET_LANGUAGES.map((lang) => {
                      const isSelected = targetLanguage === lang.code;
                      const isSystem = systemLang.code === lang.code;

                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => {
                            setTargetLanguage(lang.code);
                            onUpdateConfig({
                              ...config,
                              targetLanguage: lang.code,
                            });
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-0.5 relative active:scale-[0.98] ${
                            isSelected
                              ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold ring-2 ring-blue-100 shadow-2xs'
                              : 'border-gray-200 hover:border-gray-300 bg-white text-gray-700'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold">{lang.name}</span>
                            {isSystem && (
                              <span className="text-[9.5px] bg-blue-100 text-blue-700 px-1.5 py-0.2 rounded font-medium">
                                {t('common.default')}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-gray-400">
                            {lang.nativeName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 栏目 ③: 翻译引擎与 API */}
          <div className="app-row border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-2xs transition-all">
            <button
              type="button"
              onClick={() => handleToggleSection('api')}
              className="w-full px-4 py-3.5 flex items-center justify-between bg-[#fbfcfe] hover:bg-gray-50/80 transition-colors cursor-pointer text-left select-none"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Key className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-gray-900 text-xs">{t('settings.sectionApi')}</div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    {engineNameMap[engine]}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-emerald-600 font-semibold hidden sm:inline">
                  {engineNameMap[engine]}
                </span>
                {expandedSection === 'api' ? (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                )}
              </div>
            </button>

            {/* Section 3 Expanded Content */}
            {expandedSection === 'api' && (
              <div className="p-3.5 sm:p-4 border-t border-gray-100 space-y-4 bg-white animate-in fade-in duration-100">
                {/* Engine Selector */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'google', name: t('settings.apiGoogle'), tag: t('settings.apiGoogleTag') },
                    { id: 'gemini', name: t('settings.apiGemini'), tag: t('settings.apiGeminiTag') },
                    { id: 'openai', name: t('settings.apiOpenai'), tag: t('settings.apiOpenaiTag') },
                    { id: 'deepl', name: t('settings.apiDeepl'), tag: t('settings.apiDeeplTag') },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setEngine(item.id as TranslationEngine)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between active:scale-[0.98] ${
                        engine === item.id
                          ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold ring-2 ring-blue-100'
                          : 'border-gray-200 hover:border-gray-300 bg-white text-gray-700'
                      }`}
                    >
                      <span className="text-xs">{item.name}</span>
                      <span
                        className={`text-[10px] mt-1 ${
                          engine === item.id ? 'text-blue-600 font-medium' : 'text-gray-400'
                        }`}
                      >
                        {item.tag}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Gemini Settings */}
                {engine === 'gemini' && (
                  <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl space-y-2">
                    <label className="block text-[11px] text-gray-600">
                      {t('settings.geminiKey')}
                    </label>
                    <input
                      type="password"
                      value={geminiKey}
                      onChange={(e) => setGeminiKey(e.target.value)}
                      placeholder="AIzaSy..."
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                {/* OpenAI Settings */}
                {engine === 'openai' && (
                  <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl space-y-2.5">
                    <div>
                      <label className="block text-[11px] text-gray-600 mb-1">{t('settings.openaiKey')}</label>
                      <input
                        type="password"
                        value={openaiKey}
                        onChange={(e) => setOpenaiKey(e.target.value)}
                        placeholder="sk-..."
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-mono focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-gray-600 mb-1">{t('settings.openaiBaseUrl')}</label>
                        <input
                          type="text"
                          value={openaiBaseUrl}
                          onChange={(e) => setOpenaiBaseUrl(e.target.value)}
                          placeholder="https://api.openai.com/v1"
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-mono focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-gray-600 mb-1">{t('settings.openaiModel')}</label>
                        <input
                          type="text"
                          value={openaiModel}
                          onChange={(e) => setOpenaiModel(e.target.value)}
                          placeholder="gpt-4o-mini"
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-mono focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* DeepL Settings */}
                {engine === 'deepl' && (
                  <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl space-y-2.5">
                    <div>
                      <label className="block text-[11px] text-gray-600 mb-1">
                        {t('settings.deeplKey')}
                      </label>
                      <input
                        type="password"
                        value={deeplKey}
                        onChange={(e) => setDeeplKey(e.target.value)}
                        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx:fx"
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-mono focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setDeeplType('free')}
                        className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                          deeplType === 'free'
                            ? 'bg-blue-50 border-blue-500 text-blue-700 font-bold'
                            : 'bg-white border-gray-200'
                        }`}
                      >
                        {t('settings.deeplFree')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeeplType('pro')}
                        className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                          deeplType === 'pro'
                            ? 'bg-blue-50 border-blue-500 text-blue-700 font-bold'
                            : 'bg-white border-gray-200'
                        }`}
                      >
                        {t('settings.deeplPro')}
                      </button>
                    </div>
                  </div>
                )}

                {/* Test Connection Button & Result */}
                <div className="pt-1 flex items-center justify-between">
                  <button
                    type="button"
                    disabled={testing}
                    onClick={handleTestEngine}
                    className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 active:scale-[0.98] text-gray-800 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {testing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    )}
                    <span>{t('settings.test')}</span>
                  </button>

                  <div className="flex items-center gap-1 text-[11px] text-gray-400">
                    <Shield className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t('settings.localSave')}</span>
                  </div>
                </div>

                {testResult && (
                  <div
                    className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                      testResult.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {testResult.ok ? (
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                    )}
                    <span className="leading-relaxed">{testResult.msg}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions (Only Cancel and Save) */}
        <div className="app-strip px-5 py-3.5 border-t border-gray-200 bg-[#fbfcfe] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="app-btn px-4 py-2 rounded-xl text-gray-600 hover:bg-gray-100 text-xs font-medium transition-colors cursor-pointer"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="app-btn-primary px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            {t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
};
