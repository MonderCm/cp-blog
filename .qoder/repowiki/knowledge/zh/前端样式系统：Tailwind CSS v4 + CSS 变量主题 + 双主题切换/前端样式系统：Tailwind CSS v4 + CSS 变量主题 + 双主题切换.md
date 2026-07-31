---
kind: frontend_style
name: 前端样式系统：Tailwind CSS v4 + CSS 变量主题 + 双主题切换
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - src/styles/index.css
    - src/app/theme.ts
    - src/app/useTheme.ts
    - src/components/ui/ThemeToggle.tsx
    - src/components/ThemeToggle.tsx
    - postcss.config.mjs
    - package.json
---

## 1. 使用的系统与工具
- **CSS 框架**：Tailwind CSS v4（通过 `@tailwindcss/postcss` 和 `@tailwindcss/vite` 集成），采用新的 `@import "tailwindcss"` 语法。
- **样式组织**：全局样式集中在 `src/app/globals.css`，Vite 入口样式在 `src/styles/index.css`。
- **主题机制**：基于 CSS 自定义属性（CSS Variables）实现 light/dark 双主题，通过 `html[data-theme="dark"]` 或 `html.dark` 类名切换。
- **动画与交互**：使用 Framer Motion 提供组件级动画，CSS transitions 处理主题切换过渡。
- **构建管线**：Vite 作为开发/构建工具，PostCSS 通过 Tailwind 插件处理样式。

## 2. 核心文件与包
- **主题定义**：`src/app/theme.ts`（主题类型、存储键、应用逻辑）、`src/app/useTheme.ts`（React Hook）
- **全局样式**：`src/app/globals.css`（主样式文件，包含所有设计令牌和组件样式）
- **Vite 样式入口**：`src/styles/index.css`（基础主题变量）
- **主题切换组件**：`src/components/ui/ThemeToggle.tsx`（UI 库版本）、`src/components/ThemeToggle.tsx`（独立版本）
- **构建配置**：`postcss.config.mjs`、`vite.config.ts`、`package.json`（依赖声明）

## 3. 架构与设计决策
- **设计令牌集中化**：所有颜色、间距、圆角等设计令牌通过 CSS 变量定义在 `:root` 和 `html.dark` 中，形成单一事实来源。
- **Tailwind v4 新特性**：使用 `@theme` 块将 CSS 变量映射到 Tailwind 语义化颜色（如 `--color-primary: var(--text-primary)`），实现设计令牌与原子类的桥接。
- **双主题策略**：支持 light/dark 两种主题模式，通过 `data-theme` 属性和 `.dark` 类名双重控制，兼容不同组件的切换方式。
- **响应式设计**：使用 CSS Grid 和 Flexbox 构建响应式布局，配合 `clamp()` 函数实现流体排版。
- **玻璃拟态风格**：大量使用 `backdrop-filter: blur()` 和半透明背景创建现代 UI 效果。

## 4. 约定与约束
- **样式命名约定**：BEM 风格的类名（如 `.workspace-bar`、`.profile-panel-top`），语义化命名反映组件结构。
- **主题变量规范**：所有颜色变量遵循 `--color-*` 前缀，状态色使用 `--accent`、`--success`、`--warning`、`--destructive` 等语义化名称。
- **响应式断点**：统一使用 1080px、900px、760px、460px 四个断点，遵循移动优先策略。
- **可访问性要求**：所有交互元素必须包含 `aria-label`，焦点状态使用 `:focus-visible` 提供清晰视觉反馈。
- **性能优化**：使用 `prefers-reduced-motion` 媒体查询尊重用户动画偏好，减少不必要的重绘。
- **代码格式化**：通过 Prettier 统一代码风格，ESLint 确保代码质量。
- **组件样式隔离**：每个组件保持独立的样式职责，避免全局样式污染。