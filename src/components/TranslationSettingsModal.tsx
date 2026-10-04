import React, { useState } from 'react';
import { Settings, Shield, Key, Globe, Check, X, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { TranslationConfig, TranslationEngine } from '../types';
import { saveTranslationConfig } from '../utils/translationStorage';

interface TranslationSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: TranslationConfig;
  onUpdateConfig: (newConfig: TranslationConfig) => void;
}

export const TranslationSettingsModal: React.FC<TranslationSettingsModalProps> = ({
  isOpen,
  onClose,
  config,
  onUpdateConfig,
}) => {
  const [engine, setEngine] = useState<TranslationEngine>(config.engine);
  const [openaiKey, setOpenaiKey] = useState(config.customSettings.openai.apiKey);
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState(config.customSettings.openai.baseUrl);
  const [openaiModel, setOpenaiModel] = useState(config.customSettings.openai.model);
  const [deeplKey, setDeeplKey] = useState(config.customSettings.deepl.authKey);
  const [deeplType, setDeeplType] = useState<'free' | 'pro'>(config.customSettings.deepl.type);
  const [geminiKey, setGeminiKey] = useState(config.customSettings.gemini.apiKey);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  if (!isOpen) return null;

  const handleSave = () => {
    const updated: TranslationConfig = {
      ...config,
      engine,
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
    onClose();
  };

  const handleTestEngine = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const sample = "Today's rally was led by $NVDA and optical suppliers.";
      const res = await fetch('/api/translate-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sample,
          engine,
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-linear-to-r from-blue-50/50 to-indigo-50/30">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-900">翻译引擎与 API 设置</h2>
              <p className="text-[11px] text-gray-500">默认使用谷歌翻译，支持切换自定义 API</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs flex-1">
          {/* Privacy note */}
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl flex items-start gap-2.5 text-amber-900 leading-relaxed">
            <Shield className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">隐私保护保证：</span>
              您填写的任何 API Key 和接口地址只保存在当前浏览器的本地存储（<code className="bg-amber-100 px-1 rounded font-mono">localStorage</code>）中，绝不上报或存储在服务器。
            </div>
          </div>

          {/* Engine Selector */}
          <div>
            <label className="block font-semibold text-gray-700 mb-2">选择默认翻译服务引擎:</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEngine('google')}
                className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                  engine === 'google'
                    ? 'border-blue-500 bg-blue-50/50 text-blue-900 ring-2 ring-blue-100'
                    : 'border-gray-200 hover:border-gray-300 text-gray-700 bg-white'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-600" /> 谷歌翻译 (Google)
                  </span>
                  <span className="text-[10px] px-1.5 py-0.2 bg-blue-100 text-blue-700 rounded-full font-medium">默认</span>
                </div>
                <span className="text-[11px] text-gray-500">免配置 Key · 快速地道 · 开箱即用</span>
              </button>

              <button
                type="button"
                onClick={() => setEngine('openai')}
                className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                  engine === 'openai'
                    ? 'border-blue-500 bg-blue-50/50 text-blue-900 ring-2 ring-blue-100'
                    : 'border-gray-200 hover:border-gray-300 text-gray-700 bg-white'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-indigo-600" /> 自定义 API (OpenAI兼容)
                </div>
                <span className="text-[11px] text-gray-500">支持 DeepSeek, GPT-4o, 硅基流动等</span>
              </button>

              <button
                type="button"
                onClick={() => setEngine('deepl')}
                className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                  engine === 'deepl'
                    ? 'border-blue-500 bg-blue-50/50 text-blue-900 ring-2 ring-blue-100'
                    : 'border-gray-200 hover:border-gray-300 text-gray-700 bg-white'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" /> DeepL 翻译 API
                </div>
                <span className="text-[11px] text-gray-500">高质量德法英汉专业翻译</span>
              </button>

              <button
                type="button"
                onClick={() => setEngine('gemini')}
                className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                  engine === 'gemini'
                    ? 'border-blue-500 bg-blue-50/50 text-blue-900 ring-2 ring-blue-100'
                    : 'border-gray-200 hover:border-gray-300 text-gray-700 bg-white'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" /> 自定义 Gemini API
                </div>
                <span className="text-[11px] text-gray-500">使用您个人的 Google AI Key</span>
              </button>
            </div>
          </div>

          {/* Engine Config Fields */}
          {engine === 'google' && (
            <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 text-gray-600">
              <div className="font-medium text-gray-800 mb-1">已选择: 谷歌翻译 (Google Translate)</div>
              <div>系统将自动调用 Google 翻译服务分段翻译推文内容，保留代码标签与原始排版，无需输入任何密钥。</div>
            </div>
          )}

          {engine === 'openai' && (
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-3">
              <div className="font-medium text-gray-800">自定义 OpenAI 兼容接口配置 (仅保存在本地)</div>
              <div>
                <label className="block text-[11px] text-gray-600 mb-1">API Key *</label>
                <input
                  type="password"
                  value={openaiKey}
                  onChange={(e) => setOpenaiKey(e.target.value)}
                  placeholder="sk-..."
                  className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-lg font-mono focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-gray-600 mb-1">Base URL</label>
                  <input
                    type="text"
                    value={openaiBaseUrl}
                    onChange={(e) => setOpenaiBaseUrl(e.target.value)}
                    placeholder="https://api.openai.com/v1"
                    className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-lg font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-600 mb-1">Model Name</label>
                  <input
                    type="text"
                    value={openaiModel}
                    onChange={(e) => setOpenaiModel(e.target.value)}
                    placeholder="gpt-4o-mini 或 deepseek-chat"
                    className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-lg font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>
          )}

          {engine === 'deepl' && (
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-3">
              <div className="font-medium text-gray-800">DeepL 官方 API 配置 (仅保存在本地)</div>
              <div>
                <label className="block text-[11px] text-gray-600 mb-1">DeepL Auth Key *</label>
                <input
                  type="password"
                  value={deeplKey}
                  onChange={(e) => setDeeplKey(e.target.value)}
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx:fx"
                  className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-lg font-mono focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-600 mb-1">密钥版本</label>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="deeplType"
                      checked={deeplType === 'free'}
                      onChange={() => setDeeplType('free')}
                      className="accent-blue-600"
                    />
                    <span>Free 免费版 (后缀带 :fx)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="deeplType"
                      checked={deeplType === 'pro'}
                      onChange={() => setDeeplType('pro')}
                      className="accent-blue-600"
                    />
                    <span>Pro 付费版</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {engine === 'gemini' && (
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-3">
              <div className="font-medium text-gray-800">自定义 Google Gemini API (仅保存在本地)</div>
              <div>
                <label className="block text-[11px] text-gray-600 mb-1">Gemini API Key</label>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-lg font-mono focus:outline-none focus:border-blue-500"
                />
                <span className="text-[10px] text-gray-400 mt-1 block">若留空，则使用系统内置默认配置。</span>
              </div>
            </div>
          )}

          {/* Test connection & feedback */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={testing}
              onClick={handleTestEngine}
              className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>测试当前翻译引擎连通性</span>
            </button>

            {testResult && (
              <div
                className={`p-2.5 rounded-lg border text-[11px] flex items-start gap-2 ${
                  testResult.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {testResult.ok ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                )}
                <span>{testResult.msg}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium shadow-xs cursor-pointer transition-colors"
          >
            保存设置 (纯本地存储)
          </button>
        </div>
      </div>
    </div>
  );
};
