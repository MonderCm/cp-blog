<div align="center">

# ⚔️ cp-blog

**竞赛刷题主页 · Competitive Programming Dashboard**

聚合 **Codeforces / AtCoder / 牛客** 三平台的 rating、做题记录与比赛日历,
自带 Live2D 看板娘和多用户访客空间。

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev)
[![Tailwind](https://img.shields.io/badge/Tailwind-v4-38bdf8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Prisma](https://img.shields.io/badge/Prisma-5-2d3748?logo=prisma)](https://prisma.io)
[![Deploy](https://img.shields.io/badge/Deploy-Vercel-black?logo=vercel)](https://vercel.com)

[功能](#-功能) · [快速开始](#-快速开始) · [架构](#-架构)

</div>

---

## ✨ 功能

### 📊 数据面板

| | |
|---|---|
| **三平台 Rating 卡片** | 当前分 / 最高分 / 段位配色,悬浮查看每场比赛涨跌 |
| **Rating 曲线** | 三平台叠加,CF 段位色带背景,自管理悬浮交互 |
| **刷题热力图** | GitHub 风格,按天聚合三平台提交 |
| **洞察卡片** | 难度分布 / Top Tags / 连续打卡等衍生指标 |
| **做题日志** | 按天分组、同题去重(AC 优先)、verdict 配色、无限滚动 |
| **比赛日历** | 抓取三平台未来比赛,一键跳转 |

### 👀 视奸模式

在做题日志页添加任意 **CF / AtCoder handle** 作为关注对象,一键切换查看别人家的做题记录——卷王在卷什么,一目了然。

### 🎀 Live2D 看板娘

- 桌宠悬浮:拖拽移动、滚轮缩放、右键锁定(位置 + 大小)
- 台词系统:点击互动 / 表情台词 / 根据今日 AC 数说话,全部 JSON 配置
- 角色管理:内置角色 + 运行时导入模型 zip(Cubism 2 / 4 双支持)

### 🏠 访客隔离

无需注册登录——**每个访客打开即得一个独立空间**(cookie 识别),
资料、handle、视奸名单互不可见可改;写接口全部做所有权校验。

### 🎨 其他

- 动态壁纸背景、明暗主题、玻璃拟态 UI
- 数据 DB 缓存优先,过期后台回源;外部 cron 定时刷新(`/api/cron/refresh`)

---

## 🚀 快速开始

```bash
# 1. 安装依赖(postinstall 自动 prisma generate)
npm install

# 2. 配置数据库(PostgreSQL,本地或 Neon 等云服务均可)
echo 'DATABASE_URL="postgresql://user:pass@localhost:5432/cpblog"' > .env

# 3. 同步表结构
npx prisma db push

# 4. 启动
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000),首次访问自动创建你的空间,
在 ⚙ 设置里填自己的三平台 handle 即可。

### 部署

推到 GitHub 后接 Vercel 一键部署,环境变量只需 `DATABASE_URL`
(推荐 [Neon](https://neon.tech) 免费档)。可选 `CRON_SECRET` 用于定时刷新接口鉴权。

---

## 🧱 架构

```
src/
├── app/
│   ├── route.ts                  # / → 访客识别,分配独立空间
│   ├── u/[slug]/                 # 用户主页
│   └── api/
│       ├── user/                 # rating 数据(DB 缓存优先)
│       ├── submissions/          # 做题记录
│       ├── contests/             # 比赛日历
│       ├── watch-targets/        # 视奸对象增删查 + 实时拉取
│       ├── live2d/               # 角色扫描 / 模型导入
│       ├── profile/              # 资料读写(所有权校验)
│       └── cron/refresh/         # 定时刷新(Bearer CRON_SECRET)
├── components/                   # RatingCard / Heatmap / SubmissionLog ...
├── live2d/                       # 桌宠:渲染层 / 角色管理 / 台词系统
└── lib/
    ├── cf-api.ts | atc-api.ts | nc-api.ts   # 三平台数据源
    ├── refresh-user.ts           # 统一刷新逻辑(fail-safe)
    └── visitor.ts | profile.ts   # 访客身份 / 用户资料
prisma/schema.prisma              # User / RatingPoint / Submission / Contest / WatchTarget
```

**技术栈**:Next.js 16(App Router)· React 19 · Tailwind v4 · framer-motion · recharts 3 · pixi.js + pixi-live2d-display · Prisma 5 + PostgreSQL

---

## ⚠️ 开发提示

本项目使用 **Next 16**,`cookies()` / `headers()` / 动态路由参数等 API 均为异步,与 14/15 写法不同;改代码前请阅读 `node_modules/next/dist/docs/` 对应章节(`AGENTS.md` 对 AI 编码助手有同样提醒)。
