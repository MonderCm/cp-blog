<div align="center">

# ⚔️ cp-blog

**竞赛刷题主页 · Competitive Programming Dashboard**

聚合 **Codeforces / AtCoder / 牛客** 三平台的 rating、做题记录与比赛日历,
支持相互隔离的多用户访客空间。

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

### 🏠 访客隔离

无需注册登录——**每个访客确认创建后获得一个独立空间**(cookie 识别),
资料、handle、视奸名单互不可见可改;写接口全部做所有权校验。

### 🎨 工作台 UI

- 首屏为紧凑训练工作台,统一使用中性半透明表面,不依赖背景模糊
- 平台资料、人员切换、平台筛选和报名状态统一为胶囊控件
- 胶囊在窄屏横向滚动,长 handle 自动截断,不会挤压主内容
- 资料按访客空间持久化,handle 变更会清理旧 Rating 与提交缓存
- Rating、提交和比赛页按需加载,单个数据源故障不会阻塞工作台首屏
- 数据总览渐进加载:Rating、比赛曲线、热力图独立返回,慢提交源不会卡住评分卡
- 动态壁纸背景、明暗主题与响应式桌面/移动布局
- 数据 DB 缓存优先,强制刷新也先响应缓存再后台增量回源;外部 cron 定时全量刷新(`/api/cron/refresh`)

---

## 🚀 快速开始

```bash
# 1. 安装依赖(postinstall 自动 prisma generate)
npm install

# 2. 配置数据库(PostgreSQL,本地或 Neon 等云服务均可)
# Neon 建议使用池化地址，并限制单进程连接数
# DATABASE_URL="postgresql://user:pass@host/db?sslmode=require&connect_timeout=5&pool_timeout=5&connection_limit=5"
# SESSION_SECRET 使用密码学安全随机值，且不可提交到 Git

# 3. 首次开发可同步表结构
npx prisma db push

# 已有数据库使用迁移,避免覆盖现有数据
npx prisma migrate deploy

# 4. 启动
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)，点击“创建我的空间”后才会创建匿名空间，
在个人设置里填自己的三平台 handle 即可。

### 部署

推到 GitHub 后接 Vercel 一键部署,必须配置 `DATABASE_URL` 和独立随机 `SESSION_SECRET`
(推荐 [Neon](https://neon.tech) 免费档)。Neon 连接串建议保留池化主机，并配置 `connect_timeout=5&pool_timeout=5&connection_limit=5`；Prisma 5 不支持 Neon 新连接串中的 `channel_binding` 参数，应将其移除。可选 `CRON_SECRET` 用于定时刷新接口鉴权。
每次发布 Prisma 模型变更前执行 `npx prisma migrate deploy`。
生产环境启用头像上传时，还必须配置绝对路径 `UPLOAD_ROOT` 与对应公开地址 `UPLOAD_PUBLIC_BASE_URL`，并确保目录由持久卷或对象存储网关提供；否则上传接口会主动拒绝，避免部署重启后文件丢失。

### 离线 UI 开发

数据库暂时不可用时,可以显式启用离线开发模式：

```powershell
$env:CP_BLOG_OFFLINE="1"
npm run dev
```

该模式下资料和平台账号会按空间写入本地 `profile-runtime.json`,并同步保存在浏览器缓存；Rating、提交、关注列表和比赛写库会快速回退,
仅用于本地 UI 调试；生产环境始终使用数据库持久化。

---

## 🧱 架构

```
src/
├── app/
│   ├── page.tsx                   # / → 落地页,显式创建独立空间
│   ├── u/[slug]/                 # 训练工作台与数据页
│   └── api/
│       ├── user/                 # rating 数据(DB 缓存优先)
│       │   └── contest-history/  # 比赛级 Rating 曲线(独立延迟加载)
│       ├── submissions/          # 做题记录
│       ├── contests/             # 比赛日历
│       ├── watch-targets/        # 视奸对象增删查 + 实时拉取
│       ├── profile/              # 资料读写(所有权校验)
│       └── cron/refresh/         # 定时刷新(Bearer CRON_SECRET)
├── components/                   # 工作台、胶囊筛选、Rating、热力图、提交和赛程
└── lib/
    ├── cf-api.ts | atc-api.ts | nc-api.ts   # 三平台数据源
    ├── refresh-user.ts           # 统一刷新逻辑(fail-safe)
    └── visitor.ts | profile.ts   # 访客身份 / 用户资料
prisma/schema.prisma              # User / RatingPoint / Submission / Contest / WatchTarget
```

**技术栈**:Next.js 16(App Router)· React 19 · Tailwind v4 · framer-motion · recharts 3 · Prisma 5 + PostgreSQL

### 数据刷新策略

- Rating 与提交分别使用 `ratingRefreshedAt`、`submissionsRefreshedAt` 判断 4 小时 DB 缓存,修改个人资料不会误刷新数据时效。
- 页面先读取 DB/浏览器缓存并立即渲染,通过 Next.js `after()` 在响应后继续刷新;客户端短轮询只替换完成的数据。
- 日常提交刷新采用增量窗口:CF 拉最近 1000 条,AtCoder 从最近一条记录前一天继续拉取,保留更早历史。
- cron 仍使用全量模式,用于周期性校准长期历史和修复第三方数据源的回补记录。

---

## ⚠️ 开发提示

本项目使用 **Next 16**,`cookies()` / `headers()` / 动态路由参数等 API 均为异步,与 14/15 写法不同;改代码前请阅读 `node_modules/next/dist/docs/` 对应章节(`AGENTS.md` 对 AI 编码助手有同样提醒)。
