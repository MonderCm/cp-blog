# UI 组件库

<cite>
**本文引用的文件**   
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [src/components/ui/ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)
- [src/components/stats/PracticeStats.tsx](file://src/components/stats/PracticeStats.tsx)
- [src/components/stats/RecentSubmissions.tsx](file://src/components/stats/RecentSubmissions.tsx)
- [src/components/layout/AppShell.tsx](file://src/components/layout/AppShell.tsx)
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/app/navigation.ts](file://src/app/navigation.ts)
- [src/styles/index.css](file://src/styles/index.css)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本技术文档面向 CP-BP 的 UI 组件库，覆盖通用 UI 组件（按钮、面板、主题切换）、图表组件（评分历史图表等）、统计组件（练习统计、最近提交等）与布局组件（应用外壳、导航图标等）。文档从组件属性接口、事件处理、样式定制与主题支持入手，结合组件组合模式、响应式设计与无障碍访问支持，提供可操作的开发规范与最佳实践，帮助读者快速理解并高质量地复用这些组件。

## 项目结构
UI 组件库按职责分层组织：
- 通用 UI 组件位于 src/components/ui，提供基础交互与展示能力
- 图表组件位于 src/components/charts，封装可视化逻辑
- 统计组件位于 src/components/stats，聚合数据并呈现关键指标
- 布局组件位于 src/components/layout，负责页面骨架与导航入口
- 主题与样式由 src/app/theme.ts、src/app/useTheme.ts 与 src/styles/index.css 统一管理

```mermaid
graph TB
subgraph "通用 UI"
U1["Button.tsx"]
U2["StatePanel.tsx"]
U3["ThemeToggle.tsx"]
end
subgraph "图表"
C1["RatingHistoryChart.tsx"]
end
subgraph "统计"
S1["PracticeStats.tsx"]
S2["RecentSubmissions.tsx"]
end
subgraph "布局"
L1["AppShell.tsx"]
L2["NavigationIcon.tsx"]
end
T1["theme.ts"]
T2["useTheme.ts"]
CSS["index.css"]
U1 --> T1
U2 --> T1
U3 --> T2
C1 --> T1
S1 --> T1
S2 --> T1
L1 --> T1
L2 --> T1
U1 --> CSS
U2 --> CSS
U3 --> CSS
C1 --> CSS
S1 --> CSS
S2 --> CSS
L1 --> CSS
L2 --> CSS
```

**图示来源** 
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [src/components/ui/ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)
- [src/components/stats/PracticeStats.tsx](file://src/components/stats/PracticeStats.tsx)
- [src/components/stats/RecentSubmissions.tsx](file://src/components/stats/RecentSubmissions.tsx)
- [src/components/layout/AppShell.tsx](file://src/components/layout/AppShell.tsx)
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/styles/index.css](file://src/styles/index.css)

**章节来源**
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/styles/index.css](file://src/styles/index.css)

## 核心组件
本节概述各组件的职责与使用要点，后续章节将深入属性接口、事件处理、样式定制与主题支持。

- 通用 UI 组件
  - 按钮：承载点击行为，支持多种变体与禁用态，适配主题色与尺寸
  - 状态面板：统一展示加载、空态、错误与成功等状态，便于业务页面复用
  - 主题切换：在明暗主题间切换，持久化用户偏好，驱动全局样式更新

- 图表组件
  - 评分历史图表：基于时间序列渲染折线或面积图，支持缩放、提示框与主题色映射

- 统计组件
  - 练习统计：汇总练习次数、通过率、用时分布等关键指标
  - 最近提交：列表展示最近提交记录，支持筛选与跳转

- 布局组件
  - 应用外壳：定义顶部栏、侧边栏、主内容区与底部信息，支撑整体页面骨架
  - 导航图标：统一的导航入口图标，支持悬停、焦点与键盘操作

**章节来源**
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [src/components/ui/ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)
- [src/components/stats/PracticeStats.tsx](file://src/components/stats/PracticeStats.tsx)
- [src/components/stats/RecentSubmissions.tsx](file://src/components/stats/RecentSubmissions.tsx)
- [src/components/layout/AppShell.tsx](file://src/components/layout/AppShell.tsx)
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)

## 架构总览
UI 组件库采用“主题驱动 + 组件组合”的架构：
- 主题系统集中管理颜色、字体、间距与阴影等设计令牌，并通过 useTheme 暴露给组件
- 通用 UI 组件作为原子层，被统计与图表组件组合复用
- 布局组件作为容器层，编排页面结构与导航
- 样式通过 CSS 变量与模块化样式文件统一注入，确保一致性与可维护性

```mermaid
graph TB
Theme["主题系统<br/>theme.ts / useTheme.ts"]
CSS["样式层<br/>index.css"]
UI["通用 UI 组件<br/>Button / StatePanel / ThemeToggle"]
Charts["图表组件<br/>RatingHistoryChart"]
Stats["统计组件<br/>PracticeStats / RecentSubmissions"]
Layout["布局组件<br/>AppShell / NavigationIcon"]
Theme --> UI
Theme --> Charts
Theme --> Stats
Theme --> Layout
CSS --> UI
CSS --> Charts
CSS --> Stats
CSS --> Layout
UI --> Stats
UI --> Charts
UI --> Layout
```

**图示来源** 
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/styles/index.css](file://src/styles/index.css)
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [src/components/ui/ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)
- [src/components/stats/PracticeStats.tsx](file://src/components/stats/PracticeStats.tsx)
- [src/components/stats/RecentSubmissions.tsx](file://src/components/stats/RecentSubmissions.tsx)
- [src/components/layout/AppShell.tsx](file://src/components/layout/AppShell.tsx)
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)

## 详细组件分析

### 通用 UI 组件

#### 按钮 Button
- 职责：提供可点击的交互元素，支持多种视觉变体与尺寸
- 属性接口（示例）：文本、类型（主/次/危险/幽灵）、尺寸（小/中/大）、是否禁用、是否加载中、点击回调、无障碍标签
- 事件处理：onClick、onKeyDown（回车/空格触发），聚焦与失焦状态反馈
- 样式定制：通过主题变量控制颜色、边框、圆角与阴影；支持 hover、active、focus-visible 状态
- 主题支持：自动跟随 theme.ts 中的色彩与对比度配置，确保明暗主题一致性
- 无障碍：语义化 button 标签，aria-label 或 children 文本，键盘可达，焦点可见

```mermaid
classDiagram
class Button {
+string 文本
+string 类型
+string 尺寸
+boolean 禁用
+boolean 加载中
+function onClick
+string ariaLabel
+render() JSX
}
```

**图示来源** 
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)

**章节来源**
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/styles/index.css](file://src/styles/index.css)

#### 状态面板 StatePanel
- 职责：统一展示加载、空态、错误与成功等状态，减少重复样板代码
- 属性接口：状态枚举（loading/empty/error/success）、提示信息、重试回调、自定义内容插槽
- 事件处理：重试按钮触发 onRetry，关闭提示触发 onClose
- 样式定制：根据状态切换背景、图标与文案排版；遵循主题色板
- 主题支持：颜色与图标随主题变化，保证对比度与可读性
- 无障碍：为不同状态设置合适的 role 与 aria-live，确保屏幕阅读器播报

```mermaid
flowchart TD
Start(["进入组件"]) --> CheckState{"当前状态"}
CheckState --> |loading| ShowLoading["显示加载指示"]
CheckState --> |empty| ShowEmpty["显示空态提示"]
CheckState --> |error| ShowError["显示错误信息与重试"]
CheckState --> |success| ShowSuccess["显示成功结果"]
ShowLoading --> End(["结束"])
ShowEmpty --> End
ShowError --> Retry{"是否重试?"}
Retry --> |是| OnRetry["调用 onRetry"]
OnRetry --> End
Retry --> |否| End
ShowSuccess --> End
```

**图示来源** 
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)

**章节来源**
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/styles/index.css](file://src/styles/index.css)

#### 主题切换 ThemeToggle
- 职责：在明暗主题之间切换，持久化用户选择
- 属性接口：当前主题、切换回调、无障碍标签
- 事件处理：点击触发 onToggle，内部调用 useTheme 更新主题
- 样式定制：图标与文字随主题变化，hover/focus 状态清晰
- 主题支持：读取 useTheme 提供的主题状态，写入本地存储
- 无障碍：button 语义，aria-pressed 反映当前状态，键盘可达

```mermaid
sequenceDiagram
participant User as "用户"
participant Toggle as "ThemeToggle"
participant Theme as "useTheme"
participant Storage as "本地存储"
User->>Toggle : 点击切换
Toggle->>Theme : 调用 setTheme(反相主题)
Theme-->>Toggle : 返回新主题状态
Toggle->>Storage : 保存主题偏好
Toggle-->>User : 更新图标与文案
```

**图示来源** 
- [src/components/ui/ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)

**章节来源**
- [src/components/ui/ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/styles/index.css](file://src/styles/index.css)

### 图表组件

#### 评分历史图表 RatingHistoryChart
- 职责：以时间序列展示评分变化趋势，支持交互与主题适配
- 属性接口：数据数组（时间戳、分数）、宽度/高度、是否显示网格、提示框配置、主题色映射
- 事件处理：鼠标悬停显示详情、点击数据点跳转、缩放与平移
- 样式定制：线条颜色、填充透明度、坐标轴样式与刻度格式
- 主题支持：自动获取主题色板，确保明暗主题下对比度达标
- 无障碍：为图表区域提供 aria-label，数据点具备键盘可达与读屏描述

```mermaid
classDiagram
class RatingHistoryChart {
+DataPoint[] 数据
+number 宽度
+number 高度
+boolean 显示网格
+object 提示框配置
+function 主题色映射
+render() JSX
}
class DataPoint {
+Date 时间
+number 分数
}
RatingHistoryChart --> DataPoint : "渲染"
```

**图示来源** 
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)

**章节来源**
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/styles/index.css](file://src/styles/index.css)

### 统计组件

#### 练习统计 PracticeStats
- 职责：汇总练习相关的关键指标，如次数、通过率、用时分布
- 属性接口：统计数据对象、单位与格式化函数、是否显示趋势
- 事件处理：点击指标项跳转到对应详情页
- 样式定制：卡片布局、数值大小与颜色强调、响应式网格
- 主题支持：数值与背景色随主题变化，保持可读性
- 无障碍：为每个指标提供语义化标题与数值说明

```mermaid
flowchart TD
Start(["接收统计数据"]) --> Compute["计算关键指标"]
Compute --> Format["格式化数值与单位"]
Format --> Render["渲染指标卡片"]
Render --> Interact{"用户交互?"}
Interact --> |点击| Navigate["跳转详情页"]
Interact --> |无| End(["结束"])
Navigate --> End
```

**图示来源** 
- [src/components/stats/PracticeStats.tsx](file://src/components/stats/PracticeStats.tsx)

**章节来源**
- [src/components/stats/PracticeStats.tsx](file://src/components/stats/PracticeStats.tsx)
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/styles/index.css](file://src/styles/index.css)

#### 最近提交 RecentSubmissions
- 职责：展示最近的提交记录，支持筛选与跳转
- 属性接口：提交列表、筛选条件（平台/状态/时间）、分页参数、跳转回调
- 事件处理：筛选变更、翻页、点击条目跳转详情
- 样式定制：行高、状态标签颜色、响应式表格/卡片布局
- 主题支持：状态色与背景色随主题变化
- 无障碍：表格或列表具备正确的语义与键盘导航

```mermaid
sequenceDiagram
participant Parent as "父组件"
participant Sub as "RecentSubmissions"
participant API as "数据源"
Parent->>Sub : 传入提交列表与筛选
Sub->>API : 按需拉取或过滤数据
API-->>Sub : 返回匹配结果
Sub-->>Parent : 渲染列表与交互
Parent->>Sub : 用户点击条目
Sub-->>Parent : 触发跳转回调
```

**图示来源** 
- [src/components/stats/RecentSubmissions.tsx](file://src/components/stats/RecentSubmissions.tsx)

**章节来源**
- [src/components/stats/RecentSubmissions.tsx](file://src/components/stats/RecentSubmissions.tsx)
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/styles/index.css](file://src/styles/index.css)

### 布局组件

#### 应用外壳 AppShell
- 职责：定义页面骨架（顶部栏、侧边栏、主内容区、底部信息），协调导航与路由
- 属性接口：导航菜单、当前路径、是否显示侧边栏、响应式断点
- 事件处理：侧边栏展开/收起、路由切换、主题切换入口
- 样式定制：栅格布局、间距与阴影、移动端折叠策略
- 主题支持：背景与文字颜色随主题变化，确保对比度
- 无障碍：导航区域具备正确语义与键盘可达，焦点顺序合理

```mermaid
classDiagram
class AppShell {
+MenuItem[] 导航菜单
+string 当前路径
+boolean 显示侧边栏
+object 响应式断点
+render() JSX
}
class MenuItem {
+string 标题
+string 路径
+boolean 激活
}
AppShell --> MenuItem : "渲染"
```

**图示来源** 
- [src/components/layout/AppShell.tsx](file://src/components/layout/AppShell.tsx)
- [src/app/navigation.ts](file://src/app/navigation.ts)

**章节来源**
- [src/components/layout/AppShell.tsx](file://src/components/layout/AppShell.tsx)
- [src/app/navigation.ts](file://src/app/navigation.ts)
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/styles/index.css](file://src/styles/index.css)

#### 导航图标 NavigationIcon
- 职责：统一的导航入口图标，支持悬停、焦点与键盘操作
- 属性接口：图标名称、路径、激活状态、无障碍标签
- 事件处理：点击跳转路由，键盘回车/空格触发
- 样式定制：图标尺寸、颜色与动画过渡
- 主题支持：颜色与阴影随主题变化
- 无障碍：button 语义，aria-current 表示激活状态，焦点可见

```mermaid
sequenceDiagram
participant Nav as "NavigationIcon"
participant Router as "路由"
participant Theme as "useTheme"
Nav->>Nav : 渲染图标与状态
Nav->>Router : 点击跳转路径
Router-->>Nav : 更新激活状态
Nav->>Theme : 读取主题色
Nav-->>Nav : 应用主题样式
```

**图示来源** 
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)
- [src/app/navigation.ts](file://src/app/navigation.ts)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)

**章节来源**
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)
- [src/app/navigation.ts](file://src/app/navigation.ts)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/styles/index.css](file://src/styles/index.css)

## 依赖分析
组件之间的依赖关系清晰且低耦合：
- 通用 UI 组件依赖主题系统与样式层
- 图表与统计组件组合通用 UI 组件，并依赖主题色板
- 布局组件编排页面结构，依赖导航与主题
- 主题系统通过 useTheme 提供运行时主题状态，CSS 变量注入样式

```mermaid
graph LR
Theme["theme.ts / useTheme.ts"] --> UI["通用 UI"]
Theme --> Charts["图表"]
Theme --> Stats["统计"]
Theme --> Layout["布局"]
UI --> Stats
UI --> Charts
UI --> Layout
CSS["index.css"] --> UI
CSS --> Charts
CSS --> Stats
CSS --> Layout
```

**图示来源** 
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/styles/index.css](file://src/styles/index.css)
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [src/components/ui/ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)
- [src/components/stats/PracticeStats.tsx](file://src/components/stats/PracticeStats.tsx)
- [src/components/stats/RecentSubmissions.tsx](file://src/components/stats/RecentSubmissions.tsx)
- [src/components/layout/AppShell.tsx](file://src/components/layout/AppShell.tsx)
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)

**章节来源**
- [src/app/theme.ts](file://src/app/theme.ts)
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/styles/index.css](file://src/styles/index.css)

## 性能考虑
- 避免不必要的重渲染：对图表与统计组件的数据进行稳定引用与浅比较，仅在数据变化时更新
- 懒加载与虚拟滚动：对于大量提交列表，采用分页或虚拟列表提升滚动性能
- 主题切换优化：批量更新 CSS 变量，减少 DOM 操作与样式重排
- 图表渲染优化：按需绘制、节流鼠标事件、合并多次更新
- 资源与样式拆分：按需引入组件与样式，减小首屏体积

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 主题不一致
  - 检查 useTheme 是否正确初始化与持久化
  - 确认 CSS 变量是否随主题更新
- 按钮不可用
  - 验证 disabled 与 loading 状态是否冲突
  - 检查键盘事件是否被阻止
- 图表空白或错位
  - 确认数据格式与时间戳有效性
  - 检查容器宽高与响应式断点
- 状态面板未显示
  - 核对状态枚举值与提示信息
  - 检查重试回调是否抛出异常
- 导航图标无响应
  - 检查路由路径与激活状态
  - 确认无障碍标签与焦点顺序

**章节来源**
- [src/app/useTheme.ts](file://src/app/useTheme.ts)
- [src/styles/index.css](file://src/styles/index.css)
- [src/components/ui/Button.tsx](file://src/components/ui/Button.tsx)
- [src/components/charts/RatingHistoryChart.tsx](file://src/components/charts/RatingHistoryChart.tsx)
- [src/components/ui/StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [src/components/layout/NavigationIcon.tsx](file://src/components/layout/NavigationIcon.tsx)

## 结论
CP-BP 的 UI 组件库以主题驱动为核心，通过通用 UI、图表、统计与布局组件的组合，形成一致、可复用且易扩展的前端界面体系。遵循本文档的属性接口、事件处理、样式定制与无障碍规范，可在保证用户体验的同时提升开发效率与可维护性。

[本节为总结，不直接分析具体文件]

## 附录
- 组件开发规范
  - 单一职责：每个组件只完成一项功能，复杂逻辑拆分为子组件或 hooks
  - 属性最小化：仅暴露必要属性，默认值合理，避免过度配置
  - 事件命名：使用 onXxx 命名约定，回调参数明确
  - 样式隔离：优先使用主题变量与 CSS 类，避免内联样式
  - 无障碍：语义化标签、键盘可达、焦点可见、读屏友好
- 最佳实践
  - 组合优于继承：通过 props 与插槽组合组件能力
  - 响应式设计：使用断点与弹性布局，适配多设备
  - 主题一致性：所有颜色与间距来自主题，避免硬编码
  - 测试与文档：为关键组件编写用例与使用说明

[本节为通用指导，不直接分析具体文件]