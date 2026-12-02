
## 目录约定
- `tmp/` — 项目本地临时文件&脚本；**不使用系统全局tmp目录**，目录已加入git忽略
- `script/` — 项目脚本
- `docs/` — 项目文档
- `test/` — 测试文件

## 专有名词
- **基座** — 当前项目依赖的 pi 开源库，运行时包是 `@earendil-works/pi-ai`、`@earendil-works/pi-coding-agent`。
- **pi 源码** — 仓库根目录 `pi/` 里的官网实现，只读查阅。根目录已忽略 `/pi/`。不改、不提交。
- **样式广场** — `playground/`。

## 编码原则
1. 组件保持模块化，遵循关注点分离。
2. 优先选用成熟、持续维护的开源库；无充分理由禁止重复造轮子。
3. 优先复用项目已有依赖能力，确认现有方案无法满足后，再引入新包或自研实现，禁止默认假定库不具备对应能力。新增 npm 包之前，先说明包名和原因（现有依赖为什么不够），等用户明确同意后再改 `package.json`、锁文件或执行安装。未同意禁止安装。

## 交互执行规则
4. 资料模糊、用户输入存在矛盾或冲突时，必须先提问确认，禁止直接执行。
5. 执行过程存在疑问应当及时提问，禁止主观假设。
6. 未经用户明确指示，禁止主动 `git commit` / `push` / 创建 PR / `git tag` 等写入远程的操作。所有改动留在工作区，等用户确认后再提交。
7. 每个项目的开发服务只启动一次，禁止同一服务再占一个新端口。需要跑服务时，先检查当前项目是否已在运行（看已有终端，或按该服务的固定端口查监听进程）。已在运行则直接复用，不要再执行启动命令。未运行时只给出对应命令（如 `pnpm dev`、`pnpm start`、`pnpm dev:web`、`pnpm dev:server`），由用户手动启动，代理不得自行拉起。`pnpm dev` 与 `pnpm start` 都会先起 server 再起 web。
8. 验证界面用 `ego-browser`（`ego-browser nodejs` 跑脚本，Page API 不是 Playwright，细节先跑 `ego-browser skill`）。要看的页面在 dev server 上；服务没起就按上一条让用户起。

## 开发记录规范
1. 所有实现必须配套对应文档。
2. 记录方式：
   - 内容简短：直接写入当前文档；
   - 内容较多：在`docs/`目录新建文档存储，在当前文档标注引用文档路径、内容描述、查阅时机。
3. `docs/` 目录下的文档可相互引用：跨文档引用时使用相对路径（如 `[xxx 详情](../xxx.md)`），并在引用处注明被引用文档的内容描述与查阅时机，便于交叉查阅与维护。
4. `docs/` 记的是当前方案或当前实现。有的只是临时做法。实现改了，文档要跟着改。文档不是必须照做的合同。遇到问题或更合适的做法就提出来，用代码和测量核对。不因为文档写过就沿用，也不为了迎合已写的结论而放弃更合适的做法。

## 文档索引

