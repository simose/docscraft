# docscraft · 图文直出

[![React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF.svg)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38BDF8.svg)](https://tailwindcss.com/)
[![Express](https://img.shields.io/badge/Express-4-lightgrey.svg)](https://expressjs.com/)

> 推文与长文识别、智能分段翻译、双语对照排版，一键导出高清卡片图片。
>
> 面向中文用户，界面默认中文，支持 7 种语言切换。

[English](./README.en.md) · 简体中文

---

## 功能特性

- **多源内容提取**：粘贴 X/Twitter、Reddit 等图文地址自动抓取，或直接粘贴推文 HTML 源码 / Markdown 文本进行解析。
- **双语对照排版**：原文 / 译文 / 对照三种展示模式，段落级实时编辑。
- **多翻译引擎**：
  - 谷歌翻译（默认，免配置、开箱即用）
  - Gemini API、OpenAI 兼容接口（DeepSeek / GPT-4o / 硅基流动等）、DeepL API
  - 自定义 API Key **仅保存在本地浏览器**，不上报服务器；未配置或调用失败自动降级到谷歌翻译。
- **内容识别模型可选**：免 AI 直链解析（fxtwitter / vxtwitter，推荐）或 Gemini 系列模型；
- **头像与配图**：展示推文作者头像与推文内图片；图片走服务端同源代理，规避导出时的跨域问题。
- **视觉风格**：3 种应用 UI 风格（柔和拟物 / 玻璃拟态 / 便当盒）× 4 种卡片主题（经典纯白 / 深色暗夜 / 复古纸卷 / 极光微光）。
- **高清导出**：卡片导出为 PNG、复制图片到剪贴板、复制纯文本；操作栏在内容超长时自动吸底。
- **国际化**：简体中文、English、Deutsch、Français、Español、日本語、한국어。

## 技术栈

| 层次 | 技术 |
| --- | --- |
| 前端 | React 19、TypeScript、Vite 8、Tailwind CSS 4、i18next / react-i18next、lucide-react、motion、marked |
| 后端 | Express 4、tsx（TypeScript 运行时） |
| 翻译 | Google Translate、@google/genai、OpenAI 兼容 API、DeepL |
| 图片导出 | html-to-image |
| 部署 | 单端口服务：开发态挂载 Vite 中间件，生产态托管 `dist/` 静态产物 |

## 快速开始

### 前置要求

- Node.js 18+（推荐 20 或 22）与 npm

### 安装与启动

```bash
# 1. 安装依赖
npm install

# 2. 启动开发服务
npm run dev
```

浏览器打开 **http://localhost:3000** 。

> Windows 用户也可双击项目目录下的 `start-local.bat` 一键启动：脚本会优先使用 WorkBuddy 管理的 Node，并自动清理占用 3000 端口的进程。该脚本为本地辅助文件，未纳入版本库。

服务端口固定为 `3000`（见 `server.ts` 顶部 `PORT` 常量）。如需修改，请同步调整该常量。

## 环境变量

项目**无需环境变量即可使用**（默认走谷歌翻译、直链解析）。如需服务端 Gemini 默认凭证，可在根目录创建 `.env`：

```env
GEMINI_API_KEY=你的_Gemini_密钥
APP_URL=http://localhost:3000
```

格式参见 `.env.example`。用户在界面里填写的 API Key 存于浏览器 `localStorage`，与此处的服务端凭证相互独立。

## 可用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发服务（Express + Vite 中间件） |
| `npm run build` | 构建前端产物到 `dist/` |
| `npm run start` | 以 tsx 启动服务（等同 dev） |
| `npm run preview` | 预览构建产物 |
| `npm run lint` | TypeScript 类型检查（`tsc --noEmit`） |
| `npm run clean` | 清理 `dist/` 与 `server.js` |

## API 接口

| 方法与路径 | 说明 |
| --- | --- |
| `POST /api/recognize-and-translate` | 抓取图文地址 / 解析文本，智能分段并按需翻译，下发作者、头像与图片数据 |
| `POST /api/translate-text` | 单段或批量文本翻译 |
| `GET /api/image-proxy?url=<encoded>` | 图片同源代理（带 SSRF 防护：仅 http/https、校验解析 IP、限制 12MB、仅 image/*、带缓存头） |

## 项目结构

```
docscraft/
├── server.ts                  # Express 服务、全部 API、静态托管
├── src/
│   ├── App.tsx                # 主界面与状态编排
│   ├── components/
│   │   ├── TweetCard.tsx           # 推文卡片渲染
│   │   ├── UrlRecognizeModal.tsx   # 图文地址识别弹窗
│   │   ├── SystemSettingsModal.tsx # 系统设置
│   │   └── TranslationSettingsModal.tsx
│   ├── i18n/locales/          # 7 种语言文案 JSON
│   ├── types.ts               # 共享类型定义
│   └── utils/
│       ├── exporter.ts        # PNG 导出 / 复制图片
│       ├── fetchWithTimeout.ts# 10s 超时请求封装
│       ├── imageProxy.ts      # 图片代理地址生成
│       ├── parser.ts          # HTML / Markdown 解析
│       └── ...                # 语言、主题、翻译配置等
├── public/                    # 静态资源（含品牌图标）
└── .env.example               # 环境变量示例
```

## 隐私与安全

- 用户填写的 API Key、Base URL 等仅存于浏览器本地，不上传服务器。
- 图片代理对目标地址做 SSRF 防护：校验协议、DNS 解析 IP（含 ipv4 / ipv6 / 回环 / 私网 / CGNAT / 链路本地），限制响应大小与内容类型。
