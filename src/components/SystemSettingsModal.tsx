import React, { useState, useEffect } from 'react';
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
import { TranslationConfig, TranslationEngine, CardTheme } from '../types';
import { CARD_THEMES } from '../utils/themePresets';
import { TARGET_LANGUAGES, detectSystemLanguage, getLanguageName, getPreviewCopy } from '../utils/languages';
import { saveTranslationConfig } from '../utils/translationStorage';

interface SystemSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: TranslationConfig;
  onUpdateConfig: (newConfig: TranslationConfig) => void;
  currentTheme: CardTheme;
  onUpdateTheme: (newTheme: CardTheme) => void;
}

export const SystemSettingsModal: React.FC<SystemSettingsModalProps> = ({
  isOpen,
  onClose,
  config,
  onUpdateConfig,
  currentTheme,
  onUpdateTheme,
}) => {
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
  const [expandedSection, setExpandedSection] = useState<'theme' | 'language' | 'api' | null>(null);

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

  const handleToggleSection = (sec: 'theme' | 'language' | 'api') => {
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
      const sample = "Today's computing demand for $NVDA is accelerating.";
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
        throw new Error(data.error || '测试失败');
      }
      setTestResult({
        ok: true,
        msg: `测试成功 (${data.engine}): "${data.text}"`,
      });
    } catch (e: any) {
      setTestResult({
        ok: false,
        msg: `测试失败: ${e.message}`,
      });
    } finally {
      setTesting(false);
    }
  };

  const engineNameMap: Record<TranslationEngine, string> = {
    google: '谷歌翻译',
    gemini: 'Gemini API',
    openai: 'OpenAI 兼容',
    deepl: 'DeepL API',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header (No verbose description) */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-[#fbfcfe]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <Settings className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-gray-900 leading-tight">系统设置</h3>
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
          {/* 栏目 ①: 卡片视觉风格 */}
          <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-2xs transition-all">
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
                  <div className="font-bold text-gray-900 text-xs">卡片视觉风格</div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    {CARD_THEMES[selectedTheme]?.name}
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
                              {thm.name}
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
                          <div className="flex items-center gap-2 mb-1.5">
                            <div
                              className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                              style={{
                                background: st.avatarBg || 'linear-gradient(135deg, #ff8a4c, #e14b5a)',
                              }}
                            >
                              X
                            </div>
                            <div className="min-w-0 flex-1 leading-tight">
                              <div
                                className="text-[10.5px] font-bold truncate"
                                style={{ color: st.authorNameColor }}
                              >
                                Laser Market Desk
                              </div>
                            </div>
                          </div>

                          <div className="text-[10.5px] leading-relaxed font-medium" style={{ color: st.unitZhColor || st.unitEnColor }}>
                            {getPreviewCopy(targetLanguage)}
                          </div>

                          <div
                            className="h-[1px] my-1.5"
                            style={{ background: st.dividerColor }}
                          />
                          <div>
                            <span
                              className="text-[9px] font-bold px-1.5 py-0.2 rounded-full inline-block"
                              style={{
                                background: st.chipBg,
                                color: st.chipColor,
                                border: `1px solid ${st.chipBorder}`,
                              }}
                            >
                              $NVDA
                            </span>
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
          <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-2xs transition-all">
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
                  <div className="font-bold text-gray-900 text-xs">母语与目标语言</div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    目标: {getLanguageName(targetLanguage)}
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
                    <span>系统母语环境:</span>
                    <strong className="text-gray-900">{systemLang.label}</strong>
                  </div>
                  <span className="text-[10px] text-gray-400 font-mono">
                    {systemLang.code}
                  </span>
                </div>

                {/* Target Language Grid */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-800">
                    选择翻译目标语言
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
                                默认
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
          <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-2xs transition-all">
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
                  <div className="font-bold text-gray-900 text-xs">翻译引擎与 API</div>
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
                    { id: 'google', name: '谷歌翻译', tag: '免费免配置' },
                    { id: 'gemini', name: 'Gemini API', tag: '高精智能' },
                    { id: 'openai', name: 'OpenAI 兼容', tag: '自定义模型' },
                    { id: 'deepl', name: 'DeepL API', tag: '专业翻译' },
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
                      Gemini API Key (优先使用本地配置，留空则使用服务端默认凭证):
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
                      <label className="block text-[11px] text-gray-600 mb-1">API Key:</label>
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
                        <label className="block text-[11px] text-gray-600 mb-1">Base URL:</label>
                        <input
                          type="text"
                          value={openaiBaseUrl}
                          onChange={(e) => setOpenaiBaseUrl(e.target.value)}
                          placeholder="https://api.openai.com/v1"
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-mono focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-gray-600 mb-1">模型名称:</label>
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
                        DeepL Auth Key:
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
                        DeepL Free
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
                        DeepL Pro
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
                    <span>测试翻译</span>
                  </button>

                  <div className="flex items-center gap-1 text-[11px] text-gray-400">
                    <Shield className="w-3.5 h-3.5 text-emerald-600" />
                    <span>本地保存</span>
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
        <div className="px-5 py-3.5 border-t border-gray-200 bg-[#fbfcfe] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-gray-600 hover:bg-gray-100 text-xs font-medium transition-colors cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
};