- [`docs/web-app.md`](docs/web-app.md) — `app/web` 接入会话与对话的顶层设计：目录 / 当前会话 / 草稿、SSE 与历史对齐、发布与 Markdown 绘制拆开、Worker 与空闲时间的边界、可逐块做的模块。查阅时机：接会话列表、发送、全局 SSE、历史回放，或改帧通知、Markdown 节流、Worker 时。块怎么画仍看 [`docs/web-conversation.md`](docs/web-conversation.md)。
- [`docs/workspace-package.md`](docs/workspace-package.md) — `packages/` 里的包如何用 `exports` 在开发时指向源码、在默认入口指向 `dist`。消费方可以是 web，也可以是 server 或其他服务。查阅时机：把一段实现抽成工作区包、改包的 `exports` 或 tsdown 产物扩展名时。
- [`docs/md-editor.md`](docs/md-editor.md) — `@relax/md-editor` 总览：公开出口、`MdEditor` 的受控和模式、目录，以及测试页 `app/mdplayground` 怎么接。查阅时机：接这个包、改外壳或测试页、或找该看哪篇分文时。构建入口仍看 [`docs/workspace-package.md`](docs/workspace-package.md)。
- [`docs/md-editor-schema.md`](docs/md-editor-schema.md) — 节点、mark 和 `DocJson`。查阅时机：加一种块或 mark、改 attrs，或在包外组装 JSON 时。
- [`docs/md-editor-markdown.md`](docs/md-editor-markdown.md) — Markdown 进 `DocJson`、序列化写成什么、哪些语法被丢掉。查阅时机：改导入导出，或改测试页示例时。
- [`docs/md-editor-input.md`](docs/md-editor-input.md) — 编辑态和阅读态的插件、命令键、输入规则、颜色浮层、定界符。查阅时机：改快捷键、行首语法、链接点击、任务勾选或上色时。
- [`docs/md-editor-code.md`](docs/md-editor-code.md) — 代码块两套 DOM、语言表、`Select`、高亮、Mermaid。查阅时机：改围栏、语言按钮或高亮时。
- [`docs/md-editor-react-view.md`](docs/md-editor-react-view.md) — 节点和 mark 共用的 React 外壳：`contentDOM` 槽、更新、事件。查阅时机：给一种节点或 mark 加 React 视图，或在别处复用这层时。围栏和预览仍看 [`docs/md-editor-code.md`](docs/md-editor-code.md)。
- [`docs/md-editor-theme.md`](docs/md-editor-theme.md) — `theme` / `themes`、token，以及正文、列表、代码块和下拉的样式。查阅时机：改亮暗色、局部覆盖，或改 `.mded` 外观时。
- [`docs/web.md`](docs/web.md) — `app/web` 的 Tailwind / 设计 token 接入、Cursor 风四区布局、Composer 视觉规格。查阅时机：在 `app/web/` 下改 Tailwind 配置、调设计 token、改 URL 路由、改三栏尺寸、改 Composer / Setting / Sidebar 外壳时。文件类型图标哪些已有、哪些待补见 [`docs/file-icons.md`](docs/file-icons.md)。原子组件的「何时用 / API / 视觉」在 [`docs/ui.md`](docs/ui.md)。对话区渲染架构见 [`docs/web-conversation.md`](docs/web-conversation.md)。会话与 SSE 的接入顺序见 [`docs/web-app.md`](docs/web-app.md)。右侧扩展区插件、壳层 tab、FsApi/PtyApi 见 [`docs/web-extension.md`](docs/web-extension.md)。
- [`docs/web-setting.md`](docs/web-setting.md) — 全屏 Setting 侧栏四项平级导航（去掉两段成组）、通用/外观 ThemeSelector/模型/代理模块范围、`/api/settings` 与 `/api/profile`、模型提供商对接、跨分类搜索。查阅时机：改 Setting 侧栏 nav、接用户名与头像、模型双源与 Composer 对齐、做出队/中止策略表单，或新增一项配置（必须同时登记 `SETTING_ENTRIES` 和锚点）时。
- [`docs/web-conversation.md`](docs/web-conversation.md) — 对话区分层、`BlockSnapshot` 判别联合、runtime、滚动/打字机约定、历史替换与实时 `AgentSessionEvent`、打磨 UI 改哪一层、工具专属渲染（按工具名分发的目录与注册表）。查阅时机：改对话列表、块类型、贴底滚动、打字机、消息观感，给某个工具单独做渲染，或改 history / 实时事件适配时。
- [`docs/ui.md`](docs/ui.md) — `app/web/src/ui/` 组件库的唯一详细文档。决策表、反例、每个组件的「何时用 / 何时不用 / API / 视觉 / 踩坑 / 查阅时机」全部在此。查阅时机：在 `app/web` 下新增 / 调用 UI 组件、为某需求选组件、判断「该不该自己写」、查阅组件完整 API 时。
- [`docs/web-extension.md`](docs/web-extension.md) — 右侧扩展区插件架构：编译期 registry、唯一一层壳层 tab、`reuseKey`、空态策略、FsApi / PtyApi（文件走 `/api/fs` 与 `/ws/fs`，终端走 `/ws/pty`）。查阅时机：新增插件、改欢迎页 / tab 条、改关最后一 tab 是否收起、改文件树或终端适配时。文件怎么读、什么进编辑器见 [`docs/web-fs.md`](docs/web-fs.md)。命令的注册和调用不在这篇里，见 [`docs/extension-commands.md`](docs/extension-commands.md)。
- [`docs/extension-commands.md`](docs/extension-commands.md) — 全站命令总线：谁可以注册、`CommandMap` 怎么扩充、同步和异步怎么调用、终端三条命令的参数和返回值。查阅时机：注册命令、从页面或其它模块调用命令、或给仓库外插件接这张表时。壳层 tab 仍看 [`docs/web-extension.md`](docs/web-extension.md)。
- [`docs/web-fs.md`](docs/web-fs.md) — 前端文件系统的当前实现：目录列表里的大小、哪些类型进 Monaco、16 MiB 读前拦截、打不开时的居中文案。查阅时机：改文件预览、读取判定、或支持的文件类型时。服务端接口仍看 [`docs/server-fs.md`](docs/server-fs.md)。
- [`docs/server.md`](docs/server.md) — `app/server` 的整体规划：`.relax` 数据根、能力剖面、性能上限、pi SDK 该用哪个入口、源码目录怎么拆。查阅时机：改服务端、定数据目录、接会话 / 文件同步 / 终端之前。对接 pi 时先看仓库里 `pi/packages/coding-agent` 的源码（运行时 `@earendil-works/pi-coding-agent@^1.5.0`），不要只凭该文档的摘要。改服务端行为时同步改这篇文档。已实现清单在 [`docs/server-implemented.md`](docs/server-implemented.md)。
- [`docs/server-implemented.md`](docs/server-implemented.md) — `app/server` 当前已经能用的功能，标题加编号列表。查阅时机：想看服务端现在做到哪、对照联调页时。改服务端行为时和 [`docs/server.md`](docs/server.md) 一起改。
- [`docs/server-sqlite.md`](docs/server-sqlite.md) — `relax.sqlite`：`projects` / `sessions` 表结构、软删除与序号。查阅时机：改表、项目登记或会话索引时。
- [`docs/server-custom-providers.md`](docs/server-custom-providers.md) — 自定义提供商：`models.json` 持久化、`/api/custom-providers*`、表单字段与和内置填 key 的行为对齐。查阅时机：接 Ollama / LM Studio、改自定义提供商 API，或做前端配置表单时。
- [`docs/server-fs.md`](docs/server-fs.md) — 后端文件系统按功能点写：列出、元信息、读、写、建目录、删除、监听。每点含功能说明、接口说明、使用说明。查阅时机：改 `/api/fs` 或 `/ws/fs`，或要核对某种请求会返回什么时。服务端总览仍看 [`docs/server.md`](docs/server.md)。
- `app/agenttest/` — agent CLI 试验场，订阅 `AgentSessionEvent` 打到终端，用于研究事件流。需要 `MINIMAX_API_KEY` env。查阅时机：调试 `session.subscribe`、看 `message_update` 的 `text_delta`、或临时跑单次 prompt 验证 agent 输出时。
- [`docs/agents/issue-tracker.md`](docs/agents/issue-tracker.md) — issue 以 markdown 放在 `.scratch/<feature>/`。查阅时机：创建或读取 ticket、spec，或 skill 说 publish / fetch issue 时。
- [`docs/agents/triage-labels.md`](docs/agents/triage-labels.md) — 五个分诊角色到标签字符串的对照。查阅时机：给 issue 打分诊状态时。
- [`docs/agents/domain.md`](docs/agents/domain.md) — 领域文档是单上下文：根目录 `GLOSSARY.md` 与 `docs/adr/`。查阅时机：探索代码前要读术语或 ADR，或 skill 要消费领域文档时。

## Agent skills

### Issue tracker

Issues live as markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical roles, label string equals role name: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.