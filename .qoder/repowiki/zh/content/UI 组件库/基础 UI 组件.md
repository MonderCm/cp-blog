# 基础 UI 组件

<cite>
**本文引用的文件**   
- [Button.tsx](file://src/components/ui/Button.tsx)
- [StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [theme.ts](file://src/app/theme.ts)
- [useTheme.ts](file://src/app/useTheme.ts)
- [uiStore.ts](file://src/app/store/uiStore.ts)
- [globals.css](file://src/app/globals.css)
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
本文件为 CP-Blog 的基础 UI 组件提供系统化文档，聚焦以下三个组件：
- 按钮组件（Button）：样式变体、尺寸配置与交互状态
- 状态面板组件（StatePanel）：状态管理与内容展示模式
- 主题切换组件（ThemeToggle）：主题管理机制与视觉反馈

文档涵盖每个组件的 props 接口、事件处理机制、样式定制选项和无障碍访问支持，并提供使用示例、最佳实践与常见问题解决方案。

## 项目结构
与基础 UI 组件相关的代码主要位于 src/components/ui 目录，主题与状态管理相关逻辑位于 src/app 下的 theme.ts、useTheme.ts 和 uiStore.ts，全局样式在 globals.css 中定义。

```mermaid
graph TB
subgraph "UI 组件"
B["Button.tsx"]
SP["StatePanel.tsx"]
TT["ThemeToggle.tsx"]
end
subgraph "主题与状态"
T["theme.ts"]
U["useTheme.ts"]
S["uiStore.ts"]
end
G["globals.css"]
B --> T
SP --> T
TT --> U
TT --> S
B --> G
SP --> G
TT --> G
```

图表来源
- [Button.tsx](file://src/components/ui/Button.tsx)
- [StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [theme.ts](file://src/app/theme.ts)
- [useTheme.ts](file://src/app/useTheme.ts)
- [uiStore.ts](file://src/app/store/uiStore.ts)
- [globals.css](file://src/app/globals.css)

章节来源
- [Button.tsx](file://src/components/ui/Button.tsx)
- [StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [theme.ts](file://src/app/theme.ts)
- [useTheme.ts](file://src/app/useTheme.ts)
- [uiStore.ts](file://src/app/store/uiStore.ts)
- [globals.css](file://src/app/globals.css)

## 核心组件
本节对 Button、StatePanel、ThemeToggle 进行概览性说明，后续章节将深入分析其实现细节、接口与使用方式。

- Button：提供多种样式变体（如主按钮、次按钮、危险按钮等）、尺寸（小、中、大）以及交互状态（默认、悬停、按下、禁用）。支持无障碍属性（aria-*）与键盘操作。
- StatePanel：用于展示不同业务状态（加载中、空数据、错误、成功等），支持自定义内容与占位符，具备统一的状态切换与过渡动画。
- ThemeToggle：提供明暗主题切换能力，基于应用级主题上下文与持久化存储，提供即时视觉反馈与无障碍标签更新。

章节来源
- [Button.tsx](file://src/components/ui/Button.tsx)
- [StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)

## 架构总览
主题系统由 theme.ts 定义主题变量与切换策略，useTheme.ts 提供 React Hook 以订阅与应用主题变更，uiStore.ts 负责持久化主题偏好。ThemeToggle 通过 useTheme 与 uiStore 协作完成主题切换；Button 与 StatePanel 通过 CSS 变量与类名适配主题。

```mermaid
sequenceDiagram
participant User as "用户"
participant TT as "ThemeToggle"
participant U as "useTheme"
participant S as "uiStore"
participant App as "应用组件"
User->>TT : "点击切换主题"
TT->>U : "调用 setTheme(新主题)"
U->>S : "保存主题到持久化存储"
U-->>App : "触发主题变更回调"
App-->>User : "界面刷新并呈现新主题"
```

图表来源
- [ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [useTheme.ts](file://src/app/useTheme.ts)
- [uiStore.ts](file://src/app/store/uiStore.ts)
- [theme.ts](file://src/app/theme.ts)

章节来源
- [ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [useTheme.ts](file://src/app/useTheme.ts)
- [uiStore.ts](file://src/app/store/uiStore.ts)
- [theme.ts](file://src/app/theme.ts)

## 详细组件分析

### 按钮组件（Button）
- 样式变体：主按钮、次按钮、危险按钮、幽灵按钮等，通过变体 prop 控制外观。
- 尺寸配置：小、中、大三种尺寸，影响内边距、字号与图标大小。
- 交互状态：默认、悬停、按下、禁用、加载态；支持焦点可见性与键盘导航。
- Props 接口：
  - variant：字符串或枚举，决定样式变体
  - size：字符串或枚举，决定尺寸
  - disabled：布尔值，禁用按钮
  - loading：布尔值，显示加载指示器
  - onClick：点击事件回调
  - aria-label：无障碍标签
  - className：自定义类名
  - children：按钮内容
- 事件处理：onClick 透传原生事件；loading 时阻止默认行为；disabled 时忽略交互。
- 样式定制：通过 CSS 变量覆盖颜色、圆角、阴影；支持 dark/light 主题适配。
- 无障碍：自动设置 role="button"、tabIndex、aria-disabled、aria-busy（loading）；确保键盘可操作与屏幕阅读器可读。

```mermaid
flowchart TD
Start(["渲染 Button"]) --> CheckDisabled{"是否禁用?"}
CheckDisabled --> |是| Disabled["应用禁用样式<br/>忽略点击事件"]
CheckDisabled --> |否| CheckLoading{"是否加载中?"}
CheckLoading --> |是| Loading["显示加载指示器<br/>禁用交互"]
CheckLoading --> |否| Normal["正常交互状态"]
Normal --> Click{"点击事件"}
Click --> |有 onClick| Invoke["调用 onClick 回调"]
Click --> |无 onClick| Default["默认行为如提交表单"]
Disabled --> End(["结束"])
Loading --> End
Invoke --> End
Default --> End
```

图表来源
- [Button.tsx](file://src/components/ui/Button.tsx)

章节来源
- [Button.tsx](file://src/components/ui/Button.tsx)

### 状态面板组件（StatePanel）
- 状态管理：支持加载中、空数据、错误、成功等状态，通过 status prop 切换。
- 内容展示模式：每种状态对应不同的占位内容与可选的自定义插槽（如标题、描述、操作按钮）。
- Props 接口：
  - status：字符串或枚举，当前状态
  - title：标题文本
  - description：描述文本
  - actions：操作按钮数组（如重试、返回）
  - onRetry：重试回调
  - onError：错误回调
  - className：自定义类名
  - children：自定义内容插槽
- 事件处理：onRetry 触发重新加载；onError 暴露错误信息供上层处理。
- 样式定制：根据状态应用不同背景色、图标与布局；支持主题变量。
- 无障碍：为不同状态设置合适的 aria-live 区域与角色，提升屏幕阅读器体验。

```mermaid
classDiagram
class StatePanel {
+string status
+string title
+string description
+Action[] actions
+function onRetry()
+function onError(error)
+string className
+ReactNode children
}
class Action {
+string label
+function onClick()
}
StatePanel --> Action : "包含多个操作"
```

图表来源
- [StatePanel.tsx](file://src/components/ui/StatePanel.tsx)

章节来源
- [StatePanel.tsx](file://src/components/ui/StatePanel.tsx)

### 主题切换组件（ThemeToggle）
- 主题管理机制：基于 useTheme Hook 获取当前主题与切换方法，结合 uiStore 持久化主题偏好。
- 视觉反馈：切换时立即更新图标与按钮文案，提供过渡动画与焦点样式。
- Props 接口：
  - className：自定义类名
  - aria-label：无障碍标签
  - onChange：主题变化回调
- 事件处理：点击触发 setTheme，更新本地存储并通知应用层刷新。
- 无障碍：按钮具有明确语义与键盘可达性，切换后更新 aria-pressed 状态。

```mermaid
sequenceDiagram
participant TT as "ThemeToggle"
participant U as "useTheme"
participant S as "uiStore"
participant DOM as "DOM"
TT->>U : "调用 setTheme('dark' | 'light')"
U->>S : "写入主题到持久化存储"
U-->>TT : "返回新主题值"
TT->>DOM : "更新按钮文案与图标"
TT-->>TT : "触发 onChange 回调"
```

图表来源
- [ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [useTheme.ts](file://src/app/useTheme.ts)
- [uiStore.ts](file://src/app/store/uiStore.ts)

章节来源
- [ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [useTheme.ts](file://src/app/useTheme.ts)
- [uiStore.ts](file://src/app/store/uiStore.ts)

## 依赖关系分析
- Button 依赖主题变量与全局样式，通过 CSS 变量实现主题适配。
- StatePanel 依赖主题变量与状态样式，根据 status 动态切换类名。
- ThemeToggle 依赖 useTheme 与 uiStore，实现主题切换与持久化。

```mermaid
graph LR
B["Button.tsx"] --> T["theme.ts"]
B --> G["globals.css"]
SP["StatePanel.tsx"] --> T
SP --> G
TT["ThemeToggle.tsx"] --> U["useTheme.ts"]
TT --> S["uiStore.ts"]
TT --> T
```

图表来源
- [Button.tsx](file://src/components/ui/Button.tsx)
- [StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [theme.ts](file://src/app/theme.ts)
- [useTheme.ts](file://src/app/useTheme.ts)
- [uiStore.ts](file://src/app/store/uiStore.ts)
- [globals.css](file://src/app/globals.css)

章节来源
- [Button.tsx](file://src/components/ui/Button.tsx)
- [StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [theme.ts](file://src/app/theme.ts)
- [useTheme.ts](file://src/app/useTheme.ts)
- [uiStore.ts](file://src/app/store/uiStore.ts)
- [globals.css](file://src/app/globals.css)

## 性能考量
- Button：避免不必要的重渲染，合理使用 memo 包裹；loading 状态下禁用重复点击。
- StatePanel：状态切换时仅更新必要节点，减少 DOM 操作；懒加载复杂内容。
- ThemeToggle：主题切换应批量更新样式，避免频繁 re-render；持久化存储异步写入。

## 故障排查指南
- Button 点击无效：检查 disabled 与 loading 状态；确认 onClick 是否正确传递。
- StatePanel 状态不更新：验证 status prop 类型与值；检查 onRetry 是否被正确调用。
- ThemeToggle 切换无效：确认 useTheme 与 uiStore 初始化；检查本地存储权限与键名一致性。

章节来源
- [Button.tsx](file://src/components/ui/Button.tsx)
- [StatePanel.tsx](file://src/components/ui/StatePanel.tsx)
- [ThemeToggle.tsx](file://src/components/ui/ThemeToggle.tsx)
- [useTheme.ts](file://src/app/useTheme.ts)
- [uiStore.ts](file://src/app/store/uiStore.ts)

## 结论
Button、StatePanel、ThemeToggle 作为 CP-Blog 的基础 UI 组件，提供了丰富的样式变体、状态管理与主题切换能力。通过统一的 props 接口、事件处理机制与无障碍支持，确保了良好的用户体验与可维护性。建议在实际使用中遵循最佳实践，合理定制样式并关注性能优化。

## 附录
- 使用示例：参考各组件的 props 接口与事件处理，结合业务场景进行组合与扩展。
- 最佳实践：优先使用内置变体与尺寸；避免过度自定义样式；确保无障碍标签完整。
- 常见问题：主题切换延迟、状态面板内容错位、按钮焦点丢失等，可通过调试工具与日志定位。