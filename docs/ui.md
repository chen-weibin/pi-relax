# UI 组件库

`app/web/src/ui/` 是 `app/web` 的 UI 组件库目录,业务无关、可在多处复用。对内封装第三方库,对上提供与领域词无关的原子组件。

> 集成层(Tailwind 接入、设计 token、`app/web` 四区布局、滚动条变体)在 [`docs/web.md`](web.md)。本文档回答「该用哪个 / 别自己写 / 组件细节」。要对着实机看形态时，本地开发服务器打开 `/ui/<组>`（如 `/ui/actions`；生产构建不含这些路由）。说明和演示在 `app/web/src/uidoc/`，API 仍看本文。浏览项目图标、复制组件名时打开 `/icons/color`（可着色）或 `/icons/files`（文件类型）；清单说明见 [`file-icons.md`](file-icons.md)。

## 何时放进 `ui/`

满足以下**全部**条件:

- **业务无关**:不引用 `Sidebar` / `Conversation` / `Setting` 等任何领域组件,不放领域状态/领域类型。
- **可复用**:在 app shell 之外(未来的二级页、Modal、设置面板、扩展插件等)有复用场景,或对一组第三方 API 做了项目风格的统一封装。
- **稳定**:API 已收敛,有明确的 props 契约和默认行为。

不满足的 → 放 `components/`(领域组件)或 `hooks/`(逻辑复用)。

## 命名 & 文件

- 文件名与导出组件名一致;单文件单组件(`ui/Foo.tsx`),或同名目录 `Foo/index.tsx`(有独立样式时再配 `index.css`,如 `MarkdownView/`、`MessageSurface/`、`Editor/`)。
- props 类型用 `export type {Name}Props`,便于其他模块显式引用。
- 不依赖 `components/`、`hooks/` 里任何领域代码;如有需要,通过 props 注入。

## 决策表:该用哪个

