# 对话区渲染架构

查阅时机：改对话列表、块类型、贴底滚动、打字机、接历史或实时 `AgentSessionEvent` 时。布局 / token / 四区 shell 仍看 [`web.md`](web.md)。UI 组件(用什么 / 别造轮子)见 [`docs/ui.md`](ui.md);原子组件 API / 视觉细节见 [`web.md` §UI 组件库](web.md#ui-组件库ui)。会话列表、发送、全局 SSE、历史对齐，以及帧通知 / Markdown 节流 / Worker 的边界见 [`web-app.md`](web-app.md)（查阅时机：接服务端会话时）。本文的「明确不做」是渲染层当前不做的事；接入顺序在那篇里。

## 分层

```
history JSON → historyToMessages（Worker，失败则主线程） → runtime.replace
AgentSessionEvent → adaptAgentSession → BlockFeedEvent → runtime.apply
                              │
                              ▼
                   createBlockRuntime()     ← app/web/src/conversation/
                              │
                              ▼
                   ConversationSnapshot
                              │
                   Conversation（持有 runtime，历史 ready 后 replace）
                              │
                              ▼
                   ConversationView          ← 只认 snapshot，不 new runtime
                              │
                   layoutTurns：连续的思考和工具收成探索
                              │
                   renderBlock registry[BlockKind]
                              │
                   User / Explore / Thinking / Tool / Assistant
                              │
                              ▼
                   ui/（MarkdownView, TypewriterText, DisclosureRow, MessageSurface）
```

| 层 | 路径 | 职责 |
|---|---|---|
| 数据层 | [`app/web/src/conversation/`](../app/web/src/conversation/) | `BlockFeedEvent`、判别联合 `BlockSnapshot`、`createBlockRuntime`、`historyToMessages`、`runPhase` |
| 组装 | [`Conversation.tsx`](../app/web/src/components/conversation/Conversation.tsx) | 持有 runtime、订 snapshot、历史 `ready` 后 `replace` 一次 |
| 渲染 | [`components/conversation/`](../app/web/src/components/conversation/) | 按回合把连续的思考和工具收成探索，再按 `BlockKind` 画行。`/chat` 的行在 `chat/ChatView.tsx` |
| 观感 | [`ui/`](../app/web/src/ui/) | 无 user/thinking 词 |

渲染层禁止在 View 里 `createBlockRuntime()`。

## 数据模型

`BlockSnapshot` 按 `kind: BlockKind` 判别。`user-text` / `thinking` / `text` / `note` 的 `data` 是 `{ text: string }`。`tool` 的 `data` 是名字、参数文本、结果文本和 `isError`。类型按 kind 分开。`note` 是助手失败或中断的说明，`text-fg-disabled` 的一行，比正文浅，不进探索组。

块上只保留 `contentPhase` + `data`。已删除 `executionPhase` / `revealPhase` / `snapshotOf`。打字机播放是 Thinking 组件的局部 UI 状态，不回写 runtime。

`ConversationSnapshot`：

- `order` / `byKey`：扁 block 列表（仍用于渲染每一块）
- `messageOrder` / `messages`：按 `messageId` 分组（复制 / 重试 / 间距的前置；按钮未做）
- `runPhase`：会话级 `'idle' \| 'running' \| 'awaiting' \| 'complete' \| 'error'`
- `revision`：每次 emit +1（贴底不再依赖它，列滚动交给 `use-stick-to-bottom`）

还没有任何助手块时活动行是「正在规划下一步行动」（`showAwaiting`），不嗅探「最后一块是 complete 的 thinking」。

## Runtime

`createBlockRuntime()`：`apply` / `replace` / `subscribe` / `getSnapshot`。

- `applyOne` 对 `BlockFeedEvent.type` 穷尽 `switch`；未知事件在类型上是 `never`，运行时丢弃。
- 不按 `startsWith('thinking')` 猜 kind。
- `_delta` 合并到 animation frame，其余立即 flush。
- `run_start` → `awaiting`；思考/正文 `start`/`delta` → `running`；对应 `end` 且 run 仍在进行 → `awaiting`；`run_end` → `complete`；`run_error` → `error`；`replace` → `idle`。

## 扩展一块

1. `BlockKind` 与 `BlockSnapshot` 加成员（自有 `data`）。
2. 若有新事件：`BlockFeedEvent` + `applyOne` 分支。
3. `renderBlock.tsx` 的 `registry: { [K in BlockKind]: ... }` 补渲染器；暂时没 UI 可先指向 `GenericBlock`。
4. 不要把所有块的 `data` 收成 `{ text: string }`。

## 工具专属渲染

工具块按工具名分发渲染。目录 `app/web/src/components/conversation/tools/`：

| 文件 | 职责 |
|---|---|
| `types.ts` | `ToolRendererProps`：`block` + `expandTick` |
| `registry.ts` | 工具名 → 渲染器。目前有 `bash`、`powershell`、`ls`、`read`、`write`、`edit`、`find`、`grep`、`codemode`、`web_search`、`fetch_content`、`get_search_content`、`source_check` |
| `ToolView.tsx` | 总入口。按 `block.data.name` 找专属渲染，找不到走 `DefaultTool` |
| `DefaultTool.tsx` | 默认渲染：工具名当标题，参数纯文本，结果走 Markdown |
| `shell/ShellTool.tsx` | bash / powershell 共用 |
| `ls/LsTool.tsx` | ls 专属 |
| `ls/lsListing.ts` | ls 结果文本的解析：条目、截断提示、计数描述 |
| `read/ReadTool.tsx` | read 专属：一行，不可展开 |
| `read/readArgs.ts` | 从参数取 path / offset / limit，拼 `L起-止` |
| `fileChange/FileChangeTool.tsx` | write / edit 共用 |
| `fileChange/fileChange.ts` | 路径 basename、参数归一、+n/−n、从 details 取 patch |
| `search/SearchTool.tsx` | find / grep 共用：一行，不可展开；hover 浮窗 |
| `search/searchResult.ts` | find / grep 结果文本解析：剥截断提示、路径列表、grep 按文件聚合匹配数 |
| `codemode/CodemodeTool.tsx` | codemode：折叠写调用次数，展开复用已有工具行 |
| `codemode/codemodeCalls.ts` | 从 `details.calls` 取出工具名、截断参数、状态 |
| `web/WebSearchTool.tsx` | web_search：可展开。收起是关键词数量和网站图标，展开是正文段落 |
| `web/FetchContentTool.tsx` | fetch_content：一行标题后直接挂可点 URL |
| `web/GetSearchContentTool.tsx` | get_search_content：收起短描述，展开带边框的 Markdown |
| `web/SourceCheckTool.tsx` | source_check：展开说明，来源胶囊另起一行 |
| `web/webResult.ts` | 搜索正文拆成段落和编号清单、存档短描述、核查 artifact |

加一个工具的专属渲染：写 `tools/<name>/<Name>Tool.tsx`，在 `registry.ts` 加一行，开头标题写进 [`toolOpening.ts`](../app/web/src/conversation/toolOpening.ts)（活动行和折叠行共用）。没登记的工具走默认，不受影响。多个工具名共用同一渲染时（如 bash / powershell → `ShellTool`），在 registry 各挂一行即可。

参数从 `block.data.argumentsText` 里拿，用 `conversation/toolText.ts` 的 `parseToolArguments`（`formatToolArguments` 的逆）。流式期参数是半截 JSON，解析失败返回 `null`，渲染器按「参数还没齐」处理。数据层不为参数单独加字段。

工具结果的 `details`（如 edit 的 `patch`）会进 `ToolData.details`：实时事件从 `tool_execution_end.result.details` / `toolResult.details` 来，历史从 `toolResult.details` 来。没用到的工具有也只是存着。

### bash / powershell

两者共用 `shell/ShellTool.tsx`。折叠时一行「运行 + description」：description 挂 `TrailText`（标题后面更小更淡的辅文），整条标题 `max-w-[60%]` + `truncate`，一行不换行、超长省略。description 没有就不挂（加 description 之前的老会话）。展开后是一张终端样式的卡片：上面命令，下面输出原文，等宽、保留换行、超长滚动。不分成功失败，输出不标红。提示符按工具名：`bash` 用 `$ `，`powershell` 用 `PS> `。

卡片沿用代码块那套：背景同页面（`bg-app`）+ `border-border` + 8px 圆角。别换成 `bg-surface`——`--surface`(#2b2b2b) 和 `--border`(#2a2a2a) 几乎同色，边框会看不见。

主项目（`components/conversation/ToolMessage.tsx`）和 `/chat` 页都走 `ToolView`，bash / powershell 两边一致。

### ls

折叠时一行「查看资源 + 计数」：计数按条目后缀分文件与文件夹（目录带 `/`），写成「N 个文件，M 个文件夹」，某一类是 0 就不写那一段。计数挂 `TrailText`，整条标题 `max-w-[60%]` + `truncate`。展开后是一张卡片，同 bash 那套边框：上面一行路径，下面每行一个条目。路径取参数里的 `path` 原样（相对路径就显示相对路径），没传就写「当前工作路径」，不解析绝对路径。条目里目录带 `/` 后缀，颜色比文件亮一档。工具追加在结果末尾的截断提示（`[500 entries limit reached. Use limit=1000 for more]`）单独一行，黄色。

没有条目就没有可展开的内容：这一行禁用（不展开、没箭头），描述用结果里的原文（空目录是 `(empty directory)`）。工具出错时描述不挂，展开看卡片里的错误文案。

条目和计数都从结果文本推：ls 不用 `details`，用 `tools/ls/lsListing.ts` 的 `parseLsListing` 解析 —— 先剥掉末尾的 `\n\n[...]` 提示块（那不是条目），正文是 `(empty directory)` 就是空目录，否则按行拆。计数用同文件的 `describeLsEntries`。

### write / edit

共用 `FileChangeTool`。折叠时一行「编辑 + 文件名 + +n/−n」：文件名是 path 的 basename，挂 [`PathLink`](ui.md#pathlink)（hover 下划线；点击目前 `console.log` 完整 path，打开文件以后再接）。整条标题 `max-w-[60%]` + `truncate`。`+n` / `−n` 用 success / error 色，减号 U+2212；某一侧是 0 且另一侧大于 0 就不画那一侧。

展开后是 `bg-app` + `border-border` 卡片里的 [`DiffView`](ui.md#diffview)，关掉文件头（文件名和统计已在标题行）：

- **write**：参数里的 `content` 当整文件新增（`versions`，`old: null`）。`+n` 按 content 行数算。流式期参数齐了就能预览。
- **edit**：用 `details.patch`（标准 unified patch）。没有 patch 又没有错误时这一行禁用。基座还带 `details.diff`（带行号的展示串），不要喂给 DiffView。

出错时展开看 `resultText`（`text-error`）。

### read

一行「查看文件 + 文件名和行号」，走 [`TitleRow`](ui.md#titlerow)，不可展开，没有箭头。文件名是 path 的 basename，和行号拼成同一段说明。行号写成 `L起-止`：`offset` 和 `limit` 都没有（含 `null`）就不写；只有 `limit` 时起点按 1；只有 `offset` 时只写起点；都有时终点是 `offset + limit - 1`。整行可点，热区占满行宽，不换行。hover 时标题和说明都变亮，标题仍更亮。说明太长时省略，标题不裁。点击目前 `console.log` 完整 `path`、`offset`、`limit`，打开文件以后再接。`expandTick` 忽略，活动行点「定位」不会展开这一行。流式期参数还是半截 JSON 时只显示「查看文件」，标题 `shimmer`。

### find / grep

两者共用 `search/SearchTool.tsx`。一行「搜索文件|搜索内容 + pattern」，走 [`TitleRow`](ui.md#titlerow)，不可展开，没有箭头。说明只挂参数里的单个 `pattern`（含 `|` 仍是一条），单行省略。流式期参数未齐时只显示标题，标题 `shimmer`。`expandTick` 忽略。

有 `resultText` 时整行 hover 出 [`Popover`](ui.md#popover)（`trigger=hover`、`interactive`）：

- 有文件 → 可滚动列表（约 10 行高，全局主题滚动条，不预留 gutter，避免左右不等宽；浮窗 `p-1` 左右内边距，行 `rounded-sm` + `cursor-pointer`）。每行固定 `FileIcon` + 文件名（basename）；grep 另挂 `-- N 匹配`（按文件聚合 `path:line:` 匹配行，忽略 `path-line-` 上下文）。点击目前 `console.log` 完整 path（及 matchCount）。
- 无匹配或错误 → 浮窗内一行展示工具返回原文（如 `No files found matching pattern` / `No matches found`；错误用 `text-error`），不另造文案。

结果从文本推：`tools/search/searchResult.ts` 的 `parseFindResult` / `parseGrepResult` —— 先剥末尾 `\n\n[...]` 提示块，再拆路径或聚合匹配。

### codemode

折叠时一行「编排 + N 个工具」，N 是 `details.calls` 的条数。没有调用时这一行禁用。展开后每个嵌套调用按工具名走已有专属渲染（没有的走 `DefaultTool`），参数用 `calls[].args`。`calls` 没有结果正文和 `details.patch`，所以 bash 输出、ls 条目、edit diff 对不齐直接调用。嵌套的 `codemode` 不再套一层编排。

### web_search

可展开。收起行是「搜索网络 + N 个关键词」，一个关键词也写成「1 个关键词」。关键词悬停出浮窗，每个关键词一行。参数还是半截 JSON 时只有标题，标题扫光。

右侧是 [`SiteIconRow`](../app/web/src/ui/SiteIconRow.tsx)：来自正文 `**Sources:**` 编号清单（`1. 标题` 下一行 URL），一条结果一个图标，不去重。图片地址由调用方用 [`faviconUrl`](../app/web/src/utils/faviconUrl.ts) 从页面 URL 拼成源站 `/favicon.ico`，作为 `src` 传入；`src` 为 `null` 或加载失败时用名称首字的圆标。组件本身不拼图标地址。单行重叠，靠后的盖在上面，悬停散开，不在旁边写站名。`max={10}`，最多 10 个圆（含末尾数字），多出来的收进 `+N`，悬停 `+N` 在浮窗里铺开其余站点。箭头跟在这一排后面。行宽不够时仍会再收成 `+N`。每颗的 Tooltip 是站点名称。点击图标新标签打开对应 `http(s)` 地址，点击停在图标行上，不触发行的展开收起。

展开后不渲染 `**Providers used:**`、`## Query:`、编号清单，以及文末的 `responseId` 取回指引。剩下的正文保持原有换行和围栏，整段交给 `MarkdownView`。每一条结果开头单独的 `#` 去掉，后面的字按普通文本画；下一条结果前面插入 `---`。单独一行的 `Source: 名称 (url)` 换成行内指令 `:source[名称]{url="https://..."}`（[`sourceDirective`](../app/web/src/ui/MarkdownView/plugins/source/remark.ts)）。MarkdownView 的 [`plugins/source`](../app/web/src/ui/MarkdownView/plugins/source/index.ts) 把它画成 [`SourceChip`](../app/web/src/ui/SourceChip.tsx) 的 `sm`：胶囊高度等于左侧圆图直径，圆图贴左，名称在右；悬停文案是这条 URL。点击默认新标签打开。围栏里的同一行不替换。执行中的进度句没有正文，这一行不可展开。

### fetch_content

[`TitleRow`](ui.md#titlerow)，不可展开。标题后面直接写请求的 URL，多个并排，过长省略。`http(s)` 地址悬停出下划线，点击新标签打开。不展示正文。

### get_search_content

可展开。收起行是「读取存档 + 说明」。说明按标题、URL、查询词、`responseId` 前 8 位依次取。没有结果时这一行禁用。展开后是 `bg-app` + `border-border` 卡片里的 [`MarkdownView`](ui.md#markdownview)，正文是 `resultText`，最高 360px，超出滚动。出错时卡片里是 `text-error` 原文，不走 Markdown。

### source_check

折叠时一行「核查 + claim」。展开后上面是 `artifact.claims[0].rationale`（没有就用 status）。`artifact.sources` 里的每条来源另起一行，用 [`SourceChip`](../app/web/src/ui/SourceChip.tsx) 的 `sm`：名称是 title（没有就用 URL），圆图由 [`faviconUrl`](../app/web/src/utils/faviconUrl.ts) 从页面地址拼成。一行放不下就换行。悬停文案是这条 URL。点击 `http(s)` 地址新标签打开。没有说明也没有来源时这一行禁用。

## 滚动与流式出现

- 对话列贴底：[`use-stick-to-bottom`](https://www.npmjs.com/package/use-stick-to-bottom) 的 `StickToBottom`（在 `Conversation.tsx`）。滚动容器是 `container-type: size`。每一轮一层，最后一轮（用户消息到列表末尾，含后面的回复和活动行）`min-height: 100cqh`。短回复时贴底把这层顶对齐视口顶，回复在上半、下面留白。这层有 `padding-bottom: 40cqh`（算在 `min-height` 里）：回复超过一屏后，滚到底时末尾停在视口大约往上四成的位置，下面仍是空白，不贴输入框。没有用户消息时不包这层。初次载入、打开历史、流式增高用 `instant`。只在消息条数加一且末尾是用户消息时，`resize` / `initial` 用弹簧（`damping` 0.85、`stiffness` 0.04、`mass` 1.2），把这一轮顶上去，约 800ms 后恢复 `instant`（库里这次弹簧只保留 350ms，提前改回会把没滚完的距离瞬间补上）。用户上滑暂停、滚回底部恢复；发送时若已经不在底部，`scrollToBottom('instant')` 先拉回当前底部。不上虚拟列表。贴底时滚动视口底边有一条 `h-20`（80px）的渐隐，绝对定位、不占高度，左右各让出 8px（与滚动条同宽，不盖住右侧滚动条），从透明收到 `--app`，字滚过底边时变淡。空态输入框居中时没有这层。
- 每一轮（一条用户消息和它后面的回复）单独一层。用户消息在这一层里 `sticky top-0`，气泡实底、宽度 100%，滚到贴顶吸住，背后的正文不会从气泡上方露出来；下一轮滚到顶时这一层结束，前一条被顶走。助手消息不吸。
- 流式正文只做透明度：`fadeIn`（0→1，200ms，`ease-out`），没有位移。交给 streamdown 的是 `defaultFeed` 切出的前缀，不是已收到的全文；`stagger: 0`，这一拍新到的字一起淡入。已经画在屏幕上的块（历史、切回来、默认收起的思考）不重播。流结束立刻显示最终文本，淡入停。眼前流过的块结束后仍走分块 DOM。代码块内部滚动由 `isAnimating` + `MarkdownView` 外壳 `max-height: 400px` 处理。`pre` 里的字 streamdown 不包淡入，只是出现。
- [`TypewriterText`](../app/web/src/ui/TypewriterText.tsx)：grapheme 按前缀增量缓存；只在 `playing` 且未追上时 rAF；追上停帧。`playing={open && streaming}`，折叠时不跑。不再用于助手正文。

## 历史与实时

打开会话：`SessionContext.messages`（热会话已含还没落盘的那条）→ `historyToMessages`（Worker，失败则主线程）→ `runtime.replace`。若客户端还留着最近一次助手 `message_update`，且 history 里没有这条，`replace` 之后先补上，再 `apply` 实时事件。放行后目录仍是 running、runtime 却是 idle 时调用 `resumeLive`：末尾没结果的块重新打开，已有结果的工具保持结束，`note` 保持结束。正文或思考增量带了截至目前的全文时，缺块也按全文建出来。消息有字符串 `id` 用它，否则用 `t` 加 `timestamp`。用户消息里的 `image` 这一版不进文本块，后面单独做块。`toolCall` 成为 `tool` 块，随后的 `toolResult` 按 `toolCallId` 写回；`system` 跳过。助手 `errorMessage` 收成该条末尾的 `note`，画在这一轮下面，灰色一行，不进「规划探索」。输入框上方的弹层只跟当场的实时事件走，打开历史不再恢复。见 [`web-app.md`](web-app.md) 模块 7。

实时：`AgentSessionEvent` → [`adaptAgentSession.ts`](../app/web/src/conversation/adaptAgentSession.ts) → `BlockFeedEvent` → `runtime.apply`。`agent_end` 不把这一轮收成结束，要等 `agent_settled`。

## 打磨 UI

数据层（`src/conversation/`）不要为观感加字段。改外观按层下手：

| 要改的 | 改哪里 | 不要改 |
|---|---|---|
| Markdown 排版、代码块、流式样式 | `ui/MarkdownView/`（见 [`docs/ui.md`](ui.md#markdownview)） | runtime / snapshot |
| 思考块 Markdown 化(流式 / 静态) | `ThinkingMessage.tsx`(调用 `MarkdownView`,`mode` / `isAnimating` 跟随 `streaming` + `open`) | 不要让 `MarkdownView` 知道 user / assistant |
| 高度过渡容器 | `ui/Expandable.tsx`(见 [`ui.md#expandable`](ui.md#expandable)) | 不要为单处使用装 `framer-motion` 的 `AnimatePresence` |
| 折叠行 + chevron + 标题扫光 | `ui/DisclosureRow.tsx` + `ui/ShinyText.tsx`(见 [`ui.md#disclosurerow`](ui.md#disclosurerow) / [`#shinytext`](ui.md#shinytext)) | 思考策略文案(仍在 `ThinkingMessage`);不要把开合状态塞进 snapshot |
| 用户气泡外壳 | `ui/MessageSurface/`(见 [`ui.md#messagesurface`](ui.md#messagesurface),无角色词)+ `UserMessage.tsx` 的对齐/间距 | 不要在 Surface 上加 user/assistant 语义 |
| 思考行交互与默认开合 | `ThinkingMessage.tsx` | 不要把开合状态塞进 snapshot |
| 工具行的外观、某个工具的专属渲染 | `components/conversation/tools/`(见上文「工具专属渲染」) | 不要把工具名判断塞进 runtime / snapshot |
| 列表间距、探索分组、活动行 | `ConversationView.tsx`（外壳在同目录的 `ExploreGroup.tsx` / `ActivityLine.tsx`；`/chat` 的行仍在 `chat/ChatView.tsx`） | 两边共用活动行，不再画「生成中」。贴底在 `Conversation.tsx` 的 `StickToBottom` |
| 色/字号/圆角 token | `src/index.css` + [`design-system.md`](design-system.md) | 不要在块组件里写死 hex |

> 任何 ui 组件的「何时用 / 何时不用 / API」,查 [`docs/ui.md`](ui.md);不在本表重复。

消息间距（`/chat` 的 `chat/ChatView.tsx` 和正式页 `components/conversation/ConversationView.tsx` 同一套）：用户消息与其它块之间 20px（容器 `gap-5` + 用户段 `mb-2.5`），助手回复内部相邻块 10px（`gap-2.5`），末块到活动行也是 10px，回合之间 20px。`ExploreGroup` 组内行距仍 2px，不动共享组件。

思考块：默认收起；历史与流式都可展开/收起；标题固定为「思考」，流式时仍走 `ShinyText`(由 `DisclosureRow.blinking` 控制);`isAnimating={open && streaming}`。正文用 `markdown-view--dim`（`--fg-disabled` 混 28% `--fg-3`，比纯禁用色略亮，仍暗于「思考」标题）。箭头 `chevron="hover"`：收起时只有悬停才显示，展开后常显；再收起且指针不在行上时立刻消失。连续的思考和工具在回合里收成一组「探索」（`conversation/explore.ts`），默认收起；展开后里面仍是思考行和每个工具行，工具行同样可展开：没有专属渲染的工具参数是纯文本，结果走 Markdown，`isError` 用 `text-error`；有专属渲染的按工具名走自己的形态（bash、powershell、ls、read、write、edit、find、grep、codemode、web_search、fetch_content、get_search_content、source_check 见上文「工具专属渲染」；read / find / grep / fetch_content 这一行不能展开）。正式页和 `/chat` 共用探索外壳（`components/conversation/ExploreGroup.tsx`、`ActivityLine.tsx`，规则在 `conversation/exploreChrome.ts`）。从第一块起就放进「探索」，标题固定为「规划探索」；两块及以上且工具数大于 0 时旁边写「N 个工具」。下面另有一行当前活动，与上一块的间距和块间距相同，替换「生成中」：还没有任何块、或当前块已经结束但下一步还不明时，是「正在规划下一步行动」；正在进行的那一块才显示「思考」，或该工具专属行的开头标题（没有专属渲染的仍用工具名），点它展开上面那组并滚到对应行。探索组展开时，外面不再重复组里正在进行的那一行。这一轮结束后活动行消失；只剩一块时不再包「探索」。正式页的行是 `ThinkingMessage` / `ToolMessage`，`/chat` 的行仍是 `ChatView` 自己的。`Composer` 的发送接到 `sendConversation`：没有会话就创建，已有则续发。生成中输入为空时圆按钮是停止；有字再发只进前端队列，当前回复结束后按顺序自动发。队列里的立刻发送会先停掉当前回复再发那一条，取消只删掉这一条。

## 明确不做

- 虚拟列表
- 复制 / 重试按钮（分组已在 snapshot 里）
- 命令审批、文件回滚。（按工具名定制渲染已开始做，见上文「工具专属渲染」）用户消息和工具结果里的图片这一版不进文本，后面单独做块。助手 `errorMessage` 在对话列里是灰色 `note`；`AssistantErrorNotice` 只提示当场这一次，不从历史恢复
- 把 `revealPhase` 接回 runtime
- 把 `src/conversation/` 数据层并进 `components/conversation/`（与 UI 分目录；职责见上文分层）
