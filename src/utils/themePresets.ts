import { CardTheme } from '../types';

export interface CardThemeDefinition {
  id: CardTheme;
  name: string;
  nameEn: string;
  desc: string;
  badgeBg: string;
  badgeColor: string;
  bgPreview: string;
  borderPreview: string;
  textColorPreview: string;
  styles: {
    background: string;
    border: string;
    color: string;
    boxShadow: string;
    fontFamily: string;
    authorNameColor: string;
    authorHandleColor: string;
    timeColor: string;
    unitEnColor: string;
    unitZhColor: string;
    dividerColor: string;
    chipBg: string;
    chipColor: string;
    chipBorder: string;
    avatarBg?: string;
  };
}

export const CARD_THEMES: Record<CardTheme, CardThemeDefinition> = {
  classic: {
    id: 'classic',
    name: '经典纯白',
    nameEn: 'Classic White',
    desc: 'Twitter 极简原生质感',
    badgeBg: '#f1f5f9',
    badgeColor: '#0f172a',
    bgPreview: '#ffffff',
    borderPreview: '#dde3ea',
    textColorPreview: '#0f1419',
    styles: {
      background: '#ffffff',
      border: '1px solid #dde3ea',
      color: '#0f1419',
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
      authorNameColor: '#0f1419',
      authorHandleColor: '#5b6770',
      timeColor: '#88929e',
      unitEnColor: '#0f1419',
      unitZhColor: '#4b5563',
      dividerColor: '#eff2f6',
      chipBg: '#eaf6ff',
      chipColor: '#1d9bf0',
      chipBorder: '#d5edff',
      avatarBg: 'linear-gradient(135deg, #ff8a4c, #e14b5a)',
    },
  },
  dark: {
    id: 'dark',
    name: '深色暗夜',
    nameEn: 'Night Dark',
    desc: '高对比度极客夜间风',
    badgeBg: '#1e293b',
    badgeColor: '#38bdf8',
    bgPreview: '#0f1419',
    borderPreview: '#2f3336',
    textColorPreview: '#f7f9f9',
    styles: {
      background: '#0f1419',
      border: '1px solid #2f3336',
      color: '#f7f9f9',
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
      authorNameColor: '#ffffff',
      authorHandleColor: '#8899a6',
      timeColor: '#6e767d',
      unitEnColor: '#f7f9f9',
      unitZhColor: '#9ca3af',
      dividerColor: '#272c30',
      chipBg: '#162d3d',
      chipColor: '#1d9bf0',
      chipBorder: '#1e3e54',
      avatarBg: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
    },
  },
  paper: {
    id: 'paper',
    name: '复古纸卷',
    nameEn: 'Editorial Paper',
    desc: '报刊杂志人文衬线风',
    badgeBg: '#fef3c7',
    badgeColor: '#92400e',
    bgPreview: '#fcfbf7',
    borderPreview: '#e7e2d6',
    textColorPreview: '#2c2825',
    styles: {
      background: '#fcfbf7',
      border: '1px solid #e7e2d6',
      color: '#2c2825',
      boxShadow: '0 3px 12px rgba(92, 70, 44, 0.06)',
      fontFamily: 'Georgia, Cambria, "Noto Serif SC", "Songti SC", serif',
      authorNameColor: '#221e1b',
      authorHandleColor: '#78716c',
      timeColor: '#a8a29e',
      unitEnColor: '#221e1b',
      unitZhColor: '#57534e',
      dividerColor: '#e7e2d6',
      chipBg: '#f4ede0',
      chipColor: '#9a3412',
      chipBorder: '#e6dac5',
      avatarBg: 'linear-gradient(135deg, #b45309, #78350f)',
    },
  },
  terminal: {
    id: 'terminal',
    name: '金融终端',
    nameEn: 'Terminal Pro',
    desc: '投资数据终端等宽风',
    badgeBg: '#064e3b',
    badgeColor: '#34d399',
    bgPreview: '#10141a',
    borderPreview: '#202b38',
    textColorPreview: '#e2e8f0',
    styles: {
      background: '#10141a',
      border: '1px solid #202b38',
      color: '#e2e8f0',
      boxShadow: '0 4px 18px rgba(0, 0, 0, 0.4)',
      fontFamily: 'ui-monospace, "SF Mono", Menlo, Consolas, "PingFang SC", monospace',
      authorNameColor: '#38bdf8',
      authorHandleColor: '#94a3b8',
      timeColor: '#64748b',
      unitEnColor: '#f8fafc',
      unitZhColor: '#94a3b8',
      dividerColor: '#1e293b',
      chipBg: '#064e3b',
      chipColor: '#34d399',
      chipBorder: '#059669',
      avatarBg: 'linear-gradient(135deg, #0284c7, #0d9488)',
    },
  },
  indigo: {
    id: 'indigo',
    name: '极光微光',
    nameEn: 'Aurora Glow',
    desc: '现代科技冰蓝微光质感',
    badgeBg: '#dbeafe',
    badgeColor: '#1d4ed8',
    bgPreview: '#f8faff',
    borderPreview: '#dbeafe',
    textColorPreview: '#0f172a',
    styles: {
      background: 'linear-gradient(155deg, #f5f8ff 0%, #ffffff 50%, #f0f7ff 100%)',
      border: '1px solid #dbeafe',
      color: '#0f172a',
      boxShadow: '0 4px 14px rgba(37, 99, 235, 0.07)',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
      authorNameColor: '#1e3a8a',
      authorHandleColor: '#64748b',
      timeColor: '#94a3b8',
      unitEnColor: '#0f172a',
      unitZhColor: '#475569',
      dividerColor: '#e2e8f0',
      chipBg: '#eff6ff',
      chipColor: '#2563eb',
      chipBorder: '#bfdbfe',
      avatarBg: 'linear-gradient(135deg, #2563eb, #7c3aed)',
    },
  },
};