| 需求 | 用 | 别用 / 别写 |
|---|---|---|
| 三栏/两栏可拖布局 | [`ResizablePanelGroup` / `ResizablePanel` / `ResizableHandle`](#resizablepanels) | 不要直接用 `react-resizable-panels` 原生 API |
| 带文字的按钮(变体、尺寸、色调、整行、前后图标) | [`Button`](#button) | 不要手写实底 / 描边 / 幽灵 / 纯文字四套 class;只显示图标用 [`IconButton`](#iconbutton) |
| 图标按钮(可访问、统一样式) | [`IconButton`](#iconbutton) | 不要写裸 `<button>` 套 `<svg>`(style 漂移、`disabled` 漏处理);不要再外包一层 Tooltip,`title` 就是提示 |
| 短 hover 提示 | [`Tooltip`](#tooltip) | 不要在业务里手写 `<Popover role="tooltip">`,也不要再用原生 `title` 当气泡 |
| 浮层 / 菜单 | [`Popover`](#popover) | 不要直接用 `@floating-ui/react`(定位/翻转/portal 都要自己粘) |
| 遮罩对话框(居中或距顶) | [`Modal`](#modal) | 不要手写 `fixed inset-0` 遮罩;不要把 [`Popover`](#popover) 当成对话框 |
| 带标题和确认按钮的对话框 | [`Dialog`](#dialog) | 不要在业务里用 [`Modal`](#modal) 再拼标题和按钮 |
| 圆锥渐变转圈 | [`Spinner`](#spinner) | 不要再写一套 `conic-gradient` 转圈;三点跳动仍用 [`LoadingDots`](#loadingdots) |
| 富文本输入(Enter 提交 / 多行展开) | [`Editor`](#editor) + 领域组件 `Composer` | 不要拿 `<textarea>`(无 IME 友好 / 无 history / 无 keymap) |
| 渲染 Markdown(流式 / 静态) | [`MarkdownView`](#markdownview) | 不要直接 `<Streamdown>`(无项目样式封装) |
| 只读/可编辑代码文本(Monaco) | [`MonacoEditor`](#monacoeditor) | 不要在业务里直接 `@monaco-editor/react` / 自配 worker |
| 渲染 diff / 两个版本对比 / 一份带行号的代码 | [`DiffView`](#diffview) | 不要在业务里直接用 `@pierre/diffs`;也不要自己写 patch 解析和行号槽 |
| 逐字打字机(纯文本) | [`TypewriterText`](#typewritertext) | 不要自己写 `setInterval` / `requestAnimationFrame` 循环切字符串 |
| 渐变扫光文字(标题 / CTA / loading) | [`ShinyText`](#shinytext) | 不要自己写 `linear-gradient` + `@keyframes`,也不要为单次使用装 `motion` |
| 一行文字换成下一行时向上翻出 | [`FlipText`](#fliptext) | 不要在业务里手写 `AnimatePresence` 做同一行的进出 |
| 一行标题 + 说明（整行可点、说明省略、标题可扫光） | [`TitleRow`](#titlerow) | 不要手写整行 button，再给标题和说明各写一套 hover 色 |
| 标题后面的小字辅文 | [`TrailText`](#trailtext) | 不要在标题旁另写一套 `text-sm text-fg-disabled` |
| 标题旁可点的文件名 / 路径短名 | [`PathLink`](#pathlink) | 不要在标题旁手写 `hover:underline` + `stopPropagation`；不可点的辅文仍用 [`TrailText`](#trailtext) |
| 单个网站小圆标(图片或首字) | [`SiteMark`](#sitemark) | 不要手写 `<img>` + `onError` 再拼字母圆；一排用 [`SiteIconRow`](#siteiconrow)，带来源名用 [`SourceChip`](#sourcechip) |
| 一排网站图标(重叠，悬停散开，超出收成数字) | [`SiteIconRow`](#siteiconrow) | 不要手写负 margin 叠图再自己做散开和 `+N`；单个圆标用 [`SiteMark`](#sitemark) |
| 段落后面的来源胶囊(左圆图贴齐、右站名，可点、可设 tooltip) | [`SourceChip`](#sourcechip) | 不要手写胶囊 + 图片 + `Tooltip`；不可点的辅文仍用 [`TrailText`](#trailtext) |
| 标题 + 展开收起(chevron + 高度过渡 + 标题可扫光) | [`DisclosureRow`](#disclosurerow) | 不要写本地 `<button>` + `<svg>` + `useState` 三件套 |
| 任意区域的高度过渡展开(无 header) | [`Expandable`](#expandable) | 不要自己写 `max-height` 凑数(无法适配动态内容高度);不要为单处使用装 `framer-motion` |
| 单行文本输入(尺寸、清空、前后缀、字数、状态、提示) | [`Input`](#input) | 不要写裸 `<input>` 再拼清空、字数和状态边框;带搜索图标仍用 [`SearchInput`](#searchinput) |
| 搜索框(带搜索图标、统一 hover/focus) | [`SearchInput`](#searchinput) | 不要写裸 `<input>` + 绝对定位 icon 的样式散落 |
| 设置面板里的分组卡片(可选小标题) | [`SettingGroup`](#settinggroup) | 不要在 Setting 页里写裸 `<section rounded-xl bg-surface>` + `<h2>` 三件套 |
| 设置面板里的一行(左 label + 描述,右控制区) | [`SettingRow`](#settingrow) | 不要写裸 `<div flex justify-between><div>{label}<div>{desc}</div></div><div>...</div></div>` 三层嵌套 |
| 开关(on/off,绿色 + 灰色态) | [`Switch`](#switch) | 不要写裸 `<button role="switch">` + `translate-x-*` 自己拼 thumb 位移 |
| 分段控件(选项互斥、胶囊滑动指示、三档尺寸) | [`Segmented`](#segmented) | 不要手写一排 button + 绝对定位指示器自己算偏移;选项多于 5 个用 [`Select`](#select) |
| 主题选择(迷你应用预览卡片 + 选中环) | [`ThemeSelector`](#themeselector) | 不要手写一排主题色块 / `Select` 伪装主题切换;宽卡片不要塞进 [`SettingRow`](#settingrow) 右槽 |
| 选择器(静态 / 懒加载 / 搜索三合一) | [`Select`](#select) | 不要写裸 `<select>`(样式难统一),也不要在 Setting 里再写 `<Popover>` + 自己造 listbox |
| 带子菜单的菜单(行尾当前值,向右再展开,子面板可搜索) | [`Dropdown`](#dropdown) | 不要用 [`Select`](#select) 套两层,也不要在业务里手写多层 [`Popover`](#popover)。锚点是指针时用 [`ContextMenu`](#contextmenu) |
| 右键菜单(从点击点向右下展开,靠边翻转) | [`ContextMenu`](#contextmenu) | 不要自己监听 `contextmenu` 再绝对定位一块菜单;锚点是元素时用 [`Dropdown`](#dropdown) |
| 数字步进器(- n + 圆角 pill) | [`NumberStepper`](#numberstepper) | 不要写裸 `<div flex><button>-</button><span>{n}</span><button>+</button></div>` 三段散落 |
| 连续范围拖拽(0–100% / 任意区间,带 thumb + 槽位) | [`ProgressBar`](#progressbar) | 不要写裸 `<input type="range">`(样式无法走 token、a11y / 键盘 / pointer capture 都要自己粘) |
| 轻量卡片外壳(无角色语义) | [`MessageSurface`](#messagesurface) | 不要在块组件里手写 `bg-surface rounded-md border-border` 之类的样式散落 |
| 一列短横，点一条、悬停看说明 | [`DashRail`](#dashrail) | 不要手写一列短横再自己定位浮层；一句说明用 [`Tooltip`](#tooltip)，贴按钮的菜单用 [`Popover`](#popover) |
| 「正在生成 / 思考中」的 3 点循环动效 | [`LoadingDots`](#loadingdots) | 不要写 3 个 `<span>` + 自写 `@keyframes`;不要用 `DotMatrix`(它是 3×3 / 4×4 点阵,语义/视觉不一样) |
| 点阵 loading(3×3 / 4×4,多尺寸多形状) | [`DotMatrix`](#dotmatrix) | 不要为单个 loading 写一次性 `<div>` 网格 + 自写 CSS `@keyframes`(`motion/react` 已在依赖里) |
| 单点状态指示(成功 / 失败 / 已读) | [`StatusDot`](#statusdot) | 不要为 `success` / `failure` 单独写 `<div>` + 内联颜色;统一走 `StatusDot` + 项目语义色 token |
| 一组会折射背后颜色的液态玻璃图标 | [`GlassIcons`](#glassicons) | 不要自己拼 `backdrop-filter` + `feDisplacementMap` 折射滤镜,也不要手写 WebGL 着色器 |
| 单个 App 图标底板(squircle、可配颜色 / 大小 / 内部图标) | [`AppIcon`](#appicon) | 不要自己拼 `rounded-2xl` + 内联 `background` + 居中 svg;整组玻璃图标仍用 [`GlassIcons`](#glassicons) |
| 可配置卡通头像(形状 / 表情 / 色板 / 动画) | [`Avatar`](#avatar) | 不要把 playground `#avatar4` 再拷一份进业务;网站圆标用 [`SiteMark`](#sitemark),App 底板用 [`AppIcon`](#appicon) |
| 一排环形色点选颜色(预设 + 可选取色器) | [`ColorSwatch`](#colorswatch) | 不要手写一排 `rounded-full` + `input[type=color]`;主题卡片用 [`ThemeSelector`](#themeselector) |
| 插件 / 子面板顶栏(固定 38px + 底部分割线) | [`PaneHeader`](#paneheader) | 不要手写 `h-[38px] + border-b border-border` 顶栏三件套 |
| 页面标题(级别、颜色、行高、整行、省略) | [`Heading`](#heading) | 不要手写 `h1`–`h4` 再拼 `text-*` / `truncate` |
| 正文段落(字号、颜色、行高、换行或省略) | [`Paragraph`](#paragraph) | 不要手写 `<p>` 再拼字号、颜色和 `truncate` |
| 辅助说明(更浅、更小) | [`Hint`](#hint) | 不要把 [`Paragraph`](#paragraph) 改成 `text-sm text-fg-3`;输入框框下那一行仍用 [`Input`](#input) 的 `hint` |
| 一块区域还没有内容(可选图标,居中或贴顶) | [`EmptyState`](#emptystate) | 不要手写 `flex h-full items-center justify-center text-sm text-fg-3` |
| 顶部居中的短提示(成功 / 失败 / 警告 / 信息,自动消失) | [`Message`](#message) | 不要直接调 `sonner` 的 `toast()`;不要在业务里写 `fixed` 浮层 + `setTimeout` |
| 可下滑关闭的浮层提示(带倒计时引信、能撤销) | [`SwipeToast`](#swipetoast) | 不要为了「能手动关掉」去改 [`Message`](#message) 的堆叠逻辑;不要手写 `pointerdown` + `translateY` |

## 反例:这些事不要做

| 反例 | 为什么 |
|---|---|
| 把 `MessageSurface` 用作「用户气泡专用外壳」 | `MessageSurface` 无角色语义,user / assistant 都能用;对齐方式由消费方(`UserMessage` / `AssistantMessage`)决定 |
| 手写一行「标题 + 说明」，自己拼 hover 两档颜色 | 用 [`TitleRow`](#titlerow)。说明过长的省略、不可点、标题扫光都在这个组件里 |
| 手写 `<img>` + 字母圆标做网站图标，或负 margin 叠一排 | 单个用 [`SiteMark`](#sitemark)；一排用 [`SiteIconRow`](#siteiconrow)；段落后面带来源名用 [`SourceChip`](#sourcechip) |
| 在 `DisclosureRow` 里写「思考 / 思考中」 | `DisclosureRow` 不写业务文案;文案的归属是 `ThinkingMessage`。换业务直接换调用方,不改组件 |
| 给 `DisclosureRow` 加 `disabled` 之外的「流式 / 完成」状态 | 流式/完成状态属于业务(`ThinkingMessage` 内 `streaming = block.contentPhase === 'open'`)。`DisclosureRow` 只暴露 `blinking`,具体闪烁动画由 `ShinyText` 提供 |
| 在 `ui/` 写引用 `Conversation` / store / `BlockSnapshot` 的组件 | 破坏「业务无关」约束,该放 `components/conversation/` |
| 给原子组件加 `useMemo` 缓存 style 对象 / 三元 ReactNode | 没有 profile 证据的优化都是复杂度;`useMemo` 命中窗口极短、收益可忽略,代价是阅读干扰 |
| 重新写一个 `framer-motion` 的高度过渡替代 `Expandable` | `Expandable` 用原生 `grid-template-rows: 0fr ↔ 1fr` 已经解决,装一个 50KB+ 的动画库只为「容器高度过渡」不划算 |
| 在 `MarkdownView` 外又写一套 `<Streamdown>` 配置 | 流式/静态/动画三件套已经被 `MarkdownView` 收敛,直接复用 |
| 用一次性 4 个 `<span>` + 自写 `@keyframes dot-pulse` 做 loading | 用 `DotMatrix`,已经覆盖尺寸 / 栅格 / 点形 / 动画算法四种轴 |
| 在会话/列表前缀直接写 `<span className="h-1.5 w-1.5 rounded-full bg-green-400">` | 用 `StatusDot`,颜色走 `--success` / `--error` / `--fg-3`,跟随主题 |
| 给 `ProgressBar` 加 `color` / `trackColor` / `thumbColor` 等 per-instance 颜色 prop | 颜色走 token(`bg-fg-3` / `bg-border-hover`);想换色通过外层 `className` + 子选择器覆盖,不要把调色板塞进 API |
| 在插件主区顶部手写 `h-[38px] flex border-b` | 用 [`PaneHeader`](#paneheader),高度和分割线已收敛 |
| 在业务模块里直接 `import Editor from '@monaco-editor/react'` | 用 [`MonacoEditor`](#monacoeditor),worker / 主题 token 已封装 |
| 在业务模块里直接 `import { FileDiff } from '@pierre/diffs/react'` | 用 [`DiffView`](#diffview),主题映射和三种来源已封装 |
| 给 `IconButton` 再写原生 `title`,或在业务里手写 `<Popover role="tooltip">` | 图标按钮的 `title` 已走 [`Tooltip`](#tooltip);短提示用 Tooltip,菜单才用 [`Popover`](#popover) |
| 在 `IconButton` 外包一层 `Tooltip` | [`IconButton`](#iconbutton) 已内置,配 `title` / `tooltipPlacement` / `tooltipDelay` 即可 |
| 为对话框手写 `fixed inset-0` + 点遮罩关闭 | 用 [`Modal`](#modal)。有标题和确认按钮用 [`Dialog`](#dialog)。Setting 那种整页覆盖仍自己写 |
| 确认框里自己拼标题、正文和右下角按钮 | 用 [`Dialog`](#dialog)。调用放在 `hooks/useModal` 的 `confirm` |
| 按钮等待时手写 `border` 转圈或 `LoadingDots` 当图标 | 用 [`Spinner`](#spinner)。大小和颜色从外面传 |
| 手写带清空、前后缀、字数或状态边框的 `<input>` | 用 [`Input`](#input)。搜索框仍用 [`SearchInput`](#searchinput) |
| 手写实底 / 描边 / 幽灵 / 纯文字按钮 | 用 [`Button`](#button)。只显示图标用 [`IconButton`](#iconbutton) |
| 手写一排互斥 button,再用绝对定位 div 当选中指示器 | 用 [`Segmented`](#segmented)。胶囊位移、宽度、过渡缓动都在组件里 |
| 手写多层 Popover 做「当前值 + 向右子菜单」 | 用 [`Dropdown`](#dropdown)。一层就能选完的列表仍用 [`Select`](#select) |
| 自己监听 `contextmenu`,再用 `fixed` / `absolute` 把菜单摆到光标旁 | 用 [`ContextMenu`](#contextmenu)。定位、翻转、子菜单和关掉整棵菜单都已经接好 |
| 给 `Button` 加任意颜色 prop | 色调只有 `neutral` / `inverse`,走 token;一次性换色用 `className` |
| 手写 `text-xl font-semibold` 当标题,或再拼 `truncate` | 用 [`Heading`](#heading)。颜色走行文 token,一次性换色用 `className` |
| 手写正文的字号、颜色、换行和省略 | 用 [`Paragraph`](#paragraph) |
| 辅助说明用 `Paragraph` 再改成 `text-sm text-fg-3` | 用 [`Hint`](#hint)。输入框框下那一行仍用 [`Input`](#input) 的 `hint`,它有绝对定位和状态色 |
| 空区域手写居中的 `text-sm text-fg-3`,或自己拼图标加文案 | 用 [`EmptyState`](#emptystate)。文案和图标由调用方传入 |
| 手写一列短横，再自己定位 hover 卡片 | 用 [`DashRail`](#dashrail)。一句说明仍用 [`Tooltip`](#tooltip)，贴按钮的菜单仍用 [`Popover`](#popover) |
| 手写 SVG 滤镜 / WebGL 着色器做玻璃折射 | 用 [`GlassIcons`](#glassicons)。折射、视差、悬停动作、无 WebGL 降级都在组件里 |
| 在业务里重写一套卡通头像 SVG 路径 / rAF 循环 | 用 [`Avatar`](#avatar)。形状、表情、色板和动画已收敛;拖拽倾斜仍只在 playground `#avatar4` |
| 手写一排圆点色板 + 原生 `input[type=color]` | 用 [`ColorSwatch`](#colorswatch)。选中环、键盘、自定义取色都在组件里 |
| 在业务里用 `setTimeout` + `fixed` 浮层自己弹一条提示 | 用 [`Message`](#message)。调用放 `hooks/useMessage` 的 `show`;容器(`holder`)全局只挂一次 |
| 自己监听 `pointerdown` + `pointermove` 拖一张卡片来关掉它 | 用 [`SwipeToast`](#swipetoast)。甩动判定、阻尼、引信暂停都在组件里 |

## Expandable

单文件 `ui/Expandable.tsx`。高度过渡的展开/收起容器,**纯展示**,不提供 header / chevron。需要 header 时改用 [`DisclosureRow`](#disclosurerow)。

**查阅时机**:决定加一个「折叠区域」(Setting 分组、可折叠详情),判断「这个要不要动画」,或在 `DisclosureRow` 之外需要高度过渡的容器。

**何时用**:

- 一块内容需要「折叠 / 展开」,业务自己管 open 状态
- 不需要标题行、不需要 chevron(这些让 `DisclosureRow` 管)

**何时不用**:

- 需要 header / chevron → [`DisclosureRow`](#disclosurerow)
- 只是显示/隐藏 → 加 `hidden` 类,不要动画
- 进/出动画(透明度、位移) → 用 `motion/react` 的 `AnimatePresence`(本项目没现成包装)
- 内容高度永远不会变 → `<details>` 元素更轻

**API**:

```tsx
<Expandable open={open} duration={200} className="…">
  {children}
</Expandable>
```

**实现**:外层 `display: grid`,`grid-template-rows` 在 `0fr` ↔ `1fr` 之间切换;内层 `min-h-0 overflow-hidden` 让浏览器原生过渡 `0 → 内容高度`。零 JS state、零 ResizeObserver、零动画库。

| 项 | 值 |
|---|---|
| 动画属性 | `grid-template-rows`(chrome 117+ / ff 121+ / safari 17.4+) |
| 时长 | `duration` 默认 200ms;`transitionDuration` 通过 inline style 注入,避免 Tailwind 不能扫到 |
| 缓动 | `ease-out` |
| `aria-hidden` | `open=true` 时 false,`open=false` 时 true(屏幕阅读器把折叠内容当隐藏) |
| `className` | 透传到外层 grid 容器 |

**踩坑备忘**:

- 兼容性 < chrome 117 时没有高度过渡,只做"显 / 隐"硬切。渐进增强,可用。
- 内容若自身有 `transition` / `animation`,在 `0fr` 状态下可能仍触发一帧渲染(浏览器会保留 visibility)。这是已知行为,生产里没影响。
- 不要在外层再包 `overflow-hidden`,会让 `0fr` 过渡到中间帧时内层裁掉,看起来"卡住"。

## DisclosureRow

单文件 `ui/DisclosureRow.tsx`。**标题 + chevron + 展开收起**三件套。chevron 在 `title` 之后;展开时 chevron `rotate-90`(顺时针朝下)。`title` 是 string 且 `blinking` 时标题走 [`ShinyText`](#shinytext);其他情况直接渲染。

**查阅时机**:加一个折叠标题行(思考块、工具块、错误详情、Setting 分组),或决定标题的「流式 / 完成」状态怎么呈现。

**何时用**:

- 有「一行标题 + 一段内容」的折叠结构
- 想让标题在「流式 / 未完成」时自动有扫光效果(传 string title + `blinking`)
- 想用项目默认的 chevron 旋转 + 高度过渡样式
- 这一行没有内容可展开 → 传 `disabled`(不渲染箭头,也不可展开)

**何时不用**:

- 只需要「高度过渡容器」,不需要 header / chevron → [`Expandable`](#expandable)
- `title` 必须是 ReactNode 且想保留原 CSS `disclosure-title-blink` 风格 → 自己写(目前没有该场景)
- 多级嵌套折叠 → 自己写;`DisclosureRow` 不管父子联动

**API**:

```tsx
<DisclosureRow
  title="思考"
  open={open}
  onOpenChange={setOpen}
  blinking={false}        // 仅 string title 生效;走 ShinyText 闪光
  chevron="always"        // 'always' | 'hover'。hover：收起时只有悬停这一行标题才显示，展开后常显；再收起且指针不在标题上时立刻消失
  disabled={false}        // 这一行不可展开：按钮禁用、不渲染 chevron（行尾不留空）、内容始终收起
  duration={200}          // 透传给内部 Expandable
>
  {children}
</DisclosureRow>
```

| 项 | 值 |
|---|---|
| header 字号 | `text-base`(14px,`@theme` 已覆盖 tailwind 默认) |
| header 文字色 | `text-fg-3`,hover → `text-fg-2` |
| header 间距 | `gap-1.5`(标题 ↔ chevron) |
| header 内边距 | `py-0.5` |
| chevron 槽 | `h-2.5 w-2.5`(10×10),内部 svg 强制 `h-2.5 w-2.5`。`hover` 隐藏时仍占位，标题不横移；`disabled` 时整块不渲染，行尾不留空 |
| chevron 显示 | 默认 `always`。`hover`：收起时 `opacity-0`，只有悬停这一行的标题才显示，不看焦点，也不跟着外层那组一起亮。`open` 后常显。再收起且指针不在标题上时立刻隐藏，不淡出 |
| chevron 旋转 | `transition-transform duration-100`,open=true 时 `rotate-90`。透明度不参与过渡 |
| 折叠动画 | 内部 `<Expandable duration={duration}/>`,200ms `ease-out` |
| `title` 类型 | `ReactNode`;string + `blinking` → `ShinyText`,否则原样渲染 |
| `blinking` | 不写业务文案(不要传入 `'思考中'` 等流式状态字符串);状态语义由调用方决定 |
| `disabled` | `boolean`,默认 `false`。为真时这一行不可展开：`<button>` 禁用(点不动)、不渲染 chevron(行尾不留空)、内容始终收起(即使外部 `open` 为 true)、`aria-expanded` 不写 |

**为什么不再用 `disclosure-title-blink`**:之前的实现是 CSS `@keyframes` 把标题 opacity 在 1 ↔ 0.35 之间切。问题:整行闪,不够"高级",且没法利用 `--fg-bright` 高亮色做扫光。改为 string title + `blinking` 时挂 `ShinyText`(`color=var(--fg-3)`,`shineColor=var(--fg-bright)`),视觉一致但更克制。

## ShinyText

单文件 `ui/ShinyText.tsx`,基于 `motion/react`(`useMotionValue` + `useAnimationFrame` + `useTransform`)。`linear-gradient` 扫光文字,`background-position` 在 `150%` ↔ `-50%` 之间循环。

**查阅时机**:做「加载中 / 流式 / 等待」的文字高亮(配合 `DisclosureRow.blinking`),或给 CTA / 标题加扫光效果。

**何时用**:

- 一行或单词标题,想要循环扫光强调
- 配合 `DisclosureRow.blinking` 做「思考中 / 生成中」状态
- 临时性提示文字(loading / ready)

**何时不用**:

- 整段文本作为标题反复出现(扫光会分散注意力) — 改用普通 `<span>` + `text-fg-bright`
- 多行文本(扫光只在单行内有效,且 `background-size: 200% auto` 不适合多行)
- 想要"加载中"的圆点循环闪烁 — 用 CSS `@keyframes` 自己写三个点
- 想做"文字渐入"一次性动画 → CSS `@keyframes` + `animation-fill-mode: forwards` 就够,别拉 motion

**API**:

```tsx
<ShinyText
  text="✨ Shiny Text Effect"
  speed={2}                    // 单程秒数,默认 2
  delay={0}                    // 单程结束到下次开始的停顿(秒),默认 0
  color="#b5b5b5"              // 主色,默认 #b5b5b5
  shineColor="#ffffff"         // 扫光高亮色,默认 #ffffff
  spread={120}                 // 渐变角度,默认 120deg
  direction="left"             // 'left' | 'right',默认 'left'
  yoyo={false}                 // 是否往返(默认只走一个方向)
  pauseOnHover={false}         // hover 时暂停
  disabled={false}             // 完全停动画但保留 DOM
/>
```

**实现要点**:

- `useAnimationFrame` 累加 `elapsed`,按 `speed + delay` 算单程进度,设给 `progress`(MotionValue)
- `useTransform(progress, p => \`${150 - p * 2}% center\`)` 把进度映射到 `background-position`
- `direction` 切换时:`useEffect` 重置 `elapsedRef` + `progress`,避免跳变
- `disabled=true` 时 `useAnimationFrame` 内直接 `return`,不再更新 progress,但 motion.span 与渐变保留 → DOM 静止

**与 token 的配合**:在 `DisclosureRow` 内使用时,`color` 直接传 CSS 变量字符串 (`var(--fg-3)` / `var(--fg-bright)`),让扫光跟随主题切换。其它用法建议沿用 token。

**踩坑备忘**:

- `motion/react` 是项目级依赖(`package.json` 已含 `motion`)。不要为单次使用新装库。
- 不要把 `ShinyText` 套在 flex / grid item 内但忘了 `inline-block` — wrapper 默认 `inline-block`,但若父容器是 `display: flex` 子项默认 `align-items: stretch`,文本 baseline 不稳。
- 单次使用不值得时:为「一个标题加扫光」装 motion + 写一个组件 → 投入产出不成比例,改用 CSS `@keyframes` 临时写在 `index.css`。

## FlipText

单文件 `ui/FlipText.tsx`。一行文字，`text` 变了时旧字向上移出、新字从下面进来，约 200ms。首次出现不播。`shimmer` 时当前行走 `ShinyText`。

**查阅时机**:同一行的状态文案要换成下一句，并且希望看起来是翻上去，而不是整行闪一下换字。

**何时用**:

- 一行状态在几个短文案之间切换
- 切换时要扫光，把 `shimmer` 打开

**何时不用**:

- 标题本身不该跟着内容变 — 辅文用 [`TrailText`](#trailtext)，标题留静态
- 整段正文进出 — 用 [`Expandable`](#expandable)
- 只想扫光、文字不变 — 用 [`ShinyText`](#shinytext)

**API**:

```tsx
<FlipText text={label} shimmer />
```

**踩坑备忘**:

- 不写业务词。文案由调用方传入。
- `AnimatePresence` 的 `initial={false}` 保证第一次挂上不从下面滑入。历史回放不要靠它补播。

## TitleRow

单文件 `ui/TitleRow.tsx`。一行标题加可选说明。可点时整行是按钮，热区占满行宽。常态标题 `text-fg-3`、说明 `text-fg-disabled`；hover 标题到 `text-fg`、说明到 `text-fg-3`，说明仍比标题暗一档。不可点时没有 hover。

**查阅时机**:要一行「标题 + 后面的说明」，整行可点或明确不可点，说明过长要省略。

**何时用**:

- 标题固定，后面跟文件名、行号或一句短说明
- 整行都是点击热区，hover 时标题和说明一起变亮，但两者仍能分开
- 流式时只要标题扫光，传 `shimmer`
- 这一行不该点，传 `disabled`（或不传 `onClick`）

**何时不用**:

- 要展开收起 → [`DisclosureRow`](#disclosurerow)
- 说明是不会随整行一起变色的小字计数 → [`TrailText`](#trailtext)
- 说明自己单独可点、还要拦住冒泡 → [`PathLink`](#pathlink)

**API**:

```tsx
<TitleRow
  title="查看文件"
  desc="index.ts L1-20"   // 可省。太长省略，标题不裁
  shimmer={false}         // 标题走 ShinyText，扫光不跟着 hover 再变色
  disabled={false}        // 不是按钮，点不动，hover 不变色
  onClick={() => {}}      // 不传也不可点
/>
```

| 项 | 值 |
|---|---|
| 行 | `w-full`，`whitespace-nowrap`，`py-0.5`，不换行 |
| 标题 | `text-base` `text-fg-3`，可点时 hover → `text-fg`，`shrink-0` |
| 说明 | `text-base` `text-fg-disabled`，可点时 hover → `text-fg-3`，`min-w-0 truncate` |
| 间距 | 标题和说明 `ml-2` |
| `shimmer` | 标题用 [`ShinyText`](#shinytext)，`color=var(--fg-3)`，`shineColor=var(--fg-bright)` |
| 不可点 | `disabled` 或没传 `onClick`：渲染 `div`，`cursor-default`，不加 hover 色 |

## TrailText

单文件 `ui/TrailText.tsx`。标题后面的辅文，`text-sm`、`text-fg-disabled`。`shimmer` 可选。

**查阅时机**:主标题旁边要挂一个更小、更淡的计数或说明。

**何时用**:

- 标题保持不变，旁边的数字或短说明会更新
- 标题后面挂一句短说明（工具行的「运行 + 描述」就是它）

**何时不用**:

- 辅文自己要向上翻 — 那是 [`FlipText`](#fliptext)
- 辅文是一整句说明 — 用普通正文，不要塞进标题行

**API**:

```tsx
<TrailText text="2 个工具" />
```

**踩坑**：`TrailText` 没有 `className`。要给它加宽度上限、省略号或换行，用外层 `span` 包（`inline-block min-w-0 max-w-[60%] truncate`），别改组件。

## PathLink

单文件 `ui/PathLink.tsx`。标题旁可点的短名（常见是文件 basename），`text-sm`、`text-fg-disabled`，hover 下划线并略提亮。

**查阅时机**:折叠行 / 工具标题旁要挂一个可点的文件名，且点它不能带动整行展开。

**何时用**:

- 文件名可点，后面再接真正的打开逻辑
- 嵌在 [`DisclosureRow`](#disclosurerow) 标题里，需要自己拦住冒泡

**何时不用**:

- 不可点的辅文 / 计数 → [`TrailText`](#trailtext)
- 普通导航链接、按钮 → [`Button`](#button) / 原生 `<a>`

**API**:

```tsx
<PathLink onClick={() => console.log(fullPath)}>{fileName}</PathLink>
```

| prop | 类型 | 说明 |
|---|---|---|
| `children` | `ReactNode` | 展示文案（通常是 basename） |
| `onClick` | `() => void` | 激活回调；组件内已 `stopPropagation` |
| `className` | `string` | 可选，落在宿主 `span` 上 |

渲染成 `span role="link" tabIndex={0}`，Enter / Space 也可激活。不要在它外面再包一层会抢点击的 button。

## SiteMark

单文件 `ui/SiteMark.tsx`。圆标只做两件事：加载传入的图片地址，加载失败或没有地址时换成首字圆。图片从哪来由调用方决定，组件不拼地址。

**查阅时机**:要画一个网站图标，或评估是否自己拼图片加载失败后的首字圆。

**何时用**:

- 只要一个圆标；站名可选
- 给 [`SiteIconRow`](#siteiconrow) / [`SourceChip`](#sourcechip) 当内部图元之外，业务也要单独摆一个

**何时不用**:

- 一排可重叠的图标 → [`SiteIconRow`](#siteiconrow)
- 段落后面「左圆图贴齐、右名称」的胶囊 → [`SourceChip`](#sourcechip)
- App 宫格 / 品牌底板 → [`AppIcon`](#appicon)

**API**:

```tsx
<SiteMark name="GitHub" src="https://github.com/favicon.ico" />
<SiteMark name="Pi" size="lg" color="#e11d48" src={null} />
<SiteMark name="GitHub" clickable aria-label="GitHub" onClick={() => {}} />
```

| prop | 类型 | 说明 |
|---|---|---|
| `src` | `string \| null` | 图片地址。空或加载失败时走首字圆 |
| `name` | `string` | 可选。失败态取首字，并参与默认色；不传显示 `?` |
| `size` | `'sm' \| 'md' \| 'lg' \| number` | 默认 `md`。16 / 20 / 24，或自定义像素。宽高写在根节点 `style` 上 |
| `color` | `string` | 可选。失败态圆底。不传则按 `name` 哈希进固定 6 色，无 `name` 用 `#3b82f6` |
| `clickable` | `boolean` | 可选。为 `true`，或传入 `onClick` 时根节点是 `button` |
| `className` | `string` | 可选，落在根节点 |
| `style` | `CSSProperties` | 可选，落在根节点，可盖过 `size` 的宽高 |
| 其余 | `button` 属性 | `id`、`title`、`aria-*`、`disabled`、`onClick`、`tabIndex` 等。非按钮时 `disabled` 不落到 DOM |

图片加载失败由组件内部切到首字圆，不要在外层再包一层 `onError`。默认色是组件内固定 hex，不走主题 token。`style` 写在 `size` 之后，用来改单次尺寸或圆角。

## SiteIconRow

单文件 `ui/SiteIconRow.tsx`，个数裁剪在 `ui/siteIconSlots.ts`。一排网站图标。默认单行重叠，靠后的圆盖在上面；鼠标悬停约 150ms 后沿横向散开，移出后再叠回去。散开时不展示名称。需要名字或链接时，给单个 `tooltip`。

**查阅时机**:搜索结果标题行要挂一批来源站图标，或判断该不该自己写叠图、散开和 `+N`。

**何时用**:

- 标题旁展示多个来源站，空间紧时先叠起来
- 超过 `max`，或单行放不下时，最后一个圆显示 `+N`
- 需要多行时用 `wrap`，一行放不下才换行
- 悬停 `+N` 要看剩余图标时打开 `overflowHover`
- 某一颗需要单独可点，或单独悬停说明

**何时不用**:

- 只要一个圆标 → [`SiteMark`](#sitemark)
- 段落后面「左圆图贴齐、右名称」的胶囊 → [`SourceChip`](#sourcechip)

**API**:

```tsx
<SiteIconRow
	size="md"
	max={4}
	sites={[
		{ name: 'Pi', url: 'https://pi.dev/', src: 'https://pi.dev/favicon.ico', tooltip: 'Pi', onClick: () => {} },
		{ name: 'GitHub', url: 'https://github.com/', src: null },
	]}
/>
<SiteIconRow sites={sites} wrap />
<SiteIconRow sites={sites} max={4} overflowHover />
```

| prop | 类型 | 说明 |
|---|---|---|
| `sites` | `SiteIcon[]` | 空数组时组件返回 `null`。见下表 |
| `size` | `'sm' \| 'md' \| 'lg' \| number` | 默认 `md`。传给每一颗 [`SiteMark`](#sitemark)，数字圆同一尺寸 |
| `max` | `number` | 可选。这一排最多几个圆，含末尾数字。超出时前面留 `max - 1` 个图标，最后一个圆是 `+N`。不传则全部展示。小于 1 视为不限制 |
| `wrap` | `boolean` | 默认 `false`。单行重叠，悬停散开；父级一行放不下时，末尾自动变成 `+N`，不必再传 `max`。为 `true` 时不重叠，根节点占满父级宽度，一行放不下才换到下一行，悬停不散开。两种都仍遵守 `max` |
| `overflowHover` | `boolean` | 默认 `false`。为 `true` 时，悬停 `+N` 用浮窗把没展示的图标铺开，浮窗内多行自动换行 |
| `className` | `string` | 可选，落在根节点 |
| `style` | `CSSProperties` | 可选，落在根节点 |

`SiteIcon`:

| 字段 | 类型 | 说明 |
|---|---|---|
| `name` | `string` | 失败态首字，也可作可点圆的 `aria-label` |
| `url` | `string` | 关联地址。组件不根据它去取图标 |
| `src` | `string \| null` | 图片地址，由调用方传入，再交给 [`SiteMark`](#sitemark)。`null` 直接走首字圆。要从页面地址取源站图标时，调用方自己用 `faviconUrl` 算出再传入 |
| `clickable` | `boolean` | 可选。为 `true`，或传入 `onClick` 时这一颗是按钮，点击 `stopPropagation` |
| `onClick` | `() => void` | 可选 |
| `tooltip` | `ReactNode` | 可选。有内容才包 [`Tooltip`](#tooltip)。空字符串不挂 |

散开由组件内部指针进入 / 离开管，不提供受控 API。触控不散开，避免点一下停在展开态。`prefers-reduced-motion` 时位移没有过渡。数字圆的底比表面灰一档。超过 99 显示 `99+`。`overflowHover` 的浮窗只放没排出来的那些，按间距铺开，不重叠。单行能放下几个圆，按父级剩余宽度算；父级变窄会重新收成 `+N`。

## SourceChip

单文件 `ui/SourceChip.tsx`。来源胶囊：左侧圆图贴齐整颗高度，右侧是名称。圆图走 [`SiteMark`](#sitemark)，图片地址由调用方传入。组件不根据页面地址去取图标。可点、tooltip、三档大小和自定义像素都由调用方决定。

**查阅时机**:Markdown 段落后要挂一个来源胶囊，或评估是否手写胶囊、图片和 Tooltip。

**何时用**:

- 正文里要标「这条来自哪个站」。图片地址自己准备好再传入；要从页面地址取源站图标时，调用方用 `faviconUrl` 算出 `src`
- 需要可点、或悬停说明时再打开对应能力

**何时不用**:

- 只要圆标 / 一排圆标 → [`SiteMark`](#sitemark) / [`SiteIconRow`](#siteiconrow)
- 标题旁不可点的辅文 → [`TrailText`](#trailtext)
- 文件名短链 → [`PathLink`](#pathlink)

**API**:

```tsx
<SourceChip name="Notes" src={null} />
<SourceChip
	name="Pi"
	src="https://pi.dev/favicon.ico"
	size="lg"
	tooltip="https://pi.dev/docs/latest"
	onClick={() => {
		console.log({ name: 'Pi', url: 'https://pi.dev/docs/latest' })
	}}
/>
<SourceChip name="自定义" src="https://github.com/favicon.ico" size={32} className="ring-1 ring-fg-3" />
```

| prop | 类型 | 说明 |
|---|---|---|
| `name` | `string` | 右侧文案。过长在 `max-w-[240px]` 内省略。也作为圆图失败时的首字 |
| `src` | `string \| null` | 图片地址，原样交给 [`SiteMark`](#sitemark)。空或加载失败时走首字圆。组件不拼地址 |
| `size` | `'sm' \| 'md' \| 'lg' \| number` | 默认 `md`。与 [`SiteMark`](#sitemark) 同档：16 / 20 / 24，或自定义像素。这个值同时是胶囊高度和左侧圆图直径 |
| `clickable` | `boolean` | 可选。为 `true`，或传入 `onClick` 时根节点是 `button`，点击 `stopPropagation`。否则是 `span`，没有指针和 hover 底 |
| `onClick` | `() => void` | 可选。打开链接留给调用方 |
| `tooltip` | `ReactNode` | 可选。有内容才包 [`Tooltip`](#tooltip)，默认出现在上方。空字符串不挂 |
| `className` | `string` | 可选，落在根节点 |
| `style` | `CSSProperties` | 可选，落在根节点，写在 `size` 的高度和字号之后，可盖过它们 |

左侧圆图没有外边距，直径等于胶囊高度，贴在左缘；名称和右缘之间留出按尺寸比例算的内边距。圆图本身不可点，点击落在胶囊上。静止底色是 `surface-hover`，比页面再灰一档；可点时悬停到 `surface-active`。圆图根节点背景透明，四角露出同一层底色。不要在外面再包一层会抢点击的 button。

## MarkdownView

目录 `ui/MarkdownView/`。`index.tsx` 是视图，封装 `streamdown` 与四个官方插件(`code` / `mermaid` / `math` / `cjk`)。`index.css` 是样式。行内扩展放 `plugins/`，一个扩展一个目录；`plugins/index.ts` 汇总 `remarkPlugins`、`allowedTags`、`components`。视图只消费这份汇总，不写某个扩展的节点。新扩展写在自己的目录里，再并进汇总。

`@source` 写在 `MarkdownView/index.css`(核心包 + 四个插件的 `dist/*.js`),由 `src/index.css` `@import` 进 Tailwind 入口;不要只在 TSX 里 import 这份 CSS,否则 `@source` 不生效。

**查阅时机**:渲染用户/agent 输出的 Markdown(静态或流式),或在已有纯文本组件上加 Markdown 支持。

**何时用**:

- 内容是 Markdown 字符串(回答、思考、说明、文档)
- 流式场景(`mode='streaming'`)让未闭合语法自动补全
- 项目风格的字体 / 颜色 / 代码块 / 标题字号需要统一

**何时不用**:

- 纯文本 + 逐字打字机 → [`TypewriterText`](#typewritertext)
- 想要扫光文字 → [`ShinyText`](#shinytext)
- 内容是用户原始输入(还没渲染)→ [`Editor`](#editor)
- 内容是 raw HTML 或自定义 DSL → 直接渲染,不要走 Markdown

**API**:

```tsx
<MarkdownView
  text={markdown}
  mode="static"               // 'static' | 'streaming',默认 'static'
  isAnimating={false}         // 流式进行中：禁用复制、代码块内跟底、并播 animated
  highlight={true}            // false 时不挂 code / mermaid，围栏当普通文本
  source={{                   // 行内来源的点击。不传则新标签打开
    openInNewTab: true,       // false 时在当前页打开
    onClick: ({ name, url }) => {}, // 传入后不再自动打开
  }}
  className="…"
/>
```

| 项 | 值 |
|---|---|
| `mode='static'` | 完整 Markdown,`parseIncompleteMarkdown=false` |
| `mode='streaming'` | 未闭合语法自动补全(`**` → `<strong>` 推迟闭合、` ``` ` → 临时占位),适合边渲染边收 |
| `isAnimating` | 父组件：这块正在流式，新到的字做透明度淡入。变为 false 后不再播，直接显示当前文本。挂载时已经有字则不打开这项 |
| `live` / `streaming` | 眼前流过的块用这组。`streaming` 时挂代码外壳、不算 Mermaid，并补未闭合语法；结束后仍走分块 DOM，再挂 Mermaid |
| `highlight` | 非 `live` 时的旧路径。默认 true。`isAnimating` 时不挂 code / mermaid |
| `animated` | `live && streaming && isAnimating` 时交给 streamdown：`fadeIn` / 200ms / `ease-out` / `sep: 'char'` / stagger 0。交给它的是前缀，不是已收到的全文。历史块不走这项 |
| `lineNumbers` | `true`(围栏代码块显示行号) |
| `controls` | 代码块复制开、下载关;mermaid 下载关,全屏/复制走官方默认 |
| `plugins` | `@streamdown/code`(Shiki)、`mermaid`、`math`(KaTeX,`$$` 定界)、`cjk` |
| 行内来源 | `plugins/source`。调用方从 `remark.ts` 用 `sourceDirective` 拼 [`remark-directive`](https://github.com/remarkjs/remark-directive) 的行内形式 `:source[名称]{url="https://..."}`。remark 把它换成 `source-chip`，节点在 `node.tsx`，画成 [`SourceChip`](#sourcechip) 的 `sm`（16px）：胶囊高度等于圆图直径，圆图贴左，名称在右；悬停文案是这条 URL。点击默认新标签打开，`source.openInNewTab={false}` 改为当前页；传入 `source.onClick` 后不再自动打开，由函数处理 `{ name, url }`。只认 `http(s)` 的 `source`；其它指令还原成字面量，避免 `:单词` 被吃掉 |
| `shikiTheme` | `['github-light', 'github-dark']`;html `color-scheme` 跟 `data-theme` 走 |
| `codeBlockMaxHeight` | `0`(关掉 streamdown 打在 body 上的高度,改由外壳 `max-height: 400px`,header 固定、content 滚动) |
| 视觉 | 见 `index.css`:行高 1.6、正文 `text-fg`、行内 code 圆角 4、`a` 用 `--info`、blockquote 左侧 2px `--border-hover`;代码块 / mermaid 外框 `--border`,header `--surface`,content `--app`。`className="markdown-view--dim"` 把正文、h1–h4、blockquote 改成 `color-mix(--fg-disabled 72%, --fg-3)`（思考块用，比 `--fg-disabled` 略亮，仍暗于标题 `--fg-3`） |

**踩坑备忘**:

- `parseIncompleteMarkdown` 在 `mode='streaming'` 时自动 true,不要手动开,会让 `mode='static'` 渲染坏掉。
- 公式只用 `$$`,不要开 `singleDollarTextMath`,避免和金额 `$` 冲突。
- 极长 Markdown(> 5k 字)会让 streamdown 同步解析阻塞主线程一次;若遇到,后续考虑 `requestIdleCallback` 切 chunk。
- 流式淡入跟着交给 `MarkdownView` 的那一拍全文走。streamdown 用 `sep: 'char'` 认出新后缀，`stagger: 0` 让这些新字同一时刻做透明度过渡。不要在视图里再按字素往前放；那样流结束后队列还会继续补。

## TypewriterText

单文件 `ui/TypewriterText.tsx`。rAF + `Intl.Segmenter` grapheme 增量逐字显示,文本到达目标后停帧。

**查阅时机**:做逐字打出效果(欢迎语、命令面板开场、纯文本回放),或评估是否替换为 MarkdownView。

**何时用**:

- 纯文本(无 Markdown)需要「字符级动画」
- 文本会持续追加,需要 grapheme 增量缓存
- 内容短(< 200 字),rAF 主循环开销可忽略

**何时不用**:

- 内容含 Markdown(打字机只看字符不看语法,未闭合会让渲染闪)→ [`MarkdownView`](#markdownview)
- 想要「光标闪烁」 — 自己加 CSS,`TypewriterText` 不管 cursor
- 长度 < 4 字,直接 `text-fg` 显示
- 想要「整段渐入」(不是逐字)→ CSS `@keyframes` + opacity

**API**:

```tsx
<TypewriterText
  text="…"
  playing={open && streaming}  // 是否在播
  charsPerSec={48}             // 默认 48
  onCaughtUp={() => { … }}     // 追上时回调
  className="…"
/>
```

**行为**:

- `playing=false` 时直接显示全文(不走动画)
- `playing=true` 时按 `charsPerSec` 累加,每帧切 grapheme,追到末尾停
- grapheme 缓存:相同前缀复用,避免每帧 `Intl.Segmenter` 重切整段
- `text` 变化时增量追加(若新文本是旧文本的前缀扩展,缓存续上)

## LoadingDots

目录 `ui/LoadingDots/`(`index.tsx` + `index.css`)。3 个 6×6 圆点循环动效,3 种变体共享一套组件,只换 keyframes。

**查阅时机**:需要「正在生成 / 思考中 / 流式等待」的轻量视觉占位时使用。

**何时用**:

- 流式回复 / agent 思考中,需要一个小动效提示「还在跑」
- 想跟随主题切换(亮/暗)而不是写死 Tailwind 色值
- 想在两档预设色(`muted` / `accent`)和自定义色之间自由切换

**何时不用**:

- 需要圆环 spinner / 进度条 / 骨架屏 → 另写专用组件
- 需要彩色 / 多状态(成功 / 错误)→ `LoadingDots` 只表示「进行中」单一状态
- 需要 9 / 16 点的「乱中有序」loading → [`DotMatrix`](#dotmatrix)
- 整片区域 > 30 px(`LoadingDots` 固定 6px 点,放大无意义)
- 对话列里表示「还在跑」→ 用活动行（「正在规划下一步行动」或当前块的标题），见 [`web-conversation.md`](web-conversation.md)。对话列不再放 `LoadingDots`

**API**:

```tsx
<LoadingDots
  variant="bounce"                  // 'bounce' | 'fade' | 'pulse',默认 'bounce'
  color="muted"                     // 预设 'muted' / 'accent',或其它任意 CSS 颜色字符串
  className="…"                     // 透传 wrapper
  label="生成中"                    // aria-label,默认 'Loading'
/>
```

| 项 | 值 |
|---|---|
| wrapper | `<span role="status" aria-label>` 内联,`display: inline-flex` |
| dot 尺寸 | 6×6 px(`pulse` 变体 7×7);圆角 50% |
| 间距 | `gap: 5px` |
| 颜色 | wrapper `color` 走 CSS 变量,dot `background: currentColor` 继承;预设色 → token,自定义 → 字面量 |
| 动效属性 | `transform` + `opacity` 等仅触发 GPU 合成层的属性 |
| `prefers-reduced-motion` | 自动 `animation: none; opacity: 1`(静态可见,不丢语义) |

**预设色**:

| `color` | 解析为 | 视觉 |
|---|---|---|
| `'muted'` (默认) | `var(--fg-3)` | 静默灰,通用场景 |
| `'accent'` | `var(--accent)` | 品牌绿,适合"在干活"的存在感 |
| 其它字符串 | 原样当 CSS 颜色 | 任意 hex / rgb / CSS 变量字符串,如 `"#ff0000"` / `"var(--info)"` |

**变体对比**:

| `variant` | 节奏 | 视觉 | 何时用 |
|---|---|---|---|
| `bounce`(默认) | translateY ±6px + opacity,1.4s 周期,stagger 0.16s | 上下跳动 | 经典 typing,最常用 |
| `fade` | 仅 opacity,1.2s 周期,stagger 0.2s | 涟漪渐变 | 最安静、不抢注意力 |
| `pulse` | scale 0.6→1 + opacity,1.2s 周期,stagger 0.15s | 缩放呼吸 | Material/Apple 风,信息感更强 |

**示例**:

```tsx
// 默认:bounce + 静默灰
<LoadingDots label="生成中" />

// 强调:bounce + 品牌绿(对应原 demo 的 4 号)
<LoadingDots variant="bounce" color="accent" />

// 安静:fade wave
<LoadingDots variant="fade" />

// 自定义颜色
<LoadingDots color="#5B9CF6" />
```

**实现要点**:

- 颜色走 wrapper 的 inline `style.color`,dot 用 `background: currentColor`,所以预设(`muted`/`accent`)和自定义字符串在同一渲染路径上,不需要为自定义颜色另写一套 DOM。
- keyframes 各变体独立命名(`loading-dots-bounce` / `-fade` / `-pulse`),用 wrapper 类名(`.loading-dots--{variant}`)作前缀作用域,避免污染其他组件。
- 三个 dot 通过 `nth-child` 配 `animation-delay` 形成错峰,不需要 JS。

**踩坑备忘**:

- 组件**不**自带背景框 / 圆角外壳;如果消费场景需要气泡外壳,自己在外层加 `<MessageSurface>` 或自定义容器,不要把外壳写进组件(会让别的场景被迫背样式)。
- `prefers-reduced-motion: reduce` 下 dot `animation: none; opacity: 1` —— 让无障碍用户也能看到一个稳定的指示,而不是空画面。
- 不要用 `LoadingDots` 替代 `DotMatrix`,反之亦然:前者是 3 点 typing / 后者是 9/16 点 chaos,语义和视觉都不同。
- 若以后要把 `LoadingDots` 套进 `<ShinyText>` / `<DotMatrix>` 等已经控动画的元素里,会出现动画引擎互相干扰(本项目目前没有这种用法,但记一笔)。

## DotMatrix

单文件 `ui/DotMatrix.tsx`。基于 `motion/react` 的 9 / 16 点阵 loading,每个点用独立 `animation-delay` 形成「乱中有序」的循环闪烁。`role="status"` + `aria-label`,`prefers-reduced-motion` 由调用方决定(`motion` 在 `reduce` 下自动停帧)。

**查阅时机**:在任何 loading / 生成中 / 流式等待场景需要一个轻量视觉占位时使用。

**何时用**:

- 整片区域 < 30 px(按钮内、列表项前缀、状态指示)
- 需要「一直在动、有节奏但不机械」的视觉
- 需要可调尺寸 / 栅格 / 点形 / 节奏算法

**何时不用**:

- 需要圆环 spinner / 进度条 / 骨架屏 → 另写专用组件
- 需要彩色 / 多状态(成功 / 错误) → `DotMatrix` 只有单一 loading 形态
- 尺寸 > 30 px:`DotMatrix` 设计上只覆盖小尺寸,放大后点会糊

**API**:

```tsx
<DotMatrix
  size="md"            // 'xs' 12 | 'sm' 16 | 'md' 20 | 'lg' 24,默认 md
  grid="3x3"           // '3x3' | '4x4',默认 3x3
  shape="rounded"      // 'round' 圆 | 'rounded' 圆角方,默认 rounded
  algorithm="chaotic"  // 'chaotic' 乱中有序 | 'rotation' 顺时针绕中心,默认 chaotic
  className="…"        // 透传
  label="Loading"      // aria-label
/>
```

**行为**:

- 9 / 16 个点(取决于 `grid`),背景色 `var(--fg-3)`,亮态 opacity 1,暗态 0.2
- `chaotic`:`delay[i] = (i × 173) mod 800` — 经典「乱中有序」,视觉上无明显轨迹
- `rotation`:每个点的 `delay` 由「极角(CW 从顶) + ±50ms 抖动」决定,整体呈顺时针脉冲,4×4 视觉最明显
- 周期 800ms,`easeInOut`,infinite loop

**踩坑**:

- 不要把 `DotMatrix` 套在 `motion/react` 已经控动画的元素里(例如 `ShinyText` 内) — 动画引擎冲突,闪烁不规则
- `aria-label` 默认「Loading」;若放进「正在生成 / 思考中」语境,调用方应覆盖为对应文案

## StatusDot

单文件 `ui/StatusDot.tsx`。6px 实心圆点,三种 kind 对应项目语义色:`success → var(--success)`、`failure → var(--error)`、`normal → var(--fg-3)`。`role="status"` + `aria-label`。

**查阅时机**:在会话/列表前缀需要「成功 / 失败 / 已读」单一指示时使用。

**何时用**:

- 列表项前缀位置需要一个小色点传达会话状态
- 想跟随主题切换(亮/暗模式)而不是写死 Tailwind 色值
- 状态语义是固定的几种(success / failure / normal / 后续扩展)

**何时不用**:

- 需要图标 / 多字符 / 复杂视觉(如带勾的圆) → 自己写 SVG 或另开组件
- 需要动画(进行中闪烁) → 用 [`DotMatrix`](#dotmatrix)
- 颜色超出 `--success` / `--error` / `--fg-3` 范围(自定义品牌色) → `StatusDot` 不接受自定义颜色,改用普通 `<span>` 内联 `bg-{color}`

**API**:

```tsx
<StatusDot
  kind="success"    // 'success' | 'failure' | 'normal'
  className="…"     // 透传
  label="…"         // aria-label,默认 = kind
/>
```

**行为**:

- 尺寸固定 6×6 px(Tailwind `h-1.5 w-1.5`),不接受尺寸 prop — 设计上就是会话前缀这个固定用法
- 颜色走 CSS 变量,跟随主题;调用方不可覆盖

**踩坑**:

- `kind` 改变只是换颜色,不会重新挂载节点 — 不要假设组件内部会因为 `kind` 切换做动画;需要过渡自己加 `transition-colors`
- 在亮色主题下 `--fg-3` 可能对比度不足,后续如发现可见性问题,要么换 token 要么允许 `kind` 加一个 `muted` 变体

## AppIcon

目录 `ui/AppIcon/`:`index.tsx` 是组件,`squirclePath.ts` 是轮廓 path 生成器(带同名测试)。iOS 风格的 App 图标底板:连续曲率 squircle 实色块,内部放一个字形。`icon` / `color` / `size` 三个都必填,没有内置图标,也不带默认颜色。

**查阅时机**:做应用宫格、启动页、关于页、扩展入口这类「一张 App 图标」的展示,或需要按品牌色出图标时。

**何时用**:

- 需要一张独立图标(单色底板 + 一个居中字形)
- 颜色、尺寸要按调用方变化(品牌色、宫格大小)

**何时不用**:

- 一段纯图标 + 文字的按钮 → [`Button`](#button) / [`IconButton`](#iconbutton)
- 一组要折射背后颜色的玻璃图标 → [`GlassIcons`](#glassicons)
- 可配置卡通角色头像 → [`Avatar`](#avatar)
- 需要渐变、描边、投影、多色叠加 → 这个组件只做纯色底板,别往里加层

**API**:

```tsx
<AppIcon size="md" color="#34C759" icon={<CheckIcon />} label="完成" />
<AppIcon size="lg" color="#007AFF" icon={<FileIcon />} />
```

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `icon` | `ReactNode` | — (必填) | 内部字形,组件不提供默认图标 |
| `color` | `string` | — (必填) | 底板颜色,任意 CSS 颜色 |
| `size` | `'sm' \| 'md' \| 'lg' \| number` | — (必填) | 预设名或像素数。预设最大 64px,需要更大直接传数字 |
| `label` | `string` | — | 可访问名。不传时 `aria-hidden`,按装饰图标处理 |
| `className` | `string` | — | 透传到外层 |

尺寸预设(`appIconSizes` 也导出了这张表):

| `size` | px |
|---|---|
| `sm` | 40 |
| `md` | 52 |
| `lg` | 64 |

**视觉与行为**:

- 轮廓是内联 SVG 的 `<path>`,不是 CSS 圆角。path 由 `ui/AppIcon/squirclePath.ts` 生成,算法移植自 [figma-squircle](https://github.com/phamfoo/figma-squircle)(MIT):按 Figma 的 iOS 预设取 corner smoothing 0.6、corner radius 22.37%,用 Bézier 拼出连续曲率转角。普通 `border-radius` 是圆弧 + 直线,曲率在切点突变,轮廓会更「硬」。
- path 只在模块加载时按 100×100 viewBox 算一次,靠 SVG 缩放到任意尺寸。
- 底板 SVG 绝对定位铺满外层;字形居中,被压到 `50% × 50%`,默认 `text-white`,所以 `currentColor` 的图标会自动变白。
- 无阴影、无边框、无悬停反馈,纯展示。

**踩坑**:

- `icon` / `color` / `size` 没有默认值,漏传 `size` 会在编译期报错(不要指望有任何默认尺寸)。
- 图标尺寸是硬约束,传进来的 svg 自带 `width/height` 也会被覆盖;想调整比例改组件里的 50%,不要在外面再包一层缩放。
- 圆角比例(22.37%)和 smoothing(0.6)写死在 `AppIcon` 里,没有暴露 prop;要调就改那两个常量,顺手同步文档。
- 图标颜色固定吃 `text-white`;要彩色字形就把颜色写进传入的 `icon` 本身,不要在 className 里和 `text-white` 抢。
- 这是展示组件,不处理点击;需要可点击时外面包 [`IconButton`](#iconbutton) 或按钮,并补 `label`。

## ColorSwatch

单文件 `ui/ColorSwatch.tsx`。一排环形色点选颜色:外圈描边 + 色环(默认空心)或实心圆,选中时贴边浅色高亮环。默认 7 色(与 `avatarPalettes` 主体色对齐),末尾可跟一个原生取色器。

**查阅时机**:头像 / 标签 / 主题色这类「从一小组色里挑一个」,或要接自定义 hex 时。

**何时用**:

- 需要一排可点的颜色预设
- 可能还要一个「自定义」入口打开系统取色器

**何时不用**:

- 选整套主题(侧栏 / 面板多色预览) → [`ThemeSelector`](#themeselector)
- 任意 CSS 颜色文本输入 → [`Input`](#input)

**API**:

```tsx
<ColorSwatch value={color} onChange={setColor} />
<ColorSwatch variant="solid" colors={['#ff3b30', '#34c759']} custom={false} size="lg" />
```

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `value` | `string` | — | 受控选中色,`#rrggbb` |
| `defaultValue` | `string` | 第一项预设 | 非受控初值 |
| `onChange` | `(color: string) => void` | — | 选中变化 |
| `colors` | `readonly string[]` | `DEFAULT_SWATCH_COLORS`(7 色) | 覆盖默认色板 |
| `custom` | `boolean` | `true` | 是否显示末尾取色器 |
| `variant` | `'hollow' \| 'solid'` | `'hollow'` | 空心色环 / 实心圆 |
| `size` | `'sm' \| 'md' \| 'lg' \| number` | `'md'` | 外径预设或像素 |
| `disabled` | `boolean` | — | 整组禁用 |
| `className` | `string` | — | 根节点 |
| `style` | `CSSProperties` | — | 根节点 |
| `itemClassName` | `string` | — | 每个色点按钮 |
| `aria-label` | `string` | `'颜色'` | radiogroup 名 |

尺寸预设(`colorSwatchSizes` 也导出了):

| `size` | px |
|---|---|
| `sm` | 24 |
| `md` | 28 |
| `lg` | 32 |

**视觉与行为**:

- `hollow`(默认):外框描边 + 色环。色盘直径为外径 50%、中心孔约为色盘 43%(对齐 Avatar 色板 body/face 比例)。`solid`:外框描边 + 同径实心色圆。
- 选中时不外扩光环,只把外圈 `border` 换成 `border-fg-2`(与未选同径)。
- `custom` 开启时,当前值不在预设里则取色器格子显示该色并处于选中态;未选自定义时显示圆锥渐变。
- `role="radiogroup"` / `radio`,方向键与 Home / End 移动焦点并选中。
- 颜色比较前会规范成小写 `#rrggbb`;非法 hex 不会被写入。

**踩坑**:

- 只接受 6 位 hex。带 alpha 或 `rgb()` 不会生效。
- 取色器依赖系统原生 `input[type=color]`,外观因平台而异;触发按钮的样式由组件控制。
- 多色「色板」(body + face)不是这个组件的职责;头像整套色仍用 `avatarPalettes`。


## Avatar

目录 `ui/Avatar/`:`index.tsx` 是 React 壳,`config.ts` / `geometry.ts` / `renderer.ts` 从 playground `#avatar4`(纯 SVG 卡通头像)抽出。可配置形状、表情、五官尺寸、颜色、轮廓和循环动画。不引入 WebGL / CDN。v1 不做拖拽倾斜和滚轮缩放(那些仍留在 playground)。

**查阅时机**:做用户 / Agent 头像、欢迎页伙伴、设置页预览,或要把 `#avatar4` 配置搬进 `app/web` 时。

**何时用**:

- 需要一张会眨眼 / 呼吸的卡通头像,而不是照片或字母圆标
- 形状、表情、色板要按调用方切换,配置可序列化成 JSON

**何时不用**:

- 网站 favicon / 来源圆标 → [`SiteMark`](#sitemark)
- App 宫格 / 品牌底板 → [`AppIcon`](#appicon)
- 需要真实 3D 侧面 / 拖拽倾斜 → playground `#avatar3`(Three.js),不要往这个组件里加 WebGL

**API**:

```tsx
<Avatar size="md" shape="circle" expression="happy" colors={avatarPalettes[0].colors} label="助手" />
<Avatar size={64} shape="blob" faceSize="middle" outline={{ enabled: true, width: 0.05 }} />
```

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `size` | `'sm' \| 'md' \| 'lg' \| number` | `'md'` | 预设名或像素数 |
| `shape` | `'circle' \| 'blob' \| 'roundedSquare'` | `'circle'` | 主体轮廓 |
| `expression` | `'neutral' \| 'happy' \| …` | `'neutral'` | 八种表情之一 |
| `faceSize` | `'small' \| 'middle' \| 'large'` | `'small'` | 五官尺寸档 |
| `colors` | `{ body, face, outline, background? }` | 经典色板;`background` 省略为透明 | 只接受 `#rrggbb` |
| `outline` | `{ enabled?, width? }` | `{ enabled: false, width: 0.05 }` | 轮廓开关与粗细 |
| `animation` | `{ loop?, speed?, paused? }` | `{ loop: true, speed: 1, paused: false }` | 循环动画 |
| `label` | `string` | — | 可访问名。不传时 `aria-hidden` |
| `className` | `string` | — | 透传到外层 |

尺寸预设(`avatarSizes` 也导出了这张表):

| `size` | px |
|---|---|
| `sm` | 32 |
| `md` | 40 |
| `lg` | 52 |

另导出 `avatarPalettes`(七套预设色)、`DEFAULT_CONFIG`、`SHAPES` / `EXPRESSIONS` / `ANIMATIONS`、`colorsFromBody(body)`(把 ColorSwatch 的 body hex 映射成整套 `AvatarColors`)。挑主体色用 [`ColorSwatch`](#colorswatch)(默认色与 `avatarPalettes[].colors.body` 对齐),再交给 `colorsFromBody`。

**视觉与行为**:

- 纯 SVG:`body` + 右下背光月牙(`fill-rule="evenodd"`) + 三块五官粗曲线。viewBox 固定 `-1 -1 2 2`(身体半径 1,贴满外框),靠外框像素缩放。弹跳等动画超出半径时由 SVG 视口裁切。
- `background` 默认透明,方便嵌进 Sidebar / Composer;需要底色时显式传入 `colors.background`,或在外层铺色。
- 页面隐藏时停 rAF;卸载 `dispose`。`prefers-reduced-motion: reduce` 时停循环,只画静态表情。
- 数据层与 playground `#avatar4` 对齐;改表情 / 形状 / 动画时两边要一起改。

**踩坑**:

- 颜色只吃 `#rrggbb`,非法值会被 `setConfig` 忽略。
- 多实例各自有 `clipPath` id,不要手改 SVG 内部结构。
- 这是展示组件,不处理点击;需要可点时外包按钮并补 `label`。

## GlassIcons

单文件 `ui/GlassIcons.tsx`。液态玻璃图标组:玻璃折射背后的颜色,底板由 WebGL 着色器画,玻璃层和字形走 DOM。移植自 [react-bits](https://reactbits.dev/components/glass-icons)(MIT),颜色改成走项目 token。

**查阅时机**:做应用宫格 / dock / 社交链接这类「一排浮在彩色背景上、会透出背后颜色的图标」,或评估要不要液态玻璃风格。

**何时用**:

- 一组图标要浮在彩色背景上,并透出背后的颜色
- 想让玻璃随指针移动产生视差和高光

**何时不用**:

- 普通图标按钮 → [`IconButton`](#iconbutton)
- 只要磨砂、不要折射 → [`MessageSurface`](#messagesurface) 加 `backdrop-blur` 就够
- 一长串列表里的操作按钮 → 每帧一次 WebGL 绘制 + 每个图标一次 DOM 变换,几十个会明显掉帧

**API**:

```tsx
<GlassIcons
  items={[{ icon: <BlocksIcon />, label: '模块', color: 'blue' }]}
  size="md"
  plate="tilt"
  hover="press"
  labels="hover"
/>
```

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `items` | `GlassIconsItem[]` | `[]` | 每项一个图标 |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | 三档尺寸。间距和标签字号跟着档位一起缩放 |
| `gap` | `number` | 按 `size` 档位 | 图标间距。`labels='always'` 时行距额外加一档给标签留位 |
| `columns` | `number` | `3` | 每行几个,只决定容器最大宽度,不强制换行 |
| `roundness` | `number` | `0.6` | 0 方形 → 1 圆形 |
| `refraction` | `number` | `0.8` | 折射强度,0–1.5 |
| `bevel` | `number` | `0.6` | 边缘倒角宽度占边长的比例 |
| `dispersion` | `number` | `0` | 色散(边缘红蓝分离)强度,0–1 |
| `frost` | `number` | `0.2` | 磨砂模糊 |
| `shine` | `number` | `0.85` | 高光强度 |
| `tint` | `string` | `'#dfdfdf'` | 玻璃染色色 |
| `tintOpacity` | `number` | `0.2` | 染色透明度 |
| `iconColor` | `string` | `var(--fg-bright)` | 字形颜色 |
| `plate` | `'tilt' \| 'offset' \| 'none'` | `'tilt'` | 玻璃后面的彩色底板。`none` = 纯玻璃,改走 SVG 位移滤镜 |
| `tilt` | `number` | `30` | `tilt` 底板的旋转角(deg) |
| `spread` | `number` | `0.5` | `offset` 底板与玻璃的错位量 |
| `hover` | `'lift' \| 'float' \| 'press' \| 'none'` | `'press'` | 悬停动作:`lift` 抬起、`float` 浮起、`press` 按下缩放 |
| `parallax` | `number` | `1` | 指针视差强度,0–1 |
| `labels` | `'hover' \| 'always' \| 'none'` | `'hover'` | 文字标签 |
| `intro` | `boolean` | `true` | 进入视口时逐个淡入,每个间隔 70ms |
| `className` | `string` | — | 透传到外层 |
| `style` | `CSSProperties` | — | 透传到外层,可覆盖 `--glass-icons-*` 变量 |

`GlassIconsItem`:`icon`(必填,`ReactNode`)、`label`、`color`、`href`、`target`、`onClick`、`id`、`className`。`label` 既是显示的标签也是无障碍名称,别省。`color` 可以写 `GLASS_ICONS_GRADIENTS` 里的名字(`blue` / `purple` / `pink` / …),也可以直接写一段 CSS 渐变。

**视觉 / 行为**:

| 项 | 值 |
|---|---|
| 颜色 | 标签 `--fg-2`,字形 `--fg-bright`,跟随 app 主题 |
| 三档尺寸 | `sm` 56px / `md` 82px / `lg` 112px。间距按 0.8 倍边长走,标签字号 11 / 13 / 14px |
| 玻璃 | `backdrop-filter: blur(4px) saturate(1.4)`(frost=0.2),叠一层 `--glass-icons-tint` |
| 底板 | WebGL 画的渐变块:`tilt` 旋转偏移、`offset` 平移 |
| `plate='none'` | 改用 SVG `feDisplacementMap` 位移滤镜折射,需要浏览器支持 `backdrop-filter: url(#id)` |
| 无 WebGL | 退回 DOM:底板用渐变 span,高光 / 暗部用启动时生成的贴图 |
| 悬停 | 指针位置驱动光源方向和视差;`press` 模式按下时缩小 8% |
| 无障碍 | 每项是 `<button>` 或 `<a>`,`aria-label` 取 `label`;键盘 focus 也会触发悬停态 |

**踩坑备忘**:

- 上游 react-bits 版本自带 `theme` prop(一套自己的深浅色)。这里去掉,颜色直接走项目 token,跟着 app 的 `data-theme` 走。
- `plate='none'` 的纯玻璃在 Safari / Firefox 上拿不到 `backdrop-filter: url()`,会退化成普通模糊,不是 bug。
- `labels='always'` 时行距按档位额外加 22 / 26 / 30px;`labels='hover'` 时标签浮在图标下方 10px,容器高度别留太紧。
- WebGL 上下文只在首次挂载时创建。图标增删会重画但不重建上下文;卸载时释放。
- `prefers-reduced-motion` 下直接落到最终状态,不播入场和悬停动画。

## MessageSurface

目录 `ui/MessageSurface/`(`index.tsx` + `index.css`)。轻量卡片外壳,无角色词。

**查阅时机**:加新「消息 / 卡片」容器,判断「要不要外壳 / 要哪种样式」。

**何时用**:

- 一段内容(用户消息、agent 块、设置卡片)需要卡片化(背景 + 边框 + 圆角 + padding)
- 不想在多处重复写 `bg-surface rounded-md border` 类

**何时不用**:

- 不需要边框背景的轻量容器 — 改用普通 `<div>` + 必要的 padding/margin
- 想分 user / assistant 两种样式 — 不要把语义放在 Surface,放消费方(`UserMessage` / `AssistantMessage`)控制对齐与背景

**API**:

```tsx
<MessageSurface className="…">
  {children}
</MessageSurface>
```

| 项 | 值 |
|---|---|
| 圆角 | 10px(`rounded-lg` 等价) |
| 边框 | `1px solid var(--border)` |
| 背景 | `#1E1E1E`(比 `--app` 亮 9 阶,比 `--surface` 深) |
| 内边距 | `12px` |
| 文字色 | `text-fg`(14px,`text-base`) |

## DashRail

单文件 `ui/DashRail.tsx`。一列等距短横，左对齐。整列都可点：点击时取离指针更近的一条，只有这次点击才换当前项。当前项的亮色不跟鼠标走。指针在列上滑动时，离指针中心越近的线越长，正中那条明显向右拉长；说明跟这条走，不跟当前项走。说明由调用方传入，组件不认识消息、文件或会话。

**查阅时机**:要一条可点的短横轨(例如以后贴在对话左侧，用来切到某一条)，或判断该用短横、短提示还是菜单。

**何时用**:

- 有一组并列项，每项在界面上只占一条短横
- 需要在整列里点最近的一条，靠近时再看一块说明

**何时不用**:

- 一句悬停说明 → [`Tooltip`](#tooltip)
- 贴着按钮的菜单或自定义浮层 → [`Popover`](#popover)
- 短横要按滚动位置拉开距离 → 自己算位置；这里项与项等距

**API**:

```tsx
<DashRail
  items={[
    { id: 'a', label: '第一条', preview: <p>说明</p> },
    { id: 'b' },
  ]}
  activeId={activeId}             // 传入即受控；不传走内部 state
  defaultActiveId="a"             // 仅非受控的初始项
  onSelect={setActiveId}
  ariaLabel="列表"                // 默认「列表」
/>
```

`items[].preview` 是右侧说明。`null` / `undefined` / `false` / `''` 时没有浮层，靠近时仍会凸出，点击仍会选中。`label` 是按钮的无障碍名称，不传则用从 1 开始的序号。

点击：受控时只调用 `onSelect`；非受控时内部记下当前 id，并同样调用 `onSelect`。点在两条之间时，选离点击位置更近的那条。

**视觉**:

| 项 | 值 |
|---|---|
| 排列 | 纵向、左对齐。每条热区 `h-3`，整列宽 `w-10`，列内空白也算命中 |
| 线条 | 高 `2px`（`h-0.5`），左端对齐，向右变长 |
| 静止 | `w-2.5`，`bg-fg-disabled`。当前项同样是这个长度，但是 `bg-fg-bright`，指针挪开也不换 |
| 指针滑动 | 按离每条线中心的距离拉长，原点在左。正中约 `scaleX(2.7)` 且变亮，旁边一条略长。200ms 过渡。离开后长度收回，当前项仍亮 |
| 说明卡 | 跟指针正中那条走，不是跟当前项。[`Popover`](#popover) 受控打开，`placement="right"`，宽 280，内容区 `p-3`。划过时约 80ms 才换卡 |
| 卡片排版 | 由 `preview` 自己负责 |

**踩坑备忘**:

- 浮层定位和翻转走 Popover，打开与否由最近的一条决定。指针离开列之后约 160ms 才收，方便移进卡片。
- `activeId` 传了(含空字符串)就是受控。想「没有当前项」就不要传 `activeId`，或传一个不在 `items` 里的 id。

## Editor

目录 `ui/Editor/`(schema / keymap / serialize / placeholder / 样式),对外只从 `ui/Editor` 导出 `Editor`、`EditorProps`、`EditorHandle`。业务无关,不引用 Conversation / store。

**查阅时机**:做新的「输入框 / 表单字段」(多行、富文本、键位定制),或评估是否替换为 `<textarea>`。

**何时用**:

- 多行智能输入(自动高度、Shift-Enter 换行、Enter 提交)
- 需要 IME 友好(中文 / 日文输入法组合过程不打断)
- 需要 history(撤销 / 重做)
- 需要键位定制

**何时不用**:

- 单纯多行输入(用 `<textarea>`);表单字段(过重)
- 单行 input(用 `<input>`)
- 富文本(Markdown / 加粗 / 列表)— 当前 schema 只 paragraph + text,不支持加粗等

**API**:

```tsx
<Editor
  ref={editorRef}
  placeholder="…"
  disabled={false}
  autoFocus={false}
  onChange={(text) => { /* 纯文本,段落间 \\n */ }}
  onSubmit={(text) => { /* Enter;空白不回调;调用方自行 clear */ }}
/>

// EditorHandle: focus() / clear() / getText()
```

**行为**:

- Schema:`doc → paragraph+ → text*`(自写,不用 `prosemirror-schema-basic`)
- Keymap:spread `baseKeymap`,把原 `Enter`(换段)挂到 `Shift-Enter`;`Enter` 调 `onSubmit` 并 `return true`
- 高度:内容盒 `min-height: 22.5px`(1 行 = 15px × 1.5)、`max-height: 225px`(10 行),超出 `overflow-y: auto`;段落 `margin: 0`。挂载节点带 `pm-min-2` 时最小高度 45px(两行);对话空态居中用这个,见 [`docs/web.md`](web.md) 的 Conversation
- 字号:15px(仅编辑器内容盒,不改全局 `text-base`)
- 滚动条:溢出后 thumb 常显(色 `--border-hover`),不依赖 hover 才显形;未溢出不占位
- 非受控:mount 时建 `EditorView`,不每 render 重建;提交后是否清空由调用方 `ref.clear()`

对话输入外壳(领域组件,在 `components/Composer.tsx`)见 [`docs/web.md` §Composer](web.md#composer)。

## MonacoEditor

目录 `ui/MonacoEditor/`(`index.tsx` + `env.ts` + `themes/`)。封装 `monaco-editor` + `@monaco-editor/react`,业务无关。Vite worker 走包 `exports`:`monaco-editor/editor/editor.worker.js?worker` 等。语法高亮走 `@shikijs/monaco` + `shiki` 的 `createHighlighter`(主题/语言用 bundled 名字)。当前默认主题 `aurora-x`,在 `themes/index.ts` 登记。加主题时在该数组追加名字。编辑器/gutter/minimap 背景覆盖为 `--app`(与扩展区一致)。主题没写 `editor.foreground` 时用 Shiki 的默认前景 `fg`(aurora-x 是 `#bbbbbb`),没单独上色的正文不再掉成黑色。对比度低于 7 的 token 前景(注释、半透明黑、灰)往白色抬到刚好 7,已经够亮的关键字色不动。行号前景与当前行行号用同一色,并走同一道对比度。右侧 minimap 默认开(`side: 'right'`,滑块 `mouseover` 才显)。关闭了 Monaco 语义高亮,避免盖住 Shiki token 色。`wordWrap` 为 `off`,长行不折行,横向滚动条 8px。

**查阅时机**:展示或编辑代码/文本文件,或准备在业务里直接接 Monaco。

**何时用**:

- 文本/代码的只读预览或可编辑缓冲区
- 需要语言高亮(`language` 传 Monaco languageId)

**何时不用**:

- 对话区 Markdown 渲染 → [`MarkdownView`](#markdownview)
- 对话输入 → [`Editor`](#editor)
- 非文本(图片等) → 不要塞进 Monaco,由调用方换 viewer

**API**:

```tsx
<MonacoEditor
  value={text}
  language="typescript"
  path="src/foo.ts"   // 可选,多模型区分
  readOnly={true}     // 默认 true
  onChange={setText}  // 可选；不传则只展示
  className="h-full min-h-0 w-full"
/>
```

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `value` | `string` | — | 文档内容 |
| `language` | `string` | `'plaintext'` | Monaco languageId |
| `path` | `string` | — | 多模型 key |
| `readOnly` | `boolean` | `true` | 只读;同时开 `domReadOnly` |
| `onChange` | `(value: string) => void` | — | 文档变成这串全文时调用。不传则不接编辑 |
| `className` | `string` | 铺满父级 | 外层容器 |

文件插件通过 `fileKinds.viewer === 'monaco'` 消费本组件,不在插件内再配一份 Monaco。

## DiffView

目录 `ui/DiffView/`(`index.tsx` + `theme.ts` + `header.ts`)。封装 `@pierre/diffs`(React 入口 `@pierre/diffs/react`),和 `MonacoEditor` 一个套路:第三方库只在组件里出现,业务侧不直接 import。底层还是 shiki,主题和 `MarkdownView` 的代码块同一套(`github-light` / `github-dark`)。

**查阅时机**:要展示改动内容、对比两个版本、或者显示一份带行号的代码,又要行号槽、增删标记、增删行底色、行内词级高亮的时候。

**何时用**:

- 展示 unified patch(`git diff`、`diff -u`、工具产出的 patch)
- 展示同一文件的两个版本(旧版 / 新版),任一侧可以没有
- 展示一份代码,不标 `+/-`(新建的文件、写进去的全文)

**何时不用**:

- 只是想在 Markdown 里贴一段代码 → [`MarkdownView`](#markdownview)
- 要能改内容、能跳转、能搜索 → [`MonacoEditor`](#monacoeditor)
- 只是想要几行纯文本 → 直接 `<pre>`,别开一整套 diff 渲染

**API**:

```tsx
<DiffView
  source={{ kind: 'patch', patch }}
  headerIcon={<FileTsIcon />}
  className="overflow-hidden rounded-lg border border-border"
/>
```

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `source` | `DiffSource` | — | 三选一,见下 |
| `options` | `DiffViewOptions` | 见下表 | 布局和显示开关;不传时用项目默认 |
| `headerIcon` | `ReactNode` | — | 文件头左侧图标。**优先传**文件类型图标;传了就替掉库自带的改动类型图标 |
| `className` | `string` | — | 落在宿主元素上(圆角、边框走这个) |
| `style` | `CSSProperties` | — | 同上 |

`DiffSource`:

| kind | 字段 | 说明 |
|---|---|---|
| `patch` | `patch: string` | 标准 unified patch 文本。`git diff`(带 `diff --git` 头)和 `diff -u` 都吃 |
| `versions` | `old` / `new`:`{ name, contents }` 或 `null` | 同一文件的两个版本。`null` 表示那边不存在(新增 / 删除) |
| `file` | `name`、`contents` | 单份文件,不标 `+/-`。`name` 决定高亮语言 |

`DiffViewOptions`(组件内 `DEFAULT_OPTIONS` 合并;调用方可覆盖)。库本身默认布局是分栏(`split`),项目改成堆叠:

| 字段 | 取值 | 默认 | 说明 |
|---|---|---|---|
| `diffStyle` | `'unified' \| 'split'` | `'unified'` | 堆叠还是左右分栏 |
| `diffIndicators` | `'bars' \| 'classic' \| 'none'` | `'bars'` | 增删标记:色调 / `+` `-` 字符 / 不要 |
| `disableBackground` | `boolean` | `false` | 关掉增删行铺底色 |
| `disableLineNumbers` | `boolean` | `false` | 关掉行号 |
| `disableFileHeader` | `boolean` | `false` | 关掉文件头(文件名 + 增删统计) |
| `hunkSeparators` | `'line-info' \| 'line-info-basic' \| 'metadata' \| 'simple'` | `'line-info'` | 未改动块之间的分隔样式 |
| `lineDiffType` | `'word-alt' \| 'word-line' \| 'word' \| 'char' \| 'none'` | `'word-alt'` | 改动行内部的高亮粒度 |
| `overflow` | `'scroll' \| 'wrap'` | `'scroll'` | 长行横向滚动还是折行 |
| `collapsedContextThreshold` | `number` | 库默认 | 未改动块小于等于这个行数时不折叠 |
| `expansionLineCount` | `number` | 库默认 | 每次展开露出多少行 |
| `expandUnchanged` | `boolean` | `false` | 未改动块始终展开 |
| `unsafeCSS` | `string` | — | 额外 CSS，注入 Shadow DOM 的 unsafe 层(优先级最高) |

主题:跟着 `document.documentElement[data-theme]` 走(`useThemeType`,默认暗色)。颜色映射在 `theme.ts` 的 `diffThemeVars`:底色 `--app`、文字 `--fg`、增删色 `--success` / `--error`,通过宿主元素的 inline style 传进去 —— 库的 CSS 变量会继承进 Shadow DOM,inline 能盖住库 `:host` 里写死的值。

文件头那一行(`src/plaza/mock.ts` + `-2 +3`)按项目的样子调过,在 `header.ts`:

- 和下面内容之间有分割线(`--border`),左右正好接上卡片边框;分割线和代码之间留 6px,别贴着。
- 头部高度收到 38px、左右留白 12px(库默认 44px / 16px),跟项目里 `PaneHeader` 一致。
- `-2 +3` 紧跟路径,不在最右边;路径过长自动省略(库自带 `direction: rtl` 的省略技巧,省略号落在路径左边,保留尾部),统计始终完整。
- 统计我们自己画(`ui/DiffView/index.tsx` 的 `diffCounts`),减号用 U+2212 而不是连字符:连字符比加号的横杠窄一截,`-2 +3` 看着像不在一条线上;藏掉库自带的两个计数 span。
- **优先传** `headerIcon`(文件类型图标);传了就用它当左边的图标,库自带的改动类型图标(圆点)藏掉;不传就还是库那个(能看出 new / changed / deleted)。

折叠起来的未改动块那一行("N unmodified lines")用库自己的展开按钮：只有 diff 能真的展开时它才给按钮 —— 从**两份完整文件**算出来的 diff(`isPartial: false`)会给，从 **patch 文本**解析出来的(`isPartial: true`)没有，因为库里只有 patch 里出现的那几行、藏起来的行它不知道。按钮形态也分三种：折叠段在最前只给向下箭头、在最后只给向上箭头、在中间给上下两个。我们不自己加图标。

要改样式走 `options.unsafeCSS`(组件会把它和自己的 unsafe CSS 拼在一起)。

**坑**:

- 库渲染在 Shadow DOM 里,Tailwind 类进不去;要改样式走 `--diffs-*` 变量或 `unsafeCSS`。
- 文件头那行的统计位置、分割线、外部图标都是我们用 CSS 改的(库不支持换这行的内容,只给了 `renderHeaderPrefix` / `renderHeaderMetadata` 这种往里塞东西的 slot);库默认把统计放在最右边。
- 库吃的是**标准 unified patch**。带行号前缀的展示型 diff(pi 那种 `+190 xxx`)喂不进去,先转成 unified patch。
- unified patch 里空上下文行是一个空格。写在模板字符串里容易被格式化工具吃掉,照 `uidoc/DiffView.tsx` 用数组 `join('\n')`。
- 体积:`@pierre/diffs` 进包约 387 kB(gzip 101 kB),不含 shiki(项目已有)。`/ui` 演示页只在 dev 构建里,当前生产包还没带它。

## PaneHeader

单文件 `ui/PaneHeader.tsx`。子面板顶栏:固定高度 38px,底部分割线,左右 slot。

**查阅时机**:给扩展插件 / 子面板加顶栏,或准备手写 `h-[38px] + border-b`。

**何时用**:

- 一块面板需要固定顶栏(左标题或操作、右 icon)
- 想让高度和底部分割线跟其他插件一致

**何时不用**:

- 壳层 tab 条 → 仍用 `ExtensionTabBar`,不要套 `PaneHeader`
- 需要标题 + chevron 折叠整块内容 → [`DisclosureRow`](#disclosurerow)
- 只要分割线、不要 38px 顶栏 → 裸 `border-b`

**API**:

```tsx
<PaneHeader left={…} right={…} className="…" />
```

| prop | 类型 | 说明 |
|---|---|---|
| `left` | `ReactNode` | 左侧 slot,可空 |
| `right` | `ReactNode` | 右侧 slot,可空 |
| `className` | `string` | 透传到外层 |

**视觉**:`h-[38px] shrink-0 items-center`,`border-b border-border`,`pl-2 pr-3`(右侧与壳层 `ExtensionShellHeader` 的 `pr-3` 对齐);左右用 `justify-between`。

## Button

单文件 `ui/Button.tsx`。带可见文字的按钮。变体管底和边,色调管颜色,圆角随尺寸变。

**查阅时机**:加文字按钮(对话框确认 / 取消、整行操作、带图标的动作),或评估是否手写 `<button>` 的实底 / 描边 / 幽灵 / 纯文字样式。

**何时用**:

- 按钮上有可见文字,可能再带前或后图标
- 要统一高度、圆角、hover、禁用
- 要占满当前行(`block`)

**何时不用**:

- 只显示一个图标 → [`IconButton`](#iconbutton)
- 列表行、Tab、开关、选择器触发器、输入框内的清空 / 搜索图标 → 各用对应组件,不要套 Button
- 需要 accent / error 等彩色档 → 先不要加色调;一次性换色用 `className`

**API**: `forwardRef`。`type` 默认 `button`。`className` 最后合并,可压过默认样式。`disabled` 降透明并禁交互。`loading` 同样不能点,但不降透明,避免转圈变淡。原生 `prefix`(字符串)让给前面的图标。其余原生属性透传。

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `variant` | `solid \| outline \| ghost \| text` | `solid` | 实底 / 描边 / 无底 / 纯文字 |
| `size` | `sm \| md \| lg` | `md` | 高 24 / 30 / 36px,圆角 6 / 8 / 10px。同一档里文字、前后图标、转圈同为 12 / 14 / 16px |
| `tone` | `neutral \| inverse` | `neutral` | `neutral` 走 surface / fg 灰阶。`inverse` 是浅色按钮:`bg-fg text-app`,与主题一起翻转 |
| `block` | `boolean` | `false` | `w-full`,内容保持居中 |
| `prefix` | `ReactNode` | — | 文字前的图标。空则不渲染 |
| `suffix` | `ReactNode` | — | 文字后的图标。空则不渲染 |
| `loading` | `boolean` | `false` | 在 `prefix` 前展开 [`Spinner`](#spinner)。为真时按钮 `disabled`,不响应点击 |
| `loadingIcon` | `ReactNode` | `Spinner` | 换掉默认转圈。只在 `loading` 时看得见 |

图标、文字、`suffix` 包在一组里,组内间距与原来的 `gap` 相同。转圈在这一组外面,空闲时宽度是 0,不占 `gap`,文字保持居中。`loading` 变为真时,这一格用 200ms 从 0 宽过渡到图标宽,间距放在格子内部,按钮变宽时整组仍居中。

`neutral` + `solid` 为 `bg-surface`,hover `surface-hover`,按下 `surface-active`。`outline` 为透明底 + `border-border`。`ghost` 无底无边,hover 铺 `surface-hover`。`text` 无底无边,静止 `text-fg-2`,hover 只升到 `text-fg-bright`,不铺背景。`inverse` 的描边和幽灵 hover 用 `bg-fg/10`;`inverse` + `text` 静止 `text-fg`,hover 同样只升到 `text-fg-bright`。

## IconButton

单文件 `ui/IconButton.tsx`。图标按钮,统一变体 / 尺寸 / 禁用态。

**查阅时机**:加图标按钮(侧栏 action、ProjectSection header toggle、空状态 CTA),或评估是否用裸 `<button>`。

**何时用**:

- 按钮只显示一个图标(没有可见文字)
- 想统一 hover / active / disabled 视觉
- 想保证 `type='button'`(防止 form 内误提交)

**何时不用**:

- 按钮带可见文字 → [`Button`](#button)
- 复杂下拉菜单触发器 → [`Popover`](#popover) 自带触发器

**API**: `variant: ghost | solid`,`size: sm | md`(默认 `md` 固定命中区 26×26,与壳层展开/收起 toggle 同尺寸;图标默认 14px,调用方用 `[&_svg]:h-* [&_svg]:w-*` 改视觉大小,不要改按钮尺寸),`disabled` 自动降透明 + 禁交互,`type` 默认 `button`,透传其他原生属性(`aria-pressed` / `name` / `value` / `tabIndex` 等)。

提示走内置 [`Tooltip`](#tooltip),不写原生 `title` 属性:

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `title` | `ReactNode` | — | 提示内容。`null` / `undefined` / `false` / `''` 时不展示。字符串同时作为默认 `aria-label` |
| `tooltipPlacement` | `Placement` | `top` | `@floating-ui/react` 的 `Placement`，与 [`Popover`](#popover) 相同 |
| `tooltipDelay` | `number` | `400` | 悬停多少毫秒后打开 |

`title` 不是字符串时,无障碍名称用调用方传入的 `aria-label`。

## Input

单文件 `ui/Input.tsx`。单行文本框:三种高度、清空、前后缀、框内字数、状态边框,以及输入框下方的提示。

**查阅时机**:表单或设置里要一个普通文本框,或评估是否写裸 `<input>` 再拼清空按钮、字数和错误边框。

**何时用**:

- 单行文本,要统一高度 / focus / placeholder
- 需要清空、前后缀、字数、`error` / `warning` / `success`,或框下提示
- 后续表单要把校验文案放在控件下,并可事先留出一行高度

**何时不用**:

- 带搜索图标、回车即搜索 → [`SearchInput`](#searchinput)
- 富文本、多行提交 → [`Editor`](#editor) + `Composer`
- 只要一个没有这些能力的框 → 裸 `<input>` 即可

**API**:透传 `InputHTMLAttributes<HTMLInputElement>` 中除 `size` / `prefix` / `value` / `defaultValue` / `onChange` 外的属性(`readOnly`、`name`、`autoFocus`、`type`、`onBlur` 等走 rest)。原生 `size`(字符宽度)让给视觉尺寸。

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `value` | `string` | — | 受控值;**传了就走受控** |
| `defaultValue` | `string` | — | 非受控初始值 |
| `onChange` | `(value: string) => void` | — | 每次输入变化,只传字符串 |
| `onPressEnter` | `(value: string) => void` | — | 按下 Enter 时触发。不 `preventDefault`,表单提交仍会继续 |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | sm 24px,md 30px(与 SearchInput / Select 同高),lg 36px |
| `variant` | `'filled' \| 'transparent'` | `'filled'` | `'filled'` 有边框和 `bg-surface`。`'transparent'` 保留边框,中间透明;焦点只加深边框,不铺背景 |
| `disabled` | `boolean` | — | 整框降透明并禁交互;清空按钮不出现 |
| `allowClear` | `boolean` | `false` | 值非空、且非 `disabled` / `readOnly` 时,在右侧显示清空 |
| `prefix` / `suffix` | `ReactNode` | — | 框内前后内容,图标或短文本 |
| `showCount` | `boolean` | `false` | 字数画在框内最右侧 |
| `maxLength` | `number` | — | 写到原生 input 上,`onChange` 前再截一次。和 `showCount` 同时存在时显示 `6 / 20`;只有 `showCount` 时显示 `6` |
| `status` | `'error' \| 'warning' \| 'success'` | — | 边框和输入文字的颜色;`error` 时 `aria-invalid`。焦点仍保持该颜色 |
| `hint` | `ReactNode` | — | 框下提示。有内容时接到 `aria-describedby` |
| `hintStatus` | 同 `status` | 跟随 `status` | 提示自己的颜色 |
| `hintReserve` | `boolean` | `false` | `true` 时提示槽始终占一行,空文案也留高;`false` 时绝对贴在框下,不推动后面的字段 |
| `className` | `string` | — | 透传到外层 wrapper |

```tsx
<Input placeholder="名称" />

<Input variant="transparent" placeholder="只有边框" />

<Input allowClear defaultValue="可清空" onChange={setName} />

<Input showCount maxLength={20} prefix={<SearchIcon />} />

<Input status="error" hint="至少 2 个字符" hintReserve />

// 提示不占位,盖在框下
<Input status="warning" hint="格式不对" />
```

**视觉**:

- `'filled'`(默认):边框 `border-border-hover`、`bg-surface`,焦点边框略加深、背景到 `surface-hover`,与 [`SearchInput`](#searchinput) 的 bordered 一致。
- `'transparent'`:同一条边框,中间 `bg-transparent`。焦点只加深边框,背景保持透明。状态色仍画在边框和文字上。
- 字数在框内最右(`text-fg-3`、`tabular-nums`)。从右往左是字数、`suffix`、清空按钮,清空出现时数字仍留在框内。
- 清空是 14px 圆标,颜色在 `fg-3` 和 `fg-disabled` 之间,悬停升到 `fg-2`。中间的叉是镂空,能透出输入框背景。只有值非空时出现。
- 提示约 160ms 透明度 + 约 2px 上移,不做高度动画。`hintReserve` 的一行高度一直在;不占位时只淡入淡出。

**踩坑备忘**:

- Enter 跳过 IME 组字中(`!e.nativeEvent.isComposing`),中文输入法回车选词不会触发 `onPressEnter`。
- 受控时如果 `onChange` 没有把 `value` 写回去,输入看起来没变化。
- 字数按 JS 字符串长度,和原生 `maxLength`(UTF-16 码元)一致。
- `hint` 每次渲染都换成新的 React 元素会重跑淡入。文案用字符串,或把元素提到渲染外面。
- 清空按钮 `tabIndex={-1}`,Tab 不会从输入框跳到它上面。

## SearchInput

单文件 `ui/SearchInput.tsx`。左侧带搜索图标的输入框,统一圆角 / 字号 / hover / focus 视觉。

**查阅时机**:加搜索框(设置面板搜索栏、列表过滤条),或评估是否写裸 `<input>` + 绝对定位 icon。

**何时用**:

- 需要左侧带搜索图标的输入框
- 想统一 hover / focus / placeholder 视觉
- 想让父容器通过 `px-1.5` 等外边距控制整体位置,组件内部自己处理 icon 定位

**何时不用**:

- 不需要搜索图标 → [`Input`](#input);连清空、字数、状态都不要时,裸 `<input>` 即可
- 需要清空 / 前后缀 / 字数 / 状态边框 / 框下提示 → [`Input`](#input)
- 富文本输入 → [`Editor`](#editor) + `Composer`

**API**:透传 `InputHTMLAttributes<HTMLInputElement>` 中除 `value` / `defaultValue` / `onChange` 外的全部属性,以下为本组件专有契约:

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `value` | `string` | — | 受控值 |
| `defaultValue` | `string` | — | 非受控初始值 |
| `onChange` | `(value: string) => void` | — | 每次输入变化(仅传字符串,不是事件) |
| `onSearch` | `(value: string) => void` | — | 按下 Enter / 点击搜索 icon 时触发,带当前 value |
| `iconPosition` | `'start' \| 'end'` | `'start'` | 搜索 icon 位置,start = 输入框前、end = 输入框后 |
| `variant` | `'bordered' \| 'borderless' \| 'ghost'` | `'bordered'` | 视觉变体。`'bordered'` 有边框 + `bg-surface`,焦点升级;`'borderless'` 无边框 + 透明 bg,焦点换 bg;`'ghost'` 无边框 + 透明 bg,焦点也不换 bg(只换文字色) |
| `showIcon` | `boolean` | `true` | 是否渲染搜索 icon。`false` 时 `iconPosition` 被忽略,padding 收到 `pl-2.5 pr-2.5` |
| `placeholder` | `string` | — | 占位文案 |
| `className` | `string` | — | 透传到外层 wrapper |

```tsx
<SearchInput placeholder="搜索设置" />

// 受控 + 搜索回调
const [q, setQ] = useState('')
<SearchInput value={q} onChange={setQ} onSearch={(v) => fetch(v)} />

// icon 在尾部
<SearchInput iconPosition="end" placeholder="过滤会话" />

// 非受控 + 默认值
<SearchInput defaultValue="init" onSearch={...} />

// 无边框,放进下拉/抽屉等已带外框的场景(focus 时有 bg 反馈)
<SearchInput variant="borderless" placeholder="过滤会话" />

// 极简无边框(focus 时也无 bg 变化,只换文字色),用于外层已有足量视觉的场景
<SearchInput variant="ghost" placeholder="过滤会话" />

// 不要 icon,纯文本输入
<SearchInput showIcon={false} variant="ghost" placeholder="过滤..." />
```

**对齐约定**:外层 wrapper 用 `left-2.5` / `right-2.5` 定位 icon,输入框 `pl-9` / `pr-9` 给图标让位。配合消费方外层 `px-1.5` 的 `w-full` 容器,可与同侧 `SidebarActions` 风格按钮的图标 / 文字左对齐同列。

**视觉**:

- `'bordered'`(默认):自带 `border border-border bg-surface`,hover / focus 时边框升级到 `border-border-hover`,bg 升级到 `surface-hover`。
- `'borderless'`:无边框 + 透明 bg,融入外层容器;focus 时仅换 bg 到 `surface`,文字升到 `text-fg`。用于 [`Select`](#select) 下拉 / 抽屉等已自带外框的场景。
- `'ghost'`:无边框 + 透明 bg,focus 时**也不换 bg**,只把文字升到 `text-fg`。视觉最克制,适合外层已经有足够视觉层级、不要搜索框抢戏的场景。

**踩坑备忘**:

- Enter 触发搜索时会跳过 IME 组合中(`!e.nativeEvent.isComposing`),中文 / 日文输入法回车选词不会误触发搜索。
- icon 用 `<button>` 渲染但 `tabIndex={-1}`,避免 Tab 时把焦点从输入框拽走;屏幕阅读器仍能朗读为「搜索」按钮。
- `onChange` 故意只传 `value: string` 而非 `ChangeEvent`,比原生更省事;需要事件对象(如取 `target.name`)的消费方用 `onKeyDown` / 自定义 prop 走 `...rest`。

## SettingGroup

单文件 `ui/SettingGroup.tsx`。设置面板里的分组卡片:可选小标题 + 圆角外壳。**只提供外壳,行内每一项的版式由消费方自己写**。

**查阅时机**:加设置面板的分组卡片,或评估是否写裸 `<section rounded-xl border bg-sidebar>` + `<h2>`。

**何时用**:

- 需要「小标题 + 卡片」组合(类似 Cursor 的 "Agent Conversations" / "Colors")
- 行内每一项的版式差异较大(开关 / 滑块 / 下拉 / 数字步进 / 自定义),不适合抽一个通用 row 组件

**何时不用**:

- 不需要小标题、卡片只是一坨设置项 → 直接 `<div rounded-xl border bg-sidebar>`
- 行内版式统一且有复用需求 → 在 Setting 域内抽一个 `SettingRow`,而不是塞进 `ui/`
- 不是设置场景(普通文章卡片 / 模态框内容) → 用 [`MessageSurface`](#messagesurface) 或自己的卡片

**API**:

| prop | 类型 | 说明 |
|---|---|---|
| `title` | `ReactNode` | 可选小标题,显示在卡片外上方;不传就不渲染标题 |
| `children` | `ReactNode` | 直接子节点会被卡片容器按顺序渲染;**第 2 个及之后的直接子节点之间会自动插入一个 `<div role="separator" />` 分割线** |
| `className` | `string` | 透传到外层 `<section>` |

```tsx
<SettingGroup title="Agent Conversations">
  <ToggleRow label="自动滚动" />
  <SliderRow label="代码字号" />
  <StepperRow label="UI 字号" />
</SettingGroup>

// 不带标题,直接一坨
<SettingGroup>
  <DropdownRow label="Theme" />
</SettingGroup>
```

**踩坑备忘**:

- 分割线是组件**自己插入的 `<div role="separator">` 节点**,不是给子节点加 `border`,所以子节点自身有边框 / 边距也不会受影响。
- 单子节点 / 零子节点时无分割线。
- 通过 `Children.toArray` 读 children,所以消费方传 `<>{rows}</>` 数组或 `.map(...)` 都会按顺序展开,原有 key 会被保留。

## SettingRow

单文件 `ui/SettingRow.tsx`。设置面板里**单行**的左右版式:左 = 主标题 + 副描述,右 = 自定义控制区(slot)。本身**不带上下 padding**,行间距靠外层 [`SettingGroup`](#settinggroup) 的分割线 `my-3` 撑开。

**查阅时机**:在 SettingGroup 内写一行(开关 / 滑块 / 下拉 / 步进器 / 任意控制),或评估是否写裸 `<div flex justify-between>` 三层嵌套。

**何时用**:

- 行内需要 label + description + 一个控制 widget
- 控制 widget 是真正可交互的(Slider / Switch / Select / NumberStepper)
- 行间距由 SettingGroup 的分割线 + margin 控制,不需要自己加 padding

**何时不用**:

- 只是描述一段文字,没有控制 → `<div>` 加 text 即可
- 控制 widget 自己已经包了 label + description → 直接用 widget,别再套一层
- 行间距要求特殊(很密 / 很疏) → 自己写 row,不要硬塞 SettingRow
- 不是设置场景(表格行 / 列表项 / 表单 row) → 自己写

**API**:

| prop | 类型 | 说明 |
|---|---|---|
| `label` | `ReactNode` | 主标题(左上一行) |
| `description` | `ReactNode` | 可选副描述(左下一行,`text-sm text-fg-3`) |
| `children` | `ReactNode` | 右控制区(slot) |
| `className` | `string` | 透传到外层 flex 容器 |

```tsx
<SettingRow label="Tool Call Density" description="Adjust how much detail is shown for tool calls">
  <Slider value={density} onChange={setDensity} />
</SettingRow>

<SettingRow label="Code Block Word Wrap" description="Wrap long lines in Agent conversation code blocks">
  <Switch checked={wrap} onChange={setWrap} />
</SettingRow>
```

**踩坑备忘**:

- 上下无 padding,放进 [`SettingGroup`](#settinggroup) 时行间距由 group 的 `<div role="separator" className="my-3 h-px" />` 提供。如果放进不带分割线的容器,行会挤在一起。
- 设置页里新增的一行还要登记搜索。目录、锚点和步骤见 [web-setting.md](web-setting.md)「新增一项配置」。`SettingRow` 本身不带搜索 id。
- 左右用 `items-start` 顶对齐,允许消费方的控制 widget 比左边的文字高度更高(多行 desc / slider 带副标签)。
- 控制 widget 本身应自带宽度;外层只在右侧容器加 `shrink-0` 保证 widget 不被 label 挤窄。

## Switch

单文件 `ui/Switch.tsx`。开关(on/off):圆角胶囊 + 圆形 thumb,on 时 `bg-success` 绿色,off 时 `bg-fg-disabled` 中灰;thumb 用 `translate-x` 在 200ms 内位移。

**查阅时机**:在 [`SettingRow`](#settingrow) 里放 on/off 控件,或评估是否写裸 `<button role="switch">` + 自己拼 thumb 位移。

**何时用**:

- 设置 / 偏好场景的开关键
- 想直接拿到 `(checked: boolean) => void` 的简洁回调(而不是 `ChangeEvent<HTMLInputElement>`)
- 颜色直接走项目 token(`bg-success` / `bg-fg-disabled`),无需自己调

**何时不用**:

- 需要 indeterminate 状态(三态)→ 自己写,Switch 只支持二态
- 颜色和项目强调色不一致(品牌方要求橙色 / 紫色开关)→ 直接写,Switch 写死 success
- 需要原生 form 集成(`<input type="checkbox">` 的 name / value / form 提交)→ 用原生 checkbox + 视觉包装

**API**:

| prop | 类型 | 说明 |
|---|---|---|
| `checked` | `boolean` | 受控值;**传了就走受控** |
| `defaultChecked` | `boolean` | 非受控初始值;`checked` 没传才生效 |
| `onChange` | `(checked: boolean) => void` | 切换时触发,直接拿到布尔值 |
| `disabled` | `boolean` | 禁用,自动降透明 + 禁交互 |
| `ariaLabel` | `string` | 屏幕阅读器朗读(放 [`SettingRow`](#settingrow) 时建议传 row 的 label) |
| `className` | `string` | 透传到外层 button |

```tsx
// 受控
<Switch checked={wrap} onChange={setWrap} ariaLabel="Code Block Word Wrap" />

// 非受控
<Switch defaultChecked onChange={(v) => save(v)} />

// 只读 / 不需回调
<Switch defaultChecked />
```

**踩坑备忘**:

- `role="switch"` + `aria-checked` 已设好,屏幕阅读器会朗读「开关 打开 / 关闭」。
- 点击后主动 `blur()` 避免 switch 抢焦点,保持表单焦点流自然。
- thumb 位移 `translate-x-4` (16px,pill 32 - thumb 14 - 左右各 2px padding = 16),左右对称,跟 input 同步缩放后的尺寸对齐。

## Segmented

单文件 `ui/Segmented.tsx`。分段控件:一排互斥选项 + 一个**滑动的胶囊指示器**。胶囊位置由选中项实测得到,用 `motion/react` 的 tween 驱动:平滑减速到位即停,**不过冲、不回弹**。三档尺寸对齐 [`Button`](#button) 的 sm / md / lg。三种样式:`default`(黑底上的灰胶囊)、`inverse`(白胶囊)、`surface`(灰卡片上的深色槽 + 抬起胶囊)。

**查阅时机**:想在几个互斥选项间切换、又不想要一个下拉(选项 ≤ 5 个、想一直看得见全部选项),或评估是否手写「一排 button + 绝对定位指示器」。

**何时用**:

- 2–5 个互斥选项,选项文案短、全部都要一直可见(如视图切换、密度切换)
- 想要「选中项会滑过去」的连续感,而不是瞬间换色
- 想直接拿到 `(value: T) => void` 的简洁回调

**何时不用**:

- 选项多到一行放不下(> 5 个)→ 用 [`Select`](#select)
- 选项内容需要搜索 / 懒加载 → 用 [`Select`](#select)
- 需要多选 → 自己写 checkbox 组,Segmented 只管单选
- 需要表单原生集成(name / value 提交)→ 用原生 radio + 视觉包装

**API**:

| prop | 类型 | 说明 |
|---|---|---|
| `value` | `T` | 当前选中(受控);**传了就走受控**;`T extends string` |
| `defaultValue` | `T` | 非受控初始值;`value` 没传才生效 |
| `options` | `readonly T[]` | 选项,按展示顺序;文案就是字符串本身 |
| `onChange` | `(next: T) => void` | 选中项变化;非受控模式下可不传 |
| `size` | `'sm' \| 'md' \| 'lg'` | 默认 `md`;档位对齐 Button(24 / 30 / 36px) |
| `variant` | `'default' \| 'inverse' \| 'surface'` | 默认 `default`(黑底)。`inverse` 白胶囊。`surface` 给 `bg-surface` 灰卡片 |
| `disabled` | `boolean` | 整体禁用 |
| `className` | `string` | 透传到外层 track |

```tsx
// 受控
const [placement, setPlacement] = useState<Placement>('top')

<Segmented
  value={placement}
  options={['top', 'bottom', 'left', 'right']}
  onChange={setPlacement}
/>

// 非受控
<Segmented defaultValue="top" options={['top', 'bottom', 'left', 'right']} />
```

**视觉**:

| 项 | 值 |
|---|---|
| 轨道 | `border` + `p-0.5`,圆角 `rounded-sm / md / lg`(随尺寸)。边框色跟 variant |
| 选项 | `h-6 / h-[30px] / h-9`,`px-2 / 2.5 / 3`,字号 `text-sm / base / lg` |
| `default` | 轨道 `border-border`;胶囊 `bg-surface-hover`。给 `--app` 黑底。灰卡片上边框和胶囊都贴着 `--surface`,选中不明显 |
| `inverse` | 胶囊 `bg-fg`(白),选中字 `text-app`—— 与 `Button tone="inverse" variant="solid"` 同语义 |
| `surface` | 轨道 `bg-app` + `border-border-hover`(沉进灰卡片的深色槽);胶囊 `bg-surface`,选中字 `text-fg-bright`。给 `bg-surface` 卡片 |
| 未选中文字 | `text-fg-3 hover:text-fg-2`。`default` 选中字是 `text-fg` |
| 缓动 | tween `240ms` + `cubic-bezier(0.22, 1, 0.36, 1)`(平滑减速,不过冲) |

**实现**:外层 track(`relative inline-flex` + `p-0.5`)+ 一个绝对定位的胶囊 + 一排 `<button aria-pressed>`。布局期量一次选中按钮相对 track **内边距框**的 `x`(`rect.left - trackRect.left - track.clientLeft`)和 `width`,写进两个 MotionValue,再用 `animate(value, target, TWEEN)` 驱动;胶囊 `left-0 top-0.5 bottom-0.5`,所以它的盒子正好等于按钮的盒子。受控 / 非受控的判定与 `Switch` / `Select` 一致:`value !== undefined` 即受控。

**踩坑备忘**:

- 首次挂载用 `duration: 0` 直接落位(不从 0 滑出来);`prefers-reduced-motion` 下全程瞬移。
- 过渡是 tween 不是 spring:**到位即停,没有回弹**。要改成带过冲的弹性,改 `ui/Segmented.tsx` 里的 `TWEEN`。
- 连点时 `animate` 作用于同一个 MotionValue 会接管上一次动画,胶囊从当前位置接着走,不会跳。
- `ResizeObserver` 盯着 track 和当前选中按钮:窗口缩放、选中项文案变长时会重新测量并跟上。
- `className` **不要覆盖 track 的 `p-0.5`**,胶囊几何依赖这块内边距。
- `options` 里没有 `value` 时不渲染胶囊(不会错位到第一个选项上)。
- 受控模式:若 `onChange` 内部没更新 `value`,控件看起来"按了没反应"——这是 React 受控组件语义,不是 bug。
- 无障碍:原生 `<button>` + `aria-pressed`,Tab 可逐个聚焦、Enter / Space 选中;**没有方向键切换**,也没做 `radiogroup` 语义。

## ThemeSelector

单文件 `ui/ThemeSelector.tsx`。一排迷你应用预览卡片选主题(`role="radiogroup"`),交互参考 [RareUI ThemeSelector](https://www.rareui.com/components/themeselector);外框 / 环 / 标签走项目 token,不引 rare-ui 包。

**查阅时机**:Setting「外观」换主题,或任何需要「看预览再选主题」的地方。

**何时用**:

- 主题选项少(通常 2 个)、需要视觉预览而不是纯文字下拉
- 希望选中态是描边环,而不是 [`Segmented`](#segmented) 胶囊

**何时不用**:

- 选项多、无预览需求 → [`Select`](#select) / [`Segmented`](#segmented)
- 要塞进 [`SettingRow`](#settingrow) 右槽 → 卡片太宽,改在 [`SettingGroup`](#settinggroup) 里单独放一行说明 + `ThemeSelector`

**API**:

| prop | 类型 | 说明 |
|---|---|---|
| `themes` | `ThemeOption[]` | 默认 `DEFAULT_THEMES`(暗色可选、亮色 `disabled` + hint「当前暂未实现」) |
| `value` | `string \| null` | 受控选中;`undefined` 走非受控;`null` 表示尚未选中 |
| `defaultValue` | `string` | 非受控初始值 |
| `onChange` | `(value: string) => void` | 选中变化(不会对 `disabled` 项触发) |
| `labels` | `boolean` | 默认 `true`,卡片下显示标签 |
| `disabled` | `boolean` | 整组禁用 |
| `itemClassName` | `string` | 合并到每张预览按钮 |
| `className` | `string` | 透传到 radiogroup 外层 |

`ThemeOption`:`value` / `label` / `colors`(sidebar / panel / border / strong / muted / tile 的 **hex**,迷你图不跟 `data-theme`)|`disabled?` / `disabledHint?`(默认「当前暂未实现」)。

```tsx
<ThemeSelector value="dark" />

<ThemeSelector
  value={theme}
  onChange={setTheme}
  themes={[
    { value: 'dark', label: '暗色', colors: { /* ... */ } },
    { value: 'light', label: '亮色', colors: { /* ... */ }, disabled: true },
  ]}
/>
```

**视觉**:

| 项 | 值 |
|---|---|
| 卡片外框 | `bg-surface` / hover `bg-surface-hover`,`rounded-xl` |
| 选中环 | `border-fg`;未选 hover `border-border-hover` |
| focus | `border-accent/60` |
| 标签 | 选中 `text-fg-bright`,未选 `text-fg-3` |
| 禁用项 | 降透明 + `cursor-not-allowed`;悬停 [`Tooltip`](#tooltip) |

**踩坑备忘**:

- 禁用项用 `aria-disabled` + Tooltip,不用原生 `disabled`(否则悬停提示出不来)。
- 键盘方向键 / Home / End **跳过** `disabled` 项。
- 默认亮色禁用**不会**写 `document.documentElement.dataset.theme`;Setting 接入见 [web-setting.md](web-setting.md)。
- 预览调色板是写死 hex,改 `index.css` token 后若要预览同步,需改 `DEFAULT_THEMES` 里的色值。

## NumberStepper

单文件 `ui/NumberStepper.tsx`。数字步进器:圆角 pill 容器,内三段(`-` / 数字 / `+`),**只外层有边框,内部不分隔**;两端的按钮复用 [`IconButton`](#iconbutton)(ghost,sm,`px-2`,图标缩到 12px),图标用项目 `MinusIcon` / `PlusIcon`。中间数字 `min-w-[3rem]` 防位数变化挤压,`aria-live="polite"` 让屏幕阅读器感知变化。

**查阅时机**:在 [`SettingRow`](#settingrow) 里放离散整数 / 小数步进(字号、行距、并发数、采样率等),或评估是否写裸 `<div flex>` + 两个 button + span 三段散落。

**何时用**:

- 步长固定、值有自然上下界(整数或可量化的小数)
- 想直接拿到 `(value: number) => void` 的简洁回调
- 默认 26px 高度,放进 [`SettingRow`](#settingrow) 右槽与 `Select` / `Switch` 自然同高

**何时不用**:

- 连续范围选择(想拖拽看所有可能)→ 自己写 range input
- 输入值域很大 / 不可枚举(>1000 步)→ 直接给 `<input type="number">` 或文本框
- 需要原生 form 集成(name / value / form 提交)→ 用原生 number input + 视觉包装
- 多值联动(同时调几个相关字段)→ 自己写 panel,NumberStepper 只管单字段

**API**:

| prop | 类型 | 说明 |
|---|---|---|
| `value` | `number` | 受控值;**传了就走受控** |
| `defaultValue` | `number` | 非受控初始值;`value` 没传才生效 |
| `onChange` | `(value: number) => void` | 步进时触发,值已钳制到 `[min, max]` |
| `min` | `number` | 下界;到边界时 `-` 按钮 disabled |
| `max` | `number` | 上界;到边界时 `+` 按钮 disabled |
| `step` | `number` | 步长,默认 `1` |
| `disabled` | `boolean` | 整体禁用,两端按钮都不可点 |
| `ariaLabel` | `string` | 透传到两个按钮(`"X 减小"` / `"X 增大"`),放 [`SettingRow`](#settingrow) 时建议传 row 的 label |
| `className` | `string` | 透传到外层 pill 容器 |

```tsx
// 受控
<NumberStepper value={fontSize} onChange={setFontSize} min={10} max={20} ariaLabel="UI 字号" />

// 非受控
<NumberStepper defaultValue={13} min={1} max={99} />

// 小数步进
<NumberStepper value={opacity} onChange={setOpacity} min={0} max={1} step={0.05} ariaLabel="透明度" />
```

**踩坑备忘**:

- 中间数字段固定 `min-w-[3rem]` `px-2`,10 以内和 100 以上的数字不会让 pill 宽度跳变。
- 端按钮 `px-2` + 图标缩到 12px(`&_svg]:h-3 [&_svg]:w-3`):点击区不变(~24px),但视觉留白更舒展。
- 受控模式:若 `onChange` 内部没更新 `value`,按钮看起来"按了没反应"——这是 React 受控组件语义,不是 bug。
- 边界按钮 disabled 时 `onChange` 不调用;若需要"到边界也能通知",自己在外层 onChange 里 clamp 后再写。
- 外层 `overflow-hidden` 让两端按钮的 hover 高亮不会越出 pill 圆角;**内部不加分隔线**(避免边框 + 分割线两层视觉噪音),依赖外层 pill 的边框区分三段。

## ProgressBar

单文件 `ui/ProgressBar.tsx`。水平拖拽滑块:track + 圆形 thumb + 可选数值槽位。`role="slider"` + `aria-valuemin/max/now` + 键盘(`←`/`→`/`Home`/`End`/`PageUp`/`PageDown`)+ pointer capture 拖拽。

**查阅时机**:在 [`SettingRow`](#settingrow) 里放连续范围控件(百分比 / 字号 / 透明度 / 任意 min–max),或评估是否写裸 `<input type="range">`。

**何时用**:

- 连续范围选择(想直接拖到任意点,而不是 ±1 步进)
- 想直接拿到 `(value: number) => void` 的简洁回调(而不是 `ChangeEvent<HTMLInputElement>`)
- 想让 thumb / fill / track 颜色自动跟随 token(`bg-fg-3` / `bg-border-hover`)
- 想统一键盘 / 触摸 / pointer capture / 数值槽位格式化(`renderValue` 返回 `ReactNode`)

**何时不用**:

- 离散整数 / 小数步进 → [`NumberStepper`](#numberstepper)
- 二态开关 → [`Switch`](#switch)
- 单选下拉 → [`Select`](#select)
- 需要原生 form 集成(`<input type="range">` 的 `name` / `value` / form 提交)→ 用原生 `range` + 视觉包装
- 垂直方向 / 多 thumb(range selection)→ 自己写,本组件只支持单值水平

**API**:

```tsx
<ProgressBar
  value={progress}                  // 受控;传了就走受控
  defaultValue={0}                  // 非受控初始值
  onChange={setProgress}            // 每次变化(已 clamp + snap 到 step)
  min={0}                           // 下界,默认 0
  max={100}                         // 上界,默认 100
  step={1}                          // 步长,默认 1
  disabled={false}
  showValue={true}                  // 是否渲染数值槽位,默认 true
  renderValue={(v, p) => `${p}%`}   // 自定义槽位内容(返回 ReactNode)
  valuePosition="after"             // 'before' | 'after',默认 'after'
  block={false}                     // 外层改 `flex w-full`,占满父容器
  width={140}                       // 显式宽度(number = px,string 透传如 '50%' / '10rem');默认 wrapper 宽度 100
  filled={true}                     // 拖动过的部分是否用颜色填充(默认 true);`false` 时只剩 thumb 指示位置,track 统一 `bg-border-hover`
  ariaLabel="…"                     // 屏幕阅读器朗读
  className="…"                     // 透传到外层 wrapper
/>
```

| 项 | 值 |
|---|---|
| 外层 | 默认 `inline-flex h-[26px] w-[100px] items-center gap-2`(与 `NumberStepper` / `Select` 同高,放进 `SettingRow` 右槽自然对齐);`block` 或 `width` 任一为 true 时切换为 `flex h-[26px] items-center gap-2`,`block` 再追加 `w-full`,`width` 通过 inline `style.width` 写入 |
| 数值槽位 | `text-right text-md tabular-nums text-fg-2`(`tabular-nums` 让数字等宽;**无** `min-w`,槽位按内容自适应) |
| Track | 相对定位 `flex h-3 flex-1`,背景 `absolute inset-x-0 h-1 bg-border-hover`,**可选**填充 `absolute left-0 h-1 bg-fg-3`(宽度 = `value` 对应的 `percent`,`filled=false` 时不渲染) |
| Thumb | 12×12 `relative h-3 w-3 rounded-full bg-fg-2 shadow`,`style={{ left: \`calc(${pct}% - 6px)\` }}` 让 thumb 中心对齐百分位;hover / focus → `bg-fg-bright`(默认 `bg-fg-2` 比 fill `bg-fg-3` 亮一档,与填充色有区分度) |
| 交互 | `onPointerDown` 起抓 + `setPointerCapture` + `updateFromClientX`;`onPointerMove` 在捕获态才更新;`onPointerUp` / `onPointerCancel` 释放 |
| 键盘 | `←`/`↓` `-step`、`→`/`↑` `+step`、`Home` → `min`、`End` → `max`、`PageUp`/`PageDown` ±`Math.max(step, (max-min)/10)`(再 snap) |
| Disabled | 整体 `opacity-50`;pointer / keydown 直接 return;`tabIndex={-1}` |
| 受控 / 非受控 | `isControlled = value !== undefined`,模式同 [`NumberStepper`](#numberstepper) |
| 钳制 | `clamp(rawCurrent, min, max)` 用于显示;`commit` 时也 `clamp(snap(...), min, max)`,消费方拿到的永远是区间内 + step 对齐值 |

**实现要点**:

- `valueFromPointer(ratio, lo, hi, step)` 把 `[0, 1]` 的鼠标位置算成 `(lo + ratio * (hi - lo))` → `snap` → `clamp`。所有计算在模块作用域的纯函数里,组件只负责事件绑定 + state 写回。
- `commit(next)` 是唯一的写路径:clamp 后若等于当前值直接 return(避免重复 `onChange`);否则 `setInternal`(非受控)+ `onChange?.(clamped)`。
- 受控模式下父组件传入越界值时,thumb 用 `clamp(rawCurrent, min, max)` 显示,不会"飞出去";但不会反向通知父组件修正(由父组件自行管理状态)。

**与 token 的配合**:track / fill / thumb 颜色全部走 CSS 变量(`bg-border-hover` / `bg-fg-3` / `bg-fg-bright`),跟随主题切换。消费方若要换色,通过 `className` 传 `[&_.bg-fg-3]:bg-accent` 之类的子选择器覆盖 — 不在组件 API 里开 per-instance 颜色 prop。

**踩坑备忘**:

- 不要给 `<input type="range">` 套样式替代本组件 — 浏览器原生 thumb 在 Chrome / Safari / Firefox 视觉差很大,且 pointer capture 需要自己粘。
- 受控 + 父组件 `value` 没更新,thumb 看起来"按了没反应"——这是 React 受控组件语义,不是 bug。父组件必须在 `onChange` 里 `setState`。
- 拖拽时浏览器默认会选中 track 周围文本,`touch-none select-none` + `e.preventDefault()` 双重阻断。
- 右键点击(`e.button !== 0`)不应触发移动;本组件 guard 在 pointerdown 处(仅鼠标指针类型生效,触摸 / 笔不受影响)。
- `PageUp`/`PageDown` 的步长 `Math.max(step, (max - min) / 10)`:在窄区间(如 `min=0, max=5`)`step=1` 时不会小于 step,避免 `snap` 把结果四舍五入回 current 导致 no-op;在默认 0–100 时仍按 10% 跳。
- thumb 在 0% / 100% 边缘会有一半溢出 track(中心对齐 edge)。这是常见 UX 约定,本组件不特意内缩 — 若需要严格内缩,改 thumb `left` 为 `calc(${pct}% ) + 半 thumb 内偏移`,但需要重新算 fill 边界,得不偿失。
- `block` 需要父容器有显式 / 可计算的宽度才能"占满整行":放进 `SettingRow` 右槽(`shrink-0` content-sized)时 `block` 不会变宽 — 这时改用 `width={N}` 给具体像素。`block` 适用于 Modal / Drawer / 独立全宽行等父容器已经有 width 的场景。

## Select

单文件 `ui/Select.tsx`。下拉选择器,统一**四种组合**:数据来源(`options` 内联 vs `loadOptions` 异步接口)× 是否可搜索(`searchable`)。底层是 [`@floating-ui/react`](https://floating-ui.com/)(定位 / 翻转 / portal)+ [`cmdk`](https://cmdk.paco.me/)(键盘导航 / ARIA),filter 自己做。

**查阅时机**:任何「单选下拉」场景(设置项 / 列表过滤 / 远程搜索),或评估是否写裸 `<select>` 或自造 listbox 浮层。

**何时用**:

- 选项 ≤ 20 且穷尽 → `options={[...]}` 内联
- 选项 ≤ 100 且能一次拿全,但用户需要搜 → `options={[...]}` + `searchable` 本地过滤
- 选项 ≥ 100 或需服务端过滤 / 排序 / 权限 → `loadOptions={...}` + 可选 `searchable` 走接口
- 想统一 a11y / 键盘 / 滚动条主题 → 直接用,不必自写

**何时不用**:

- 多选 → Select 只支持单选,多选用 `<input type="checkbox">` 列表或其他组件
- 树形 / 级联 → 用 `Menu` / `Tree`,Select 只支持扁平列表
- 原生 form 集成(`<select>` 的 `name` / `form` 提交)→ 用原生 `<select>` 加样式包装
- 选项 < 5 个且不需要搜索 → 直接用 `Radio` 行更轻

**API**:

| prop | 类型 | 说明 |
|---|---|---|
| `value` | `V` | 受控值;传了就走受控 |
| `defaultValue` | `V` | 非受控初始值;`value` 没传才生效 |
| `onChange` | `(value: V) => void` | 选中时触发,直接拿到 `V`(不是 event) |
| `placeholder` | `string` | 未选中时的占位文案,默认「选择...」 |
| `disabled` | `boolean` | 禁用 trigger |
| `className` | `string` | 透传到 trigger 按钮;**给 trigger 设固定宽**(如 `w-[200px]`)就触发省略号截断 |
| `options` | `SelectOption<V>[]` | **静态模式**:固定列表,无接口调用 |
| `loadOptions` | `(p) => Promise<{items, hasMore}>` | **懒加载 / 搜索模式**:消费方提供数据源 |
| `pageSize` | `number` | 每次 `loadOptions` 的 `limit`,默认 20 |
| `searchable` | `boolean` | 显示顶部搜索框(配 `variant="ghost" showIcon={false}` 的 [`SearchInput`](#searchinput)) |
| `debounceMs` | `number` | 搜索输入去抖,默认 200ms |
| `placement` | `Placement`(floating-ui) | 期望方位,`flip()` 中间件在放不下时自动反向。默认 `'bottom-start'`(`-start`/`-end` 控制相对 trigger 的左/右对齐) |
| `dropdownWidth` | `'trigger' \| number` | 下拉面板宽度策略:`'trigger'`(默认)跟随 trigger 宽度;`number` 指定固定像素宽度,与 trigger 解耦 |

`SelectOption<V> = { value: V; label: string; disabled?: boolean }`

**四种模式组合**:

| `options` | `loadOptions` | `searchable` | 行为 |
|---|---|---|---|
| ✓ | — | — | static 全量渲染 |
| ✓ | — | ✓ | **static+search**,用 `displayItems = items.filter(it => label.includes(query))` 本地过滤 |
| — | ✓ | — | lazy 接口拉,无搜索框,滚到底加载 |
| — | ✓ | ✓ | **lazy+search**,输入去抖后重置 offset 再查 |

**loadOptions 协议**:

```tsx
type Params = { query: string; offset: number; limit: number }
type Result<V> = { items: SelectOption<V>[]; hasMore: boolean }

const loadOptions = async ({ query, offset, limit }: Params): Promise<Result<V>> => {
  const res = await fetch(`/api/items?q=${query}&offset=${offset}&limit=${limit}`)
  return res.json()
}

<Select loadOptions={loadOptions} searchable pageSize={20} />
```

**键盘 / ARIA**:键盘导航(↑↓ Enter Esc Home End typeahead)走 cmdk;`role="listbox"` / `role="option"` / `aria-selected` 走 cmdk + floating-ui 的 `useRole(context, { role: 'listbox' })`。我们不重新实现。item 视觉高亮不用 `data-[selected]`(cmdk 的偶发 `data-selected` 会误触发),改成显式 React state(`item.value === current` 决定 selected,`hoveredValue` 决定 hover),完全可控。

**踩坑备忘**:

- **不要用 `<Command.Input asChild>`** — cmdk 的 asChild 实际上不生效,Command.Input 总是渲染自己的裸 `<input>`,SearchInput 不会挂上,会触发 `Cannot read 'value' of undefined`。改为直接 `<SearchInput value={query} onChange={setQuery} variant="ghost" showIcon={false} />` 手动控制 state。
- 搜索 filter 自己写(`displayItems` derived from items + query),不需要 `Command.Input` 来桥接 cmdk 的 search state;`shouldFilter={false}` 关掉 cmdk 自带 filter。
- 列表 `max-height: 192px`(6 行 × 32px)+ 每行 `h-[30px]`,超出走 `scrollbar-none`(完全隐藏,跨浏览器)— 不显示滚动条轨道,但仍可滚动触发 `loadOptions` 增量。
- **trigger 默认 `inline-flex` 自适应内容宽度**(选中几个字就多宽,不会撑满父容器)。想给 trigger 设固定宽,直接在 `className` 传 `w-[200px]` 等,选中文字过长会自动 `truncate` 省略号。
- 下拉面板宽度默认 `dropdownWidth='trigger'`,与 trigger 等宽;传数字(如 `dropdownWidth={200}`)可独立指定下拉宽度,与 trigger 宽度解耦(常见于 trigger 窄、下拉宽展示完整 label 的场景)。
- `placement` 是 floating-ui 的 Placement 枚举,`-start`/`-end` 后缀控制相对 trigger 的左/右对齐,`flip()` 中间件在放不下时自动反向。
- 「没数据」/「加载中」/「没有更多了」三种状态由组件内置,文本居中 + `text-xs`,不需要消费方写。
- item 的 hover bg 不走 CSS `:hover`(曾在 React 19 strict mode + FloatingPortal 出现「卡住」bug),改用 `useState(hoveredValue)` + `onPointerEnter/Leave` 显式控制。

## Popover

封装自 `@floating-ui/react`(`useFloating` + `useClick` / `useHover` + `useDismiss` + `useRole`),负责"算坐标 + 处理交互"这类底层逻辑,样式由 Popover 自行接管。

**查阅时机**:加贴着元素的浮层 / 信息卡,或评估直接用 `@floating-ui/react`。短 hover 文案用 [`Tooltip`](#tooltip),不要在这里手写 `role="tooltip"`。右键菜单用 [`ContextMenu`](#contextmenu),贴着按钮的多层菜单用 [`Dropdown`](#dropdown)。

**何时用**:

- 需要点击或 hover 触发的浮层
- 需要自动定位、翻转、滚动跟随
- 想统一浮层视觉(背景、边框、圆角、阴影、字号、z-index)

**何时不用**:

- 短 hover 提示 → [`Tooltip`](#tooltip);图标按钮直接用 [`IconButton`](#iconbutton) 的 `title`
- 遮罩对话框 → [`Modal`](#modal)。Setting 那种整页覆盖仍自己写 `fixed inset-0`(参考 [`web.md` §Setting](web.md#布局))
- 不需要浮层定位 → inline 展开

**API**:

```tsx
<Popover
  trigger={['click']}            // 触发模式,默认 ['click'];支持 ['click'] / ['hover'] / ['click','hover']
  placement="bottom-start"        // 12 种 Placement:top/bottom/left/right × start/center/end;默认 'bottom-start'
  offset={6}                      // 主轴偏移(距 trigger),默认 6
  crossOffset={0}                 // 十字轴偏移(对齐微调),默认 0
  interactive={false}             // hover 模式下,浮层里是否有可交互内容(按钮/链接等);默认 false
  openDelay={0}                   // hover 打开延迟(ms),默认 0。大于 0 时不再用 restMs: 50
  width={320}                     // 可选,浮层宽度(px)。不传则随内容
  open / onOpenChange             // 受控用法;二者都给才走受控,否则内部 state
  role="dialog"                   // 浮层 ARIA role,默认 'dialog';Select 等 listbox 类场景传 'listbox'
  className                       // 透传到浮层容器
  content={<div>浮层内容</div>}   // 浮层内容(必填)
>
  <button>触发器</button>          // children,单个 ReactElement(必填)
</Popover>
```

**浮层样式**(内置,无需额外配置):

| 项 | 值 | 来源 |
|---|---|---|
| 背景 | `bg-sidebar` (`#252525`) | 与 Sidebar 同色,"沉下去" |
| 边框 | `border-border-hover` (`#3F3F3F`) | 比背景亮一档,对比明显 |
| 圆角 | `rounded-lg` (10px) | §34 |
| 阴影 | `shadow-lg` | 微凸 |
| 字号 | `text-sm` (12px) | §3.1 |
| 文字色 | `text-fg-2` | 次级文字 |
| z-index | `z-[99]` | 全局最高一档(预留 Setting 等覆盖层用更高值) |

> 内 padding 不固定 —— 由 `content` 自己控制(popover 内容差异巨大,菜单用 `p-1`,信息卡用 `p-3`)。短提示的 `px-3 py-1.5` 在 [`Tooltip`](#tooltip) 里。

**interactive 模式**:

`useHover` 默认 `delay.close = 0`,光标离开 trigger 同步关闭,早于 `mouseenter` 浮层,所以浮层里没法放交互元素。设 `interactive` 后:

- `delay: { close: 100 }` — 给 100ms 让 `mouseenter` 浮层先清除关闭定时器
- `move: false` — 避免 `mousemove { once }` 的边角行为干扰

> 仅在 `trigger` 含 `'hover'` 时生效。click 模式不受影响(click 模式下点浮层内不会自动关)。

**定位与翻转**:

- `whileElementsMounted: autoUpdate` — 滚动 / 窗口 resize 时浮层自动跟随
- `flip()` — 视口碰撞自动反向(top ↔ bottom, left ↔ right)
- `shift({ padding: 4 })` — 与视口边缘保持 4px 间距

**踩坑备忘**:

- 触发器(`children`)必须是单个 ReactElement;`cloneElement` 需要 `ref` 注入。如果传了 fragment / 数组 / 字符串,运行时直接 throw。
- 触发器的原始 `ref` 会被保留(函数式 / object 式都支持),并和定位用的 ref 接在同一个节点上。React 19 里 `ref` 在 props 上,不能让它盖掉定位 ref,否则 hover 打不开。
- 浮层挂在 `document.body`(`FloatingPortal` 默认),脱离任何 `overflow:hidden` 祖先。
- `role` 默认 `'dialog'`。listbox / menu 等场景必须传对应 role,否则屏幕阅读器会朗读成「对话框」。底层用 `@floating-ui/react` 的 `useRole(context, { role })` 接管。短提示不要传 `role="tooltip"`,用 [`Tooltip`](#tooltip)。
- `openDelay` 默认 `0`,此时 hover 仍是指针停住 `restMs: 50` 后打开。`openDelay > 0` 时改走 `delay.open`,不再设 `restMs`,避免两个定时器抢在一起。
- 根浮层自己包一层 `FloatingTree`,嵌在内容里的另一个 `Popover` 会进同一棵树。点在子浮层上不算父级的外部点击。Esc 先关最里层。

## Dropdown

单文件 `ui/Dropdown.tsx`。建在 [`Popover`](#popover) 上的菜单:一行可以带当前值并向右再开一层,子面板可以本地搜索。定位、开关、翻转都不另写。

**查阅时机**:菜单里还有下一层(例如先选类别再选具体项),或子面板需要搜索框。一层就能选完时用 [`Select`](#select)。

**何时用**:

- 行尾要显示当前值,旁边一个 `>`,悬停或点击再展开
- 展开后的列表要打勾,或要一个搜索框在本地过滤
- 选中某一行后,整棵菜单一起关掉

**何时不用**:

- 选项是一层、没有子菜单 → [`Select`](#select)
- 只是一块自定义内容 → [`Popover`](#popover)
- 短 hover 说明 → [`Tooltip`](#tooltip)
- 锚点是右键落下的点,不是某个元素 → [`ContextMenu`](#contextmenu)。面板数据仍是这里的 `DropdownPanel`

**API**:

```tsx
<Dropdown placement="top-end" panel={panel}>
  <Button variant="ghost" size="sm">当前值</Button>
</Dropdown>
```

`panel.groups` 是分组。行有 `label`、可选 `icon`(行首)、`detail`(行尾,当前值或快捷键)、`checked`、`disabled`、`onSelect`。不传 `icon` 就只有文字;不传 `checked` 就没有勾;没有任何一行带 `panel` 时就是一级菜单。行再带 `panel` 就是子菜单,向右展开(`right-start`),悬停和点击都能开。`searchable` 时子面板顶部是 [`SearchInput`](#searchinput) 的 `ghost` 且 `showIcon={false}`,下面一条通栏 `border-border-hover`(和 [`Select`](#select) 的搜索行一样)。按 `label` 本地过滤,空结果是「没有匹配」。`width` 传给 Popover,不传则随内容。

触发器由调用方传入,必须是单个元素(和 Popover 一样)。选中叶子行会关掉从这一层到根的菜单。Esc 和点外面由 Popover 处理。

**视觉**:面板沿用 Popover(`rounded-lg`、`border-border-hover`、`bg-sidebar`),内边距 `p-1`。行高 30、`rounded-sm`,悬停 `bg-surface-hover`。行首图标槽 14px、`text-fg-3`,图标由调用方传入。勾用 `CheckIcon`,子菜单箭头用 `ChevronRightIcon`。分组名是 `text-xs text-fg-3`,组与组之间一条与边框同色的分割线(`h-px bg-border-hover`),左右各缩 `mx-1`,不贴到菜单左右边。`disabled` 整行 `opacity-50`,悬停不变色。

**踩坑备忘**:

- 子菜单挂在 body 上,能点到是因为 Popover 把嵌套浮层放进同一棵 `FloatingTree`。不要在 Dropdown 里再包一层会挡住外部点击的浮层。
- 搜索只看行的 `label`,不看分组名,也不走接口。
- `disabled` 的行不会触发 `onSelect`,菜单也不因此关闭。

## ContextMenu

单文件 `ui/ContextMenu.tsx`。菜单内容和 [`Dropdown`](#dropdown) 是同一套(`DropdownPanel`:行首图标、行尾文字、勾、禁用、分组、向右子菜单、可搜索)。锚点不是元素,是右键落下的点。一行可以只有左边的文字。

**查阅时机**:给一块区域加右键菜单,或核对菜单该贴元素还是贴指针。

**何时用**:

- 在某个区域上右键,菜单从光标的右下角长出来
- 行数据和 Dropdown 一样,包括子菜单和搜索

**何时不用**:

- 菜单贴着一个按钮或当前值 → [`Dropdown`](#dropdown)
- 只是一块自定义浮层 → [`Popover`](#popover)

**API**:

```tsx
<ContextMenu panel={panel} className? >
  <div>右键这块区域</div>
</ContextMenu>
```

`panel` 就是 [`Dropdown`](#dropdown) 的 `DropdownPanel`。`children` 必须是单个 React 元素,并且要把 `onContextMenu` 留在这个元素上(DOM 节点天然可以)。调用方自己的 `onContextMenu` 会先跑;已经 `preventDefault` 时不再打开。否则吃掉系统菜单,在 `clientX` / `clientY` 打开。

没有 `placement`。参考点是 0×0,`bottom-start` 让菜单左上角落在光标上,向右下展开。主轴偏移 6px。放不下时 `flip()` 换到对侧,对齐不够再改 start/end,`shift({ padding: 4 })` 与视口留 4px。坐标是视口坐标,定位用 `fixed`。再次右键会挪到新的点,菜单保持打开。

选中叶子行关掉整棵菜单(含子菜单)。Esc 和点外面关闭。子菜单仍是 Dropdown 那一层,向右展开;点在子菜单上不算外部点击,Esc 先关最里层。

**视觉**:外壳与 Popover 相同(`rounded-lg`、`border-border-hover`、`bg-sidebar`、`shadow-lg`、`z-[99]`),内容区与 Dropdown 相同(`p-1`、`max-h-80`)。`panel.width` 固定宽度,不传则随内容。

**踩坑备忘**:

- 不要把虚拟元素传给 Popover。Popover 的锚点必须是真实元素,触发也只有 click / hover。
- 子菜单能点到,是因为这一层和 Popover 进同一棵 `FloatingTree`。
- 右键菜单本身再右键不会弹出系统菜单。

## Tooltip

单文件 `ui/Tooltip.tsx`。短 hover 提示,包在 [`Popover`](#popover) 上。图标按钮不要直接用它,[`IconButton`](#iconbutton) 已经内置。

**查阅时机**:给非图标按钮的触发器加一句悬停说明,或改提示的方位 / 延迟 / 空内容行为。

**何时用**:

- 悬停后出现一句说明(或一小块自定义内容)
- 不想自己写定位、翻转、`role="tooltip"`

**何时不用**:

- 图标按钮 → [`IconButton`](#iconbutton) 的 `title`
- 可点击的菜单 / 信息卡 → [`Popover`](#popover)

**API**:

```tsx
<Tooltip
  title="打开工作目录"   // ReactNode,可选。null / undefined / false / '' 时不挂浮层
  placement="top"        // Placement，与 Popover 相同；默认 'top'，放不下时 flip()
  delay={400}            // 打开延迟(ms),默认 400,传给 Popover 的 openDelay
>
  <button type="button">触发器</button>  // 单个 ReactElement
</Tooltip>
```

`placement` 直接用 `@floating-ui/react` 的 `Placement`，不另定义一套方位。

固定行为:`trigger={['hover']}`、`role="tooltip"`、`interactive={false}`。浮层外壳沿用 Popover 的边框、阴影、`text-sm`、`text-fg-2`，背景改成与 Modal 内容盒相同的 `bg-app`。圆角用 `rounded-sm`(6px)，比 Popover 的 `rounded-lg` 小一档，因为内容一般只有一行。内容区 `px-3 py-1.5`，`pointer-events-none`。背景和圆角用 `!`，否则盖不过 Popover 上同名的 utility。

## Modal

单文件 `ui/Modal.tsx`。视口遮罩上的对话框壳,与 [`Popover`](#popover) 并列,都包 `@floating-ui/react`,不包 `<Popover>`。没有触发器,没有标题和按钮。内容、宽度、内边距由调用方写。

**查阅时机**:加一个居中或距顶的对话框,或把一次性 `fixed inset-0` 收成可复用壳。Setting 整页覆盖不用它。

**何时用**:

- 需要遮罩、Esc、点遮罩关闭、焦点困在框内、进出过渡
- 框内内容完全自定义,只要一层基本外壳

**何时不用**:

- 贴着按钮的菜单 / 信息卡 → [`Popover`](#popover)
- 整页覆盖(Setting) → 自己写 `fixed inset-0`
- 标题、正文和右下角按钮已经定好 → [`Dialog`](#dialog)

**API**:

```tsx
<Modal
  open={open}                    // 传了即受控;没传走内部 state
  defaultOpen={false}            // 仅非受控的初始值,默认 false
  onOpenChange={setOpen}         // 受控和非受控都会调用
  closeOnBackdrop={true}         // 点遮罩关闭,默认 true
  closeOnEscape={true}           // Esc 关闭,默认 true
  align="center"                 // 'center' | 'top';默认 'center'
  top={80}                       // 仅 align="top",距视口顶的像素,默认 80
  className="w-full max-w-[360px] p-4"  // 包住 children 的最外层内容盒
  style={{ }}                    // 同一层,CSSProperties,可覆盖内置样式
  aria-labelledby={titleId}
>
  {children}
</Modal>
```

受控时外面不把 `open` 改成 `false`,框就不会关。非受控没有触发器:按 `defaultOpen` 决定一开始是否出现,关掉后保持关闭。

**外壳**(内置):

| 项 | 值 |
|---|---|
| 内容盒背景 | `bg-app`(`#151515`),比 Popover 的 `bg-sidebar` 深 |
| 边框 | `border-border-hover` |
| 圆角 | `rounded-lg` |
| 阴影 | `shadow-lg` |
| 字号 / 字色 | `text-sm` / `text-fg-2` |
| 遮罩 | `bg-black/70`,左右 `px-6` |
| z-index | 遮罩 `z-[100]`,高于 Popover 的 `z-[99]` |
| 过渡 | 出现 200ms `ease-out`,消失 220ms `ease-in`(先停住再收走)。遮罩只淡入淡出;内容盒同时动透明度、`scale` 和 8px 位移。过渡属性要含 `scale` / `translate`(Tailwind v4 不写进 `transform`)。`prefers-reduced-motion` 时无过渡 |

`align="center"` 水平垂直都居中。`align="top"` 只水平居中,`top` 写在遮罩的 `paddingTop` 上。点遮罩用 `mousedown`,避免触摸事件穿透到后面。打开时焦点进入框内第一个可聚焦元素,关闭后回到之前的焦点。背景滚动锁定。`className` / `style` 不作用在遮罩上。

## Dialog

单文件 `ui/Dialog.tsx`。包在 [`Modal`](#modal) 上,带可选标题、正文和右下角按钮。没有输入框。

**查阅时机**:做一个确认或关闭前要跑一段清除的框。

**何时用**:

- 左上角标题可有可无,中间是一段说明,右下角是一个或两个按钮
- 确认或关闭要等一个异步任务结束再关

**何时不用**:

- 框里是表单或自定义布局 → [`Modal`](#modal)
- 贴着按钮的菜单 → [`Popover`](#popover)

**API**:

```tsx
<Dialog
  open={open}
  onOpenChange={setOpen}
  title="删除会话"          // ReactNode,不传就不渲染
  body="删除后会从列表消失" // ReactNode
  closeOnBackdrop={true}   // 默认 true。任务进行中无效
  closeOnEscape={true}     // 默认 true。任务进行中无效
  showCancel={true}        // false 时只留确认
  cancelText="取消"
  confirmText="确认"
  onOk={() => save()}      // 不传则点确认立刻关
  onCancel={() => cleanup()} // 取消、Esc、点遮罩都走这里
/>
```

`onOk` / `onCancel` 的返回值是 Promise 时,对应按钮 `loading`,等成功或失败后再关。转圈用 [`Button`](#button) 的 `loading`,排在 `prefix` 前面。没返回 Promise 的同步函数不转圈,调用完立刻关。有一边还在等时,另一边、Esc 和遮罩不再开始。

调用处用 `hooks/useModal`:`const { confirm, holder } = useModal()`,渲染一次 `holder`,`confirm` 的参数与上面除 `open` / `onOpenChange` 外相同。同一个 hook 同时只开一个框。

**视觉**:内容盒与添加工作目录相同,`w-full max-w-[360px] p-4`。标题用 [`Heading`](#heading),正文 `text-sm text-fg-3`。取消是 `ghost`,确认是 `tone="inverse"`。等待时走 [`Button`](#button) 的 `loading`,转圈在文字前展开,按钮跟着变宽。

## Spinner

目录 `ui/Spinner/`(`index.tsx` + `index.css`)。样式广场 spinner 第 6 个:圆锥渐变、尾巴淡出、中间挖空,1 秒转一圈。

**查阅时机**:按钮或图标位需要一个转圈,并且要跟文字颜色、字号走。

**何时用**:

- 当图标放进按钮、行或标题旁
- 要改大小或颜色

**何时不用**:

- 三个点的跳动 → [`LoadingDots`](#loadingdots)
- 一块区域的点阵 → [`DotMatrix`](#dotmatrix)

**API**:

```tsx
<Spinner size={14} color="currentColor" />
```

`size` 是数字(像素)或任意 CSS 长度,默认 `1em`。`color` 不传则用 `currentColor`。`prefers-reduced-motion` 时不旋转。

## ResizablePanels

`ResizablePanelGroup` / `ResizablePanel` / `ResizableHandle` 三个一起用,封装自 `react-resizable-panels`。`web.md` §布局 讲了四区布局与尺寸约束;组件 API 在此补完。

**查阅时机**:加可拖布局(新分屏、新抽屉)、改现有 Group 的方向 / 默认尺寸 / 持久化。

**何时用**:

- 拖拽改变面板宽度的场景
- 想用现成的 `usePersistedPanelLayout` 持久化尺寸
- 想统一 1px 分割线 + 5px 命中区 + hover 高亮

**何时不用**:

- 固定宽度 → 用普通 flex / grid
- 嵌套深度 > 2 层 → 评估是否真的需要(用户操作成本)

**API 要点**:

- `<ResizablePanelGroup orientation="horizontal">`(默认 horizontal;也支持 vertical)
- `<ResizablePanel id="…" defaultSize={…} minSize={…} maxSize={…}>`
- `<ResizableHandle />` 自动从 `<Separator>` 套 1px 分割线 + 5px 命中区
- `groupResizeBehavior='preserve-pixel-size'` 让某个面板在父容器变宽时优先保绝对宽度

## Heading

单文件 `ui/Heading.tsx`。页面标题。`level` 同时决定标签和字号,字重固定 `font-semibold`。浏览器默认外边距已清掉。

**查阅时机**:加一块标题,或准备手写 `h1`–`h4` 再拼字号、颜色、`truncate`。

**何时用**:

- 一块界面需要 h1–h4,并要统一颜色、行高、整行或省略
- 单行或多行超出后要省略号,溢出时悬停看全文

**何时不用**:

- 标题带 chevron、要折叠内容 → [`DisclosureRow`](#disclosurerow)
- 扫光强调 → [`ShinyText`](#shinytext)
- Markdown 里的标题 → [`MarkdownView`](#markdownview) 自己的样式
- 正文 → [`Paragraph`](#paragraph);辅助说明 → [`Hint`](#hint)

**API**:

```tsx
<Heading level={2} color="fg" leading="snug" block ellipsis tooltip>
  标题
</Heading>
```

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `level` | `1 \| 2 \| 3 \| 4` | `2` | 标签和字号:h1 20px / h2 16px / h3 14px / h4 13px |
| `color` | `fg` \| `fg-bright` \| `fg-2` \| `fg-3` \| `fg-disabled` \| `accent` \| `success` \| `error` \| `warning` \| `info` | `fg` | 行文 token。不接受任意色值,一次性换色用 `className` |
| `leading` | `tight` \| `snug` \| `normal` \| `relaxed` | `snug` | 1.25 / 1.375 / 1.5 / 1.625 |
| `block` | `boolean` | `true` | `w-full`。`false` 为 `inline`(省略时 `inline-block max-w-full`),压过浏览器对标题的 `display:block` |
| `ellipsis` | `boolean \| number` | 关 | 关则换行(`wrap-break-word`)。`true` 或 `1` 单行省略。`2` 及以上按行数截断。省略时带 `min-w-0`,父级仍要有确定宽度 |
| `tooltip` | `boolean` | `false` | 省略开启且文字真的溢出时,悬停用 [`Tooltip`](#tooltip) 显示全文。子节点不是字符串时不启用。未溢出不挂浮层 |
| `className` | `string` | — | 最后合并 |
| `id` | `string` | — | 挂在标题标签上,给 `aria-labelledby` 用 |
| `children` | `ReactNode` | — | 标题内容 |

## Paragraph

单文件 `ui/Paragraph.tsx`。正文。标签 `p`,字重 `font-normal`,浏览器默认外边距已清掉。

**查阅时机**:加一段说明文字,或准备手写 `<p>` 再拼字号和颜色。

**何时用**:

- 一段正文,要统一字号、次文字色、行高、换行或省略

**何时不用**:

- 页面标题 → [`Heading`](#heading)
- 更浅、更小的辅助说明 → [`Hint`](#hint)
- Markdown 正文 → [`MarkdownView`](#markdownview)

**API**:颜色、行高、`block`、`ellipsis`、`tooltip`、`className` 与 [`Heading`](#heading) 相同。

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `size` | `sm \| md \| base` | `base` | 12 / 13 / 14px |
| `color` | 同 Heading | `fg-2` | 次文字 |
| `leading` | 同 Heading | `normal` | 与 `body` 的 1.5 一致 |

## Hint

单文件 `ui/Hint.tsx`。辅助说明,是 [`Paragraph`](#paragraph) 的薄包装:固定 `size="sm"`(12px)。

**查阅时机**:控件旁或卡片下的一句说明,希望默认就比正文浅、小。

**何时用**:

- 一句不抢正文的说明
- 需要把这句改成错误色等 token 色

**何时不用**:

- 输入框正下方那一行 → [`Input`](#input) 的 `hint`(绝对定位、状态色、占位高度)
- 正文 → [`Paragraph`](#paragraph)

**API**:与 [`Paragraph`](#paragraph) 相同,但没有 `size`。`color` 默认 `fg-3`。错误、警告用 `color="error"` / `color="warning"`,不另做 `status`。

## EmptyState

单文件 `ui/EmptyState.tsx`。一块区域还没有内容时的占位。不写业务文案,图标和句子都由调用方传入。

**查阅时机**:主区、列表或面板在没有数据时要给一句提示,可选再带一个图标。

**何时用**:

- 还没选出内容,需要在区域中间放图标和一句说明
- 列表为空,只要在顶部居中放一句说明、不带图标

**何时不用**:

- 一句跟在控件旁的说明 → [`Hint`](#hint)
- 加载中 → [`DotMatrix`](#dotmatrix) 或 [`LoadingDots`](#loadingdots)
- 需要按钮、插图或多种空态版式 → 调用方自己排,不要把版式塞进这个组件

**API**:

```tsx
<EmptyState icon={<FileIcon />}>请选择要打开的文件</EmptyState>
<EmptyState placement="top">工作目录为空</EmptyState>
```

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `children` | `ReactNode` | — | 文案 |
| `icon` | `ReactNode` | — | 不传就只有文字。图标放大到 32px,颜色跟随文字 |
| `placement` | `'center' \| 'top'` | `'center'` | `center` 铺满父级并水平垂直居中; `top` 贴在内容区顶部、文字水平居中 |
| `className` | `string` | — | 透传到外层 |

**视觉**:`text-sm text-fg-3`,`text-center`。居中时图标与文案间距 `gap-2`。贴顶时 `pt-3`。

## Message

单文件 `ui/Message.tsx`。顶部居中的一条短消息:左侧圆形状态图标 + 右侧一行文字,默认 2 秒后自动消失。封装 `sonner`(队列 / 堆叠 / 计时 / `aria-live`),卡片外壳自己画。

**查阅时机**:要提示一句「已保存 / 失败 / 空间不足」,或者要改消息的图标、停留时间。

**何时用**:

- 操作结果的一句话反馈(成功 / 失败 / 警告 / 信息)
- 不打断操作、不需要用户确认

**何时不用**:

- 需要用户确认 → [`Dialog`](#dialog)
- 错误要一直留在某一轮下面 → 对话里的 `note`（灰色一行）。[`AssistantErrorNotice`](../app/web/src/components/AssistantErrorNotice.tsx) 只提示刚发生的这一次，关掉后不再从历史弹回来
- 表单字段旁的错误 → 输入框自己的 `hint`

**API**:

```tsx
// 组件里:hook
const { show, holder } = useMessage()
show('已保存', { type: 'success' })
show('删除失败', { type: 'error', duration: 5000 })

// 组件外(事件回调、SSE 处理):全局 API
message('已保存')
message.success('已保存')
message.error('删除失败')
message.dismiss(id)
```

| prop / 选项 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `text` | `ReactNode` | — | 一行文字,过长截断 |
| `type` | `'success' \| 'error' \| 'warning' \| 'info' \| 'normal'` | `'info'` | 决定图标和它的颜色 |
| `duration` | `number` | `2000` | 自动消失时间(毫秒) |
| `icon` | `ReactNode` | 类型默认图标 | 覆盖图标 |

`show` 返回消息 id。`message.dismiss(id)` 手动关掉某一条;`message.dismiss()` 全关。

**时长**:默认 2000,来自 `MessageToaster` 的 `duration`。全局改:挂容器时写 `<MessageToaster duration={3000} />`;单条改:`show('…', { duration: 5000 })`。

**容器**:`holder` 就是 `<MessageToaster />`,由使用方渲染,全局只需要一个(容器重复挂载只有第一个生效,不会出现两条一样的消息)。位置固定在视口顶部居中,挂在哪棵树上都不影响位置 —— 它 portal 到 `body`。非 React 的地方(事件回调、SSE)直接用 `ui/Message` 导出的全局 `message`。

**视觉**:卡片宽度**固定 320px**(视口更窄时按 `100vw - 32px` 收),长文本单行截断出省略号。宽度必须一致 —— 收起堆叠时后面几条要靠同宽互相遮住,只露一条底边;宽度一旦自适应,后面那张就会以自己的宽度露出来,看着像一张空卡。底色 `bg-surface`,squircle 裁切 + 1px 内边线(`stroke-white/10`),阴影走 `drop-shadow`(clip-path 会切掉 box-shadow)。左侧 24px 圆形状态图标,文字 `text-md text-fg`。位置固定在视口顶部居中,距顶 24px。

**图标**:实心圆 + 中间符号,在 `icons/index.tsx`:`SuccessCircleIcon` / `ErrorCircleIcon` / `WarningCircleIcon` / `InfoCircleIcon`。默认 `filled`(省略即 true):圆 `currentColor`、符号固定 `#fff`,适合色底上的 Message;传 `filled={false}` 用 evenodd 镂空透底(图标展台 `/icons/color` 实心段这么用)。四条原始路径的圆大小不一(半径 458.8 / 414.5 / 416.9 / 448),图标内部各自做了缩放,统一成半径 456,放在 24px 的框里都是约 21px 的圆。

**配色**:图标本身不带颜色(和其它图标一样走 `currentColor`),颜色写在 `ui/Message.tsx` 的 `TONES` 里由外部控制 —— `success #34C759` / `error #FF3B30` / `warning #FF9500` / `info #007AFF` / `normal #8E8E93`。要换色只改 `TONES`,别往图标里塞颜色,也别去动 `index.css` 的 token(会波及 StatusDot、Input 状态色)。

**堆叠**:同时有多条时,后面的卡片压到前面下面(间距 10px、每层再缩 5%),只露出底边,内容隐藏;鼠标移上去整摞展开。收起时隐藏的是卡片里的内容行,底色留着 —— 这层边就是靠它露出来的。

**踩坑**:

- 图标:`success` → `SuccessCircleIcon`,`error` → `ErrorCircleIcon`,`warning` → `WarningCircleIcon`,`info` / `normal` → `InfoCircleIcon`。要换就改 `ui/Message.tsx` 里的 `TONES`,别在调用方传 `icon` 绕过去。
- 卡片高度 44px,靠 `ResizeObserver` 量出来再生成 squircle 路径;首帧还没量到尺寸,那一帧是普通圆角。

## SwipeToast

单文件 `ui/SwipeToast.tsx`。**可下滑关闭的浮层提示**:卡片下沿烧一根引信表示剩余时间,烧完自动消失;按住卡片往下拖可以提前关掉它。移植自 [react-bits](https://reactbits.dev/micro/swipe-toast)(MIT)的 Swipe Toast,配色改成走项目 token。

**查阅时机**:要一条「用户可以自己划掉」的提示(带撤销动作、能拖走的通知),或评估是否该用 [`Message`](#message)。

**何时用**:

- 需要用户**主动划掉**的提示(操作结果 + 撤销入口)
- 想让「还剩多久消失」可见,而不是突然消失
- 要一条**独立可控**的浮层(不走 `sonner` 队列)

**何时不用**:

- 只要一句「已保存」这种不打断的反馈 → [`Message`](#message)(顶部居中、自动消失)
- 需要用户确认 → [`Dialog`](#dialog)
- 要多条堆叠排队 → [`Message`](#message) 的堆叠已经解决

**API**:

```tsx
<SwipeToast
  title="文件已归档"
  description="按住卡片往下拖可以提前关掉它"
  icon={<CheckIcon />}
  actionLabel="撤销"
  onAction={() => undo()}
  duration={4000}
  placement="inline"        // 'inline' | 'bottom-right'
  onClose={(reason) => { /* 'timeout' | 'swipe' | 'action' | 'close' | 'escape' | 'programmatic' */ }}
/>
```

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `title` | `ReactNode` | `'已归档'` | 主标题,单行截断 |
| `description` | `ReactNode` | — | 副描述,最多两行 |
| `icon` | `ReactNode` | — | 左侧图标,16px 见方 |
| `actionLabel` | `ReactNode` | — | 动作按钮文案。不传就不渲染按钮 |
| `onAction` | `() => void` | — | 动作按钮回调。点完自动关闭(`onClose('action')`) |
| `open` | `boolean` | `true` | 受控开关。置 `false` 收起并回调 `onClose('programmatic')`;再置回 `true` 会重新打开 |
| `onClose` | `(reason: SwipeToastCloseReason) => void` | — | 关闭回调,带关闭原因 |
| `duration` | `number` | `4000` | 自动消失时间(毫秒)。`0` = 不自动消失,也不画引信 |
| `fuse` | `'bottom' \| 'top' \| 'none'` | `'bottom'` | 引信位置。`none` = 不画引信(倒计时照跑) |
| `fuseColor` | `string` | `var(--warning)` | 引信颜色 |
| `swipeDistance` | `number` | `40` | 下滑多少 px 判定为关闭 |
| `pauseOnHover` | `boolean` | `true` | 悬停 / 聚焦时暂停引信 |
| `closeButton` | `boolean` | `false` | 显示右上角关闭按钮 |
| `dismissible` | `boolean` | `true` | 能否下滑关闭 |
| `placement` | `'inline' \| 'bottom-right'` | `'inline'` | 内联(在文档流里)还是固定在视口右下角 |
| `width` | `number` | `356` | 卡片宽度(px)。**固定宽度**,文字再长也只截断、不撑宽卡片;同一摞里的 toast 必须同宽 |
| `radius` | `number` | `12` | 圆角(px) |
| `className` | `string` | — | 透传到外层容器 |

**行为**:

- **引信 = 倒计时**。卡片一条 2px 的渐变线用 WAAPI 从 `scaleX(1)` 烧到 `scaleX(0)`,烧完触发 `onClose('timeout')`。默认画在**下沿**。烧到一半悬停 / 聚焦 / 拖拽 / 标签页切走时**暂停**(四个暂停源:hover / focus / interacting / `document.hidden`)。
- **下滑关闭**:按下后跟手移动,往上拖有阻尼(越拖越沉)。松手时满足「甩动速度 > 0.11 px/ms」或「位移 ≥ `swipeDistance`」就飞出去并淡出,否则弹回原位。
- **入场是「让位」不是「瞬移」**:新 toast 的**槽位高度**从 `0fr` 动画到 `1fr`(`starting:` 变体 + `grid-template-rows` 过渡,200ms),卡片同时从自身高度滑入、淡入。叠成一摞时,容器是底部锚定的,槽位慢慢长出来会把上面的 toast **顶着平滑上移**,不会一帧跳 78px。
- **关闭原因**:`timeout`(烧完) / `swipe`(划掉) / `action`(点了动作按钮) / `close`(点了关闭按钮) / `escape`(按 Esc) / `programmatic`(外部把 `open` 置 false)。
- **键盘**:卡片可聚焦,`Esc` 关闭;焦点环走 `focus-visible:ring-accent`。
- **内联模式**关闭时,外层 `grid-template-rows` 从 `1fr` 收到 `0fr`(200ms),行高不留空位。

**视觉**:

- 卡片:`bg-surface` + `border-border-hover` + 圆角 12px(`radius` 可改),阴影 `0 10px 28px rgba(0,0,0,0.32)`。边框跟 [`Popover`](#popover) / [`Modal`](#modal) / [`Dropdown`](#dropdown) 一档用 `border-border-hover`(`--border` 太暗,和 `--surface` 几乎分不开)。
- **宽度固定**:`w-[var(--st-w)]`(默认 356px),外层 grid 的列写死 `minmax(0,1fr)` —— 不然 `nowrap` 的标题会把 grid 列撑到 max-content,卡片跟着变宽、溢出容器被切掉右边。文字超出只截断,不撑宽卡片。
- 文字:标题 `text-base` + `text-fg` 单行截断;描述 `text-sm` + `text-fg-3`,最多两行(`line-clamp-2`),超出省略。
- 卡片内容整体顶对齐(`items-start`):左侧图标、正文、右侧动作按钮都贴着内容区上沿,按钮不居中。
- 动作按钮复用 [`Button`](#button)(`tone="inverse"`,白底深字),关闭按钮复用 [`IconButton`](#iconbutton)。
- 引信颜色默认 `var(--warning)`,渐变两端透明、中间最亮,烧的方向是从右往左(`origin-left` + `scaleX`)。
- 配色全部走 token,跟随 `data-theme` 切换;没有硬编码色值。

**调用**:统一走 `hooks/useToast`,不要自己摆容器:

```tsx
const { show, dismiss, holder } = useToast()

show({
  title: '文件已归档',
  description: '按住卡片往下拖可以提前关掉它',
  actionLabel: '关闭',      // 手动关掉的入口
  duration: 4000,
  onClose: (reason) => console.log(reason),
})

// 渲染一次,通常挂在页面根部
{holder}
```

| hook 返回 | 类型 | 说明 |
|---|---|---|
| `show` | `(options: ToastOptions) => number` | 弹一条,返回 id。`ToastOptions` = 组件 props 去掉 `placement`(位置由 holder 决定) |
| `dismiss` | `(id: number) => void` | 手动关掉某一条(不等它自己烧完) |
| `holder` | `ReactNode` | 固定在视口右下角的容器,叠着所有打开的 toast。新弹的一条排在下面(离屏幕角最近) |

**引信颜色**:hook 里的 toast 引信默认是 `var(--fg)`(动作按钮 inverse 底的那个白),跟按钮一个色系;组件自己直接用时默认还是 `var(--warning)`。要换就传 `fuseColor`。

**多条同时打开**:hook 内部是一个 id → options 的列表,`show` 追加、`onClose` 移除,不限条数。容器本身 `pointer-events-none`,每条 toast 自己 `pointer-events-auto`,所以空白处照样能点到页面。

**踩坑备忘**:

- 卡片上是 `touch-none` + `select-none`:手指落在卡片上时页面不会跟着滚,这是「跟手拖动」的前提;触摸设备上要滚动页面请避开卡片。
- 入场靠 `starting:` 变体(编译成 `@starting-style`)。**Chrome 117 以下 / Safari 17.5 以下不支持**,这些浏览器上槽位会瞬间展开(叠着的旧 toast 会被瞬移顶上去),属于可接受的降级;`prefers-reduced-motion` 下过渡整个关掉(`motion-reduce:transition-none`)。
- 关掉一条时,剩下的 toast 会随槽位塌陷平滑下移,但最后仍有 **8px 的 snap** —— 那是 flex `gap` 在元素卸载那一刻消失,不是动画问题。
- `duration = 0` 时不画引信(也不会自动消失),别拿它当「常驻提示」用 —— 它仍然占着文档流的位置。
- `open` 受控时,组件内部关闭也会回调 `onClose`;消费方要在回调里把 `open` 置回 `false`,否则会看到「关不掉又立刻回来」。
- 组件**不管队列**。多条同时出现要自己管 key / 位置;统一用 `hooks/useToast`(它已经带了右下角堆叠容器)。
- `placement='bottom-right'` 是 `position: fixed`,挂在任何树上都在视口右下角(right 24px / bottom 24px / `z-50`);同一时刻只能有一条,多条会叠在一起。

## 引用关系(避免循环 import)

```
ui/Expandable       ← ui/DisclosureRow
ui/ShinyText        ← ui/DisclosureRow, ui/TitleRow
ui/MarkdownView     ← components/conversation/ThinkingMessage, AssistantMessage, components/conversation/tools/DefaultTool
ui/DiffView         ← components/conversation/tools/fileChange/FileChangeTool, uidoc/DiffView
ui/TypewriterText   ← (目前无引用,保留供后续纯文本逐字场景)
ui/TitleRow         ← components/conversation/tools/read/ReadTool, uidoc/TitleRow
ui/PathLink         ← components/conversation/tools/fileChange/FileChangeTool
utils/faviconUrl    ← components/conversation/tools/web/WebSearchTool, components/conversation/tools/web/SourceCheckTool, ui/MarkdownView/plugins/source
ui/SiteMark         ← ui/SiteIconRow, ui/SourceChip, uidoc/SiteMark
ui/siteIconSlots    ← ui/SiteIconRow
ui/SiteIconRow      ← components/conversation/tools/web/WebSearchTool, uidoc/SiteIconRow
ui/SourceChip       ← ui/MarkdownView/plugins/source, components/conversation/tools/web/SourceCheckTool, uidoc/SourceChip
ui/GlassIcons       ← (目前无引用,保留供后续应用宫格场景)
ui/AppIcon          ← (目前无引用,保留供后续应用宫格 / 启动页场景)
ui/Editor           ← components/Composer
ui/MonacoEditor     ← extensions/plugins/files/viewers
ui/MessageSurface   ← components/conversation/UserMessage
ui/PaneHeader       ← extensions/plugins/terminal/TerminalView, extensions/plugins/files/FilesView
ui/Popover          ← ui/Tooltip, ui/Dropdown, components/* (按需)
ui/Dropdown         ← ui/ContextMenu, components/ModelPicker
ui/Modal            ← ui/Dialog, components/AddProjectDialog
ui/Dialog           ← hooks/useModal, components/SessionItem
ui/Message          ← hooks/useMessage, uidoc/Message
ui/SwipeToast       ← hooks/useToast, uidoc/SwipeToast
ui/Spinner          ← ui/Dialog
ui/Segmented        ← uidoc/*(各演示页,统一 size="sm")
ui/Tooltip          ← ui/IconButton, ui/Heading, ui/Paragraph（Hint 经 Paragraph）, ui/SiteIconRow, ui/SourceChip
ui/Paragraph        ← ui/Hint
ui/EmptyState       ← extensions/plugins/files/FilesView, extensions/plugins/files/FileTree
ui/IconButton       ← components/SidebarActions, components/ProjectSectionHeader, ...
ui/Resizable*       ← pages/Workspace.tsx
```

约束:

- `ui/` 内部子组件可互相引用(如 `DisclosureRow` → `Expandable`),但**只能引同目录或更低层**(底层 = `icons/`、第三方),不可引 `components/` 或 `hooks/` 里带领域状态的模块。
- `ui/` 组件 import `motion/react` / `streamdown` / `@floating-ui/react` / `prosemirror-*` / `monaco-editor` 等第三方 OK,这是「对内封装第三方」的本职。

## 维护约定

- 新增 `ui/` 组件:**先在决策表加一行** + 反例表里写一条「不要重复造」,再写组件;最后在这里加组件小节。
- 修改已有组件 API:同时更新本文件相关小节 + `web.md` §UI 组件库 表格里的指针行,不要留单边。
- 删除组件:从本文件、决策表、反例表、`web.md` 表格里同步移除;grep 一下全仓 `import { X }` 确认零调用。