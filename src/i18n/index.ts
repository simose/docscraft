import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { detectSystemLanguage } from '../utils/languages';

import zhCN from './locales/zh-CN.json';
import en from './locales/en.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import de from './locales/de.json';

export const SUPPORTED_UI_LANGS = ['zh-CN', 'en', 'ja', 'ko', 'es', 'fr', 'de'] as const;
export type UiLang = (typeof SUPPORTED_UI_LANGS)[number];

/** 界面语言随系统母语自动切换：命中受支持语言则用，否则回退中文 */
function resolveInitialLang(): string {
  const code = detectSystemLanguage().code;
  return (SUPPORTED_UI_LANGS as readonly string[]).includes(code) ? code : 'zh-CN';
}

i18n.use(initReactI18next).init({
  resources: {
    'zh-CN': { translation: zhCN },
    en: { translation: en },
    ja: { translation: ja },
    ko: { translation: ko },
    es: { translation: es },
    fr: { translation: fr },
    de: { translation: de },
  },
  lng: resolveInitialLang(),
  fallbackLng: 'zh-CN',
  supportedLngs: [...SUPPORTED_UI_LANGS],
  interpolation: { escapeValue: false },
  returnEmptyString: false,
});

export default i18n;
