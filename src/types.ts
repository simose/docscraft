export interface TweetUnit {
  id: string;
  en: string;
  zh: string;
}

export interface TweetAuthor {
  name: string;
  handle: string;
  time: string;
  avatarLetter?: string;
  avatarColor?: string;
  avatarUrl?: string;
}

export interface TweetItem {
  id: string;
  author: TweetAuthor;
  units: TweetUnit[];
  tickers: string[];
  images?: string[];
  rawSource?: string;
}

export type RenderMode = 'both' | 'en' | 'zh';

export type CardTheme = 'classic' | 'dark' | 'paper' | 'indigo';

/** 应用级系统风格：玻璃拟态（默认）/ 柔和拟物 / 便当盒布局 */
export type AppStyle = 'glassmorphism' | 'neumorphism' | 'bento';

export type TranslationEngine = 'google' | 'openai' | 'deepl' | 'gemini';

export interface LocalApiSettings {
  openai: {
    apiKey: string;
    baseUrl: string;
    model: string;
  };
  deepl: {
    authKey: string;
    type: 'free' | 'pro';
  };
  gemini: {
    apiKey: string;
  };
}

export type RecognizeModel =
  | 'direct'
  | 'gemini-3.8-flash'
  | 'gemini-3.5-flash-lite'
  | 'gemini-flash-latest'
  | 'gemini-2.5-flash'
  | 'gemini-2.5-flash-lite';

export interface TranslationConfig {
  enableTranslation: boolean;
  engine: TranslationEngine;
  recognizeModel: RecognizeModel;
  targetLanguage: string;
  customSettings: LocalApiSettings;
}

export interface RecognizeResult {
  author?: {
    name?: string;
    handle?: string;
    time?: string;
    avatarUrl?: string;
  };
  units: { en: string; zh: string }[];
  tickers?: string[];
  images?: string[];
  summary?: string;
  sourceUrl?: string;
  extractedWith?: string;
  translatedWith?: string;
}
