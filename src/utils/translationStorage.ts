import { RecognizeModel, TranslationConfig, TranslationEngine } from '../types';
import { detectSystemLanguage } from './languages';

const STORAGE_KEY = 'tweet_card_translation_settings_v1';

export const DEFAULT_TRANSLATION_CONFIG: TranslationConfig = {
  enableTranslation: true,
  engine: 'google',
  recognizeModel: 'direct',
  targetLanguage: detectSystemLanguage().code,
  customSettings: {
    openai: {
      apiKey: '',
      baseUrl: 'https://api.openai.com/v1',
      model: 'gpt-4o-mini',
    },
    deepl: {
      authKey: '',
      type: 'free',
    },
    gemini: {
      apiKey: '',
    },
  },
};

export function loadTranslationConfig(): TranslationConfig {
  if (typeof window === 'undefined') return DEFAULT_TRANSLATION_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_TRANSLATION_CONFIG;
    const parsed = JSON.parse(raw);
    const validModels = [
      'direct',
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
      'gemini-flash-latest',
    ];

    let effectiveModel = parsed.recognizeModel;
    // Migrate deprecated models
    if (effectiveModel === 'gemini-2.5-flash' || effectiveModel === 'gemini-2.5-flash-lite') {
      effectiveModel = 'gemini-3.8-flash';
    }
    if (!validModels.includes(effectiveModel)) {
      effectiveModel = 'direct';
    }

    const sysLang = detectSystemLanguage().code;
    const effectiveTargetLang = parsed.targetLanguage || sysLang;

    return {
      enableTranslation: typeof parsed.enableTranslation === 'boolean' ? parsed.enableTranslation : true,
      engine: (['google', 'openai', 'deepl', 'gemini'].includes(parsed.engine) ? parsed.engine : 'google') as TranslationEngine,
      recognizeModel: effectiveModel as RecognizeModel,
      targetLanguage: effectiveTargetLang,
      customSettings: {
        openai: {
          apiKey: parsed.customSettings?.openai?.apiKey || '',
          baseUrl: parsed.customSettings?.openai?.baseUrl || 'https://api.openai.com/v1',
          model: parsed.customSettings?.openai?.model || 'gpt-4o-mini',
        },
        deepl: {
          authKey: parsed.customSettings?.deepl?.authKey || '',
          type: parsed.customSettings?.deepl?.type === 'pro' ? 'pro' : 'free',
        },
        gemini: {
          apiKey: parsed.customSettings?.gemini?.apiKey || '',
        },
      },
    };
  } catch (e) {
    console.warn('Failed to load translation config from localStorage:', e);
    return DEFAULT_TRANSLATION_CONFIG;
  }
}

export function saveTranslationConfig(config: TranslationConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch (e) {
    console.error('Failed to save translation config to localStorage:', e);
  }
}
