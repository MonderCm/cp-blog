# React 组件体系

<cite>
**本文引用的文件**   
- [src/app/App.tsx](file://src/app/App.tsx)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/page.tsx](file://src/app/page.tsx)
- [src/app/providers.tsx](file://src/app/providers.tsx)
- [src/app/ErrorBoundary.tsx](file://src/app/ErrorBoundary.tsx)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/app/queryClient.ts](file://src/app/queryClient.ts)
- [src/app/navigation.ts](file://src/app/navigation.ts)
- [src/app/useHashNavigation.ts](file://src/app/useHashNavigation.ts)
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [src/components/ui/ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [src/components/layout/AppShell.tsx](file://src/components/layout/AppShell.tsx)
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)
- [src/components/HomePageClient.tsx](file://src/components/HomePageClient.tsx)
- [src/components/HomeHero.tsx](file://src/components/HomeHero.tsx)
- [src/components/ContestCalendar.tsx](file://src/components/ContestCalendar.tsx)
- [src/components/RatingCard.tsx](file://src/components/RatingCard.tsx)
- [src/components/SubmissionLog.tsx](file://src/components/SubmissionLog.tsx)
- [src/components/InsightCards.tsx](file://src/components/InsightCards.tsx)
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)
- [src/components/stats/PracticeStats.tsx](file://src/components/stats/PracticeStats.tsx)
- [src/components/stats/RecentSubmissions.tsx](file://src/components/stats/RecentSubmissions.tsx)
- [src/pages/DashboardPage.tsx](file://src/pages/DashboardPage.tsx)
- [src/pages/ContestsPage.tsx](file://src/pages/ContestsPage.tsx)
- [src/pages/FavoritesPage.tsx](file://src/pages/FavoritesPage.tsx)
- [src/pages/SettingsPage.tsx](file://src/pages/SettingsPage.tsx)
- [src/pages/PlaceholderPage.tsx](file://src/pages/PlaceholderPage.tsx)
- [src/features/settings/useSettings.ts](file://src/features/settings/useSettings.ts)
- [src/features/ratings/useRatings.ts](file://src/features/ratings/useRatings.ts)
- [src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)
- [src/features/contests/useContests.ts](file://src/features/contests/useContests.ts)
- [src/features/favorites/useFavorites.ts](file://src/features/favorites/useFavorites.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件面向 React 组件体系的系统化文档，围绕 UI 基础组件、业务组件与页面组件的分层设计原则展开，涵盖组件复用策略、Props 接口设计、事件处理模式、状态管理、生命周期管理与错误边界。同时提供组件测试策略与性能优化建议，并总结开发规范与最佳实践，帮助团队在复杂业务场景下保持代码一致性与可维护性。

## 项目结构
本项目采用“应用壳 + 功能域 + 页面”的分层组织方式：
- 应用壳与提供者：位于 src/app，负责全局主题、查询客户端、路由与错误边界等横切关注点。
- UI 基础组件：位于 src/components/ui，提供无业务语义的原子化控件（按钮、面板、主题切换等）。
- 布局组件：位于 src/components/layout，封装应用外壳、导航图标等布局能力。
- 图表与统计：位于 src/components/charts 与 src/components/stats，聚焦数据可视化与指标展示。
- 业务组件：散落于 src/components，承载具体领域逻辑（如竞赛日历、评分卡片、提交日志等）。
- 页面组件：位于 src/pages，组合业务组件与特性 Hook，渲染完整页面视图。
- 特性层：位于 src/features，按领域划分的数据获取与缓存逻辑，通过自定义 Hook 暴露给页面与组件使用。

```mermaid
graph TB
subgraph "应用壳"
A["App.tsx"]
L["layout.tsx"]
P["providers.tsx"]
E["ErrorBoundary.tsx"]
T["useTheme.ts / theme.ts"]
Q["queryClient.ts"]
N["navigation.ts / useHashNavigation.ts"]
end
subgraph "UI 基础组件"
U1["ui/Button.tsx"]
U2["ui/StatePanel.tsx"]
U3["ui/ThemeToggle.tsx"]
end
subgraph "布局组件"
B1["layout/AppShell.tsx"]
B2["layout/NavigationIcon.tsx"]
end
subgraph "业务组件"
C1["HomePageClient.tsx"]
C2["HomeHero.tsx"]
C3["ContestCalendar.tsx"]
C4["RatingCard.tsx"]
C5["SubmissionLog.tsx"]
C6["InsightCards.tsx"]
end
subgraph "图表与统计"
CH1["charts/RatingHistoryChart.tsx"]
S1["stats/PracticeStats.tsx"]
S2["stats/RecentSubmissions.tsx"]
end
subgraph "页面组件"
PG1["pages/DashboardPage.tsx"]
PG2["pages/ContestsPage.tsx"]
PG3["pages/FavoritesPage.tsx"]
PG4["pages/SettingsPage.tsx"]
PG5["pages/PlaceholderPage.tsx"]
end
subgraph "特性层"
F1["features/settings/useSettings.ts"]
F2["features/ratings/useRatings.ts"]
F3["features/submissions/useSubmissions.ts"]
F4["features/contests/useContests.ts"]
F5["features/favorites/useFavorites.ts"]
end
A --> L --> P
P --> E
P --> T
P --> Q
P --> N
PG1 --> C1
PG2 --> C3
PG3 --> C4
PG4 --> F1
PG5 --> C6
C1 --> U1
C1 --> U2
C1 --> U3
C1 --> B1
C1 --> B2
C2 --> CH1
C4 --> CH1
C5 --> S1
C5 --> S2
C1 --> F2
C3 --> F4
C4 --> F2
C5 --> F3
PG4 --> F1
PG3 --> F5
```

**图示来源** 
- [src/app/App.tsx](file://src/app/App.tsx)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/providers.tsx](file://src/app/providers.tsx)
- [src/app/ErrorBoundary.tsx](file://src/app/ErrorBoundary.tsx)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/app/queryClient.ts](file://src/app/queryClient.ts)
- [src/app/navigation.ts](file://src/app/navigation.ts)
- [src/app/useHashNavigation.ts](file://src/app/useHashNavigation.ts)
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [src/components/ui/ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [src/components/layout/AppShell.tsx](file://src/components/layout/AppShell.tsx)
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)
- [src/components/HomePageClient.tsx](file://src/components/HomePageClient.tsx)
- [src/components/HomeHero.tsx](file://src/components/HomeHero.tsx)
- [src/components/ContestCalendar.tsx](file://src/components/ContestCalendar.tsx)
- [src/components/RatingCard.tsx](file://src/components/RatingCard.tsx)
- [src/components/SubmissionLog.tsx](file://src/components/SubmissionLog.tsx)
- [src/components/InsightCards.tsx](file://src/components/InsightCards.tsx)
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)
- [src/components/stats/PracticeStats.tsx](file://src/components/stats/PracticeStats.tsx)
- [src/components/stats/RecentSubmissions.tsx](file://src/components/stats/RecentSubmissions.tsx)
- [src/pages/DashboardPage.tsx](file://src/pages/DashboardPage.tsx)
- [src/pages/ContestsPage.tsx](file://src/pages/ContestsPage.tsx)
- [src/pages/FavoritesPage.tsx](file://src/pages/FavoritesPage.tsx)
- [src/pages/SettingsPage.tsx](file://src/pages/SettingsPage.tsx)
- [src/pages/PlaceholderPage.tsx](file://src/pages/PlaceholderPage.tsx)
- [src/features/settings/useSettings.ts](file://src/features/settings/useSettings.ts)
- [src/features/ratings/useRatings.ts](file://src/features/ratings/useRatings.ts)
- [src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)
- [src/features/contests/useContests.ts](file://src/features/contests/useContests.ts)
- [src/features/favorites/useFavorites.ts](file://src/features/favorites/useFavorites.ts)

**章节来源**
- [src/app/App.tsx](file://src/app/App.tsx)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/providers.tsx](file://src/app/providers.tsx)
- [src/app/page.tsx](file://src/app/page.tsx)

## 核心组件
- UI 基础组件（Button、StatePanel、ThemeToggle）
  - 职责：纯展示与交互的最小单元，不感知业务上下文；通过 Props 暴露配置项，通过回调事件向上通知。
  - 设计要点：类型安全（TypeScript）、默认值与可选参数、受控与非受控两种形态、无障碍属性（aria-*）、样式隔离。
- 布局组件（AppShell、NavigationIcon）
  - 职责：提供页面骨架、侧边栏/顶部栏占位、导航图标统一样式与行为。
  - 设计要点：插槽式子节点注入、响应式布局、主题适配。
- 业务组件（HomePageClient、HomeHero、ContestCalendar、RatingCard、SubmissionLog、InsightCards）
  - 职责：聚合多个 UI 组件与特性 Hook，完成特定业务视图的渲染与交互。
  - 设计要点：数据与视图解耦、错误态与加载态呈现、可组合性。
- 图表与统计（RatingHistoryChart、PracticeStats、RecentSubmissions）
  - 职责：将原始数据转换为可视化图表或统计卡片。
  - 设计要点：数据归一化、空数据与异常数据处理、性能优化（按需渲染、防抖/节流）。

**章节来源**
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [src/components/ui/ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [src/components/layout/AppShell.tsx](file://src/components/layout/AppShell.tsx)
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)
- [src/components/HomePageClient.tsx](file://src/components/HomePageClient.tsx)
- [src/components/HomeHero.tsx](file://src/components/HomeHero.tsx)
- [src/components/ContestCalendar.tsx](file://src/components/ContestCalendar.tsx)
- [src/components/RatingCard.tsx](file://src/components/RatingCard.tsx)
- [src/components/SubmissionLog.tsx](file://src/components/SubmissionLog.tsx)
- [src/components/InsightCards.tsx](file://src/components/InsightCards.tsx)
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)
- [src/components/stats/PracticeStats.tsx](file://src/components/stats/PracticeStats.tsx)
- [src/components/stats/RecentSubmissions.tsx](file://src/components/stats/RecentSubmissions.tsx)

## 架构总览
整体架构遵循“应用壳 → 页面 → 业务组件 → UI 基础组件”的分层，并通过特性层 Hook 提供数据与状态能力。错误边界包裹应用树，主题与查询客户端由 Provider 注入。

```mermaid
sequenceDiagram
participant Router as "路由/入口"
participant App as "App.tsx"
participant Layout as "layout.tsx"
participant Providers as "providers.tsx"
participant Page as "页面组件"
participant Feature as "特性 Hook"
participant UI as "UI 基础组件"
Router->>App : 挂载根组件
App->>Layout : 渲染布局壳
Layout->>Providers : 注入主题/查询客户端/错误边界
Providers-->>Page : 提供上下文与能力
Page->>Feature : 调用 useXxx() 获取数据/状态
Feature-->>Page : 返回数据与操作函数
Page->>UI : 渲染 UI 组件
UI-->>Page : 触发回调事件
Page->>Feature : 调用更新/副作用方法
Feature-->>Page : 状态更新，触发重渲染
```

**图示来源** 
- [src/app/App.tsx](file://src/app/App.tsx)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/providers.tsx](file://src/app/providers.tsx)
- [src/app/ErrorBoundary.tsx](file://src/app/ErrorBoundary.tsx)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/app/queryClient.ts](file://src/app/queryClient.ts)
- [src/features/settings/useSettings.ts](file://src/features/settings/useSettings.ts)
- [src/features/ratings/useRatings.ts](file://src/features/ratings/useRatings.ts)
- [src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)
- [src/features/contests/useContests.ts](file://src/features/contests/useContests.ts)
- [src/features/favorites/useFavorites.ts](file://src/features/favorites/useFavorites.ts)

## 详细组件分析

### 应用壳与提供者（App、layout、providers、ErrorBoundary、useTheme、theme、queryClient）
- 职责
  - App 作为根组件，组织路由与全局布局。
  - layout 定义页面级布局结构与内容区。
  - providers 集中注入主题、查询客户端、错误边界等跨组件能力。
  - ErrorBoundary 捕获子树渲染错误并提供降级 UI。
  - useTheme 与 theme 管理主题状态与样式变量。
  - queryClient 配置网络请求缓存、重试与失效策略。
- 设计要点
  - 单一职责：每个 Provider 只负责一个横切关注点。
  - 错误边界：在关键分支包裹，避免整棵应用崩溃。
  - 主题：通过 Context 暴露，组件仅消费，不修改。
  - 查询客户端：集中配置缓存、去重、重试与错误处理。

```mermaid
classDiagram
class App {
+render()
}
class Layout {
+children
+render()
}
class Providers {
+themeProvider
+queryClientProvider
+errorBoundary
}
class ErrorBoundary {
+state
+componentDidCatch()
+render()
}
class ThemeHook {
+theme
+toggle()
}
class QueryClient {
+configure()
+fetch()
+invalidate()
}
App --> Layout : "包含"
Layout --> Providers : "包裹"
Providers --> ErrorBoundary : "使用"
Providers --> ThemeHook : "注入"
Providers --> QueryClient : "注入"
```

**图示来源** 
- [src/app/App.tsx](file://src/app/App.tsx)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/providers.tsx](file://src/app/providers.tsx)
- [src/app/ErrorBoundary.tsx](file://src/app/ErrorBoundary.tsx)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/app/queryClient.ts](file://src/app/queryClient.ts)

**章节来源**
- [src/app/App.tsx](file://src/app/App.tsx)
- [src/app/layout.tsx](file://src/app/layout.tsx)
- [src/app/providers.tsx](file://src/app/providers.tsx)
- [src/app/ErrorBoundary.tsx](file://src/app/ErrorBoundary.tsx)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/app/queryClient.ts](file://src/app/queryClient.ts)

### UI 基础组件（Button、StatePanel、ThemeToggle）
- Button
  - 职责：通用按钮，支持多种变体、禁用态、加载态与事件回调。
  - Props 设计：类型化 props，默认值与校验，事件回调签名明确。
  - 事件处理：onClick 透传，内部可封装 loading 与 disabled 逻辑。
- StatePanel
  - 职责：展示不同状态（加载中、成功、失败、空数据）的统一面板。
  - 设计要点：状态枚举驱动渲染，错误信息可读，重试机制可配置。
- ThemeToggle
  - 职责：切换主题，读取/写入主题上下文。
  - 设计要点：与 useTheme 协作，确保持久化与同步。

```mermaid
flowchart TD
Start(["组件渲染"]) --> CheckState{"是否处于加载/错误/空数据?"}
CheckState --> |是| ShowState["渲染对应状态 UI"]
CheckState --> |否| RenderContent["渲染正常内容"]
RenderContent --> UserAction{"用户交互?"}
UserAction --> |点击| HandleClick["执行回调/副作用"]
HandleClick --> UpdateState["更新状态"]
UpdateState --> End(["结束"])
ShowState --> End
```

**图示来源** 
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [src/components/ui/ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)

**章节来源**
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [src/components/ui/ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)

### 布局组件（AppShell、NavigationIcon）
- AppShell
  - 职责：提供应用外壳（头部、侧边栏、主内容区），统一管理布局与响应式行为。
  - 设计要点：子节点插槽、主题适配、导航联动。
- NavigationIcon
  - 职责：统一的导航图标组件，支持选中态与提示。
  - 设计要点：图标库集成、无障碍标签、主题颜色。

```mermaid
classDiagram
class AppShell {
+header
+sidebar
+main
+children
}
class NavigationIcon {
+icon
+label
+isActive
+onClick
}
AppShell --> NavigationIcon : "使用"
```

**图示来源** 
- [src/components/layout/AppShell.tsx](file://src/components/layout/AppShell.tsx)
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)

**章节来源**
- [src/components/layout/AppShell.tsx](file://src/components/layout/AppShell.tsx)
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)

### 业务组件（HomePageClient、HomeHero、ContestCalendar、RatingCard、SubmissionLog、InsightCards）
- HomePageClient
  - 职责：首页聚合，组合 Hero、统计卡片、图表等。
  - 数据流：通过特性 Hook 获取评分、提交、竞赛等数据。
- HomeHero
  - 职责：首页头部区域，展示用户信息与快捷入口。
- ContestCalendar
  - 职责：竞赛日历视图，支持筛选与跳转。
- RatingCard
  - 职责：评分概览卡片，链接到历史图表。
- SubmissionLog
  - 职责：提交记录列表，支持分页与过滤。
- InsightCards
  - 职责：洞察卡片，汇总关键指标。

```mermaid
sequenceDiagram
participant Page as "页面组件"
participant Feature as "特性 Hook"
participant Biz as "业务组件"
participant UI as "UI 基础组件"
Page->>Feature : 调用 useRatings()/useSubmissions()
Feature-->>Page : 返回数据与操作方法
Page->>Biz : 传入数据与回调
Biz->>UI : 渲染基础组件
UI-->>Biz : 触发事件
Biz->>Feature : 调用刷新/缓存失效
Feature-->>Biz : 更新数据，触发重渲染
```

**图示来源** 
- [src/components/HomePageClient.tsx](file://src/components/HomePageClient.tsx)
- [src/components/HomeHero.tsx](file://src/components/HomeHero.tsx)
- [src/components/ContestCalendar.tsx](file://src/components/ContestCalendar.tsx)
- [src/components/RatingCard.tsx](file://src/components/RatingCard.tsx)
- [src/components/SubmissionLog.tsx](file://src/components/SubmissionLog.tsx)
- [src/components/InsightCards.tsx](file://src/components/InsightCards.tsx)
- [src/features/ratings/useRatings.ts](file://src/features/ratings/useRatings.ts)
- [src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)

**章节来源**
- [src/components/HomePageClient.tsx](file://src/components/HomePageClient.tsx)
- [src/components/HomeHero.tsx](file://src/components/HomeHero.tsx)
- [src/components/ContestCalendar.tsx](file://src/components/ContestCalendar.tsx)
- [src/components/RatingCard.tsx](file://src/components/RatingCard.tsx)
- [src/components/SubmissionLog.tsx](file://src/components/SubmissionLog.tsx)
- [src/components/InsightCards.tsx](file://src/components/InsightCards.tsx)

### 图表与统计（RatingHistoryChart、PracticeStats、RecentSubmissions）
- RatingHistoryChart
  - 职责：绘制评分历史折线图，支持时间轴缩放与数据格式化。
  - 设计要点：数据预处理、空数据与异常值处理、渲染性能优化。
- PracticeStats
  - 职责：练习统计卡片，展示正确率、提交次数等。
- RecentSubmissions
  - 职责：最近提交列表，支持状态标记与详情跳转。

```mermaid
flowchart TD
DataIn["原始数据"] --> Normalize["数据归一化"]
Normalize --> Validate{"数据有效?"}
Validate --> |否| Empty["渲染空态/错误态"]
Validate --> |是| Transform["转换图表所需格式"]
Transform --> Render["渲染图表"]
Render --> Interact{"用户交互?"}
Interact --> |是| Update["更新视图/重新计算"]
Interact --> |否| Done["结束"]
Empty --> Done
Update --> Done
```

**图示来源** 
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)
- [src/components/stats/PracticeStats.tsx](file://src/components/stats/PracticeStats.tsx)
- [src/components/stats/RecentSubmissions.tsx](file://src/components/stats/RecentSubmissions.tsx)

**章节来源**
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)
- [src/components/stats/PracticeStats.tsx](file://src/components/stats/PracticeStats.tsx)
- [src/components/stats/RecentSubmissions.tsx](file://src/components/stats/RecentSubmissions.tsx)

### 页面组件（DashboardPage、ContestsPage、FavoritesPage、SettingsPage、PlaceholderPage）
- DashboardPage
  - 职责：仪表盘页面，聚合多项指标与图表。
  - 数据流：通过特性 Hook 拉取评分、提交、竞赛等数据。
- ContestsPage
  - 职责：竞赛列表与详情入口。
- FavoritesPage
  - 职责：收藏管理页。
- SettingsPage
  - 职责：设置页，读写本地设置。
- PlaceholderPage
  - 职责：占位页面，用于未实现功能。

```mermaid
sequenceDiagram
participant Router as "路由"
participant Page as "页面组件"
participant Feature as "特性 Hook"
participant Biz as "业务组件"
participant UI as "UI 基础组件"
Router->>Page : 匹配路由并渲染
Page->>Feature : 初始化数据请求
Feature-->>Page : 返回数据与操作
Page->>Biz : 组合业务组件
Biz->>UI : 渲染基础组件
UI-->>Biz : 用户事件
Biz->>Feature : 触发刷新/缓存更新
Feature-->>Biz : 状态更新，页面重渲染
```

**图示来源** 
- [src/pages/DashboardPage.tsx](file://src/pages/DashboardPage.tsx)
- [src/pages/ContestsPage.tsx](file://src/pages/ContestsPage.tsx)
- [src/pages/FavoritesPage.tsx](file://src/pages/FavoritesPage.tsx)
- [src/pages/SettingsPage.tsx](file://src/pages/SettingsPage.tsx)
- [src/pages/PlaceholderPage.tsx](file://src/pages/PlaceholderPage.tsx)
- [src/features/settings/useSettings.ts](file://src/features/settings/useSettings.ts)
- [src/features/ratings/useRatings.ts](file://src/features/ratings/useRatings.ts)
- [src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)
- [src/features/contests/useContests.ts](file://src/features/contests/useContests.ts)
- [src/features/favorites/useFavorites.ts](file://src/features/favorites/useFavorites.ts)

**章节来源**
- [src/pages/DashboardPage.tsx](file://src/pages/DashboardPage.tsx)
- [src/pages/ContestsPage.tsx](file://src/pages/ContestsPage.tsx)
- [src/pages/FavoritesPage.tsx](file://src/pages/FavoritesPage.tsx)
- [src/pages/SettingsPage.tsx](file://src/pages/SettingsPage.tsx)
- [src/pages/PlaceholderPage.tsx](file://src/pages/PlaceholderPage.tsx)

## 依赖关系分析
- 分层耦合
  - 页面组件依赖特性 Hook 与业务组件，不直接访问底层数据源。
  - 业务组件依赖 UI 基础组件与特性 Hook，保持视图与数据分离。
  - UI 基础组件无业务依赖，仅通过 Props 与回调通信。
- 外部依赖
  - 主题与查询客户端由应用壳注入，组件通过 Context/Hook 消费。
  - 错误边界在关键位置包裹，防止级联崩溃。

```mermaid
graph LR
UI["UI 基础组件"] --> Biz["业务组件"]
Biz --> Pages["页面组件"]
Pages --> Features["特性 Hook"]
Features --> Providers["应用壳提供者"]
Providers --> App["App.tsx"]
```

**图示来源** 
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/HomePageClient.tsx](file://src/components/HomePageClient.tsx)
- [src/pages/DashboardPage.tsx](file://src/pages/DashboardPage.tsx)
- [src/features/ratings/useRatings.ts](file://src/features/ratings/useRatings.ts)
- [src/app/providers.tsx](file://src/app/providers.tsx)
- [src/app/App.tsx](file://src/app/App.tsx)

**章节来源**
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/HomePageClient.tsx](file://src/components/HomePageClient.tsx)
- [src/pages/DashboardPage.tsx](file://src/pages/DashboardPage.tsx)
- [src/features/ratings/useRatings.ts](file://src/features/ratings/useRatings.ts)
- [src/app/providers.tsx](file://src/app/providers.tsx)
- [src/app/App.tsx](file://src/app/App.tsx)

## 性能考量
- 组件粒度与拆分
  - 将频繁更新的 UI 拆分为独立组件，减少不必要的重渲染。
  - 使用 memo/React.memo 对纯展示组件进行浅比较优化。
- 数据获取与缓存
  - 利用查询客户端的缓存与去重，避免重复请求。
  - 合理设置失效时间与预取策略，提升首屏体验。
- 渲染优化
  - 列表渲染使用稳定 key，避免 DOM 重建。
  - 大图表按需渲染与虚拟化，降低内存占用。
- 事件与副作用
  - 使用防抖/节流处理高频事件（搜索、滚动）。
  - 清理副作用（定时器、监听器）避免内存泄漏。

[本节为通用指导，无需引用具体文件]

## 故障排查指南
- 错误边界
  - 在关键分支包裹可能抛出异常的子树，捕获渲染错误并提供降级 UI。
  - 检查错误边界是否覆盖到问题组件，必要时扩大包裹范围。
- 主题与上下文
  - 确认主题 Provider 已正确注入，组件能读取到最新主题状态。
  - 检查主题切换是否触发必要的重渲染与样式更新。
- 数据请求与缓存
  - 查看查询客户端配置（重试、超时、缓存键），定位请求失败原因。
  - 检查特性 Hook 中的缓存失效与刷新逻辑是否正确触发。
- 事件与状态
  - 核对事件回调签名与参数传递，避免类型不匹配导致运行时错误。
  - 检查状态更新是否被多次触发，避免竞态条件。

**章节来源**
- [src/app/ErrorBoundary.tsx](file://src/app/ErrorBoundary.tsx)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/app/queryClient.ts](file://src/app/queryClient.ts)

## 结论
本组件体系通过清晰的分层与职责划分，实现了高内聚、低耦合的可维护架构。UI 基础组件专注展示与交互，业务组件聚合数据与视图，页面组件组合业务模块。特性层 Hook 提供统一的数据与状态能力，应用壳与提供者保障横切关注点的一致性。配合错误边界、性能优化与测试策略，可在复杂业务场景中保持稳定性与可扩展性。

[本节为总结，无需引用具体文件]

## 附录
- 组件开发规范
  - 命名：组件名使用 PascalCase，文件名与组件名保持一致。
  - Props：使用 TypeScript 定义接口，提供默认值与可选参数，避免 any。
  - 事件：回调函数命名以 on 开头，参数明确，避免隐式 this。
  - 状态：优先使用 Hooks（useState、useEffect、useMemo、useCallback），避免类组件状态。
  - 样式：使用 CSS Modules 或主题变量，避免内联样式与硬编码颜色。
- 最佳实践
  - 组件拆分：单一职责，避免巨型组件。
  - 数据流：自上而下传递 Props，自下而上通过回调更新。
  - 错误处理：在边界处捕获与展示错误，提供重试机制。
  - 性能：合理使用 memo、虚拟列表与懒加载。
  - 测试：单元测试覆盖核心逻辑，集成测试验证数据流与交互。

[本节为通用指导，无需引用具体文件]