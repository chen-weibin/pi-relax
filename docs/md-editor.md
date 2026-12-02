# `@relax/md-editor`

当前实现。包在 `packages/md-editor`，包名 `@relax/md-editor`。运行时文档是 ProseMirror 的 `DocJson`，不是 Markdown 字符串。Markdown 只在导入时用。

查阅时机：接这个包、改 `MdEditor` 外壳，或改测试页 `app/mdplayground` 时。构建的 `exports`、开发读源码还是读 `dist`，见 [workspace-package.md](workspace-package.md)（查阅时机：改包入口或 tsdown 扩展名时）。这篇只记这个包比那份通用约定多出来的部分。

分文：

- [md-editor-schema.md](md-editor-schema.md) — 节点、mark 和 `DocJson`。查阅时机：加一种块或 mark、改 attrs，或调用方要组装 JSON 时。
- [md-editor-markdown.md](md-editor-markdown.md) — `markdownToDocJson` 收什么、序列化写成什么、哪些语法被丢掉。查阅时机：改导入导出，或改测试页示例时。
- [md-editor-input.md](md-editor-input.md) — 编辑态和阅读态的插件、命令键、输入规则、颜色浮层、定界符。查阅时机：改快捷键、行首语法、链接点击、任务勾选或上色时。
- [md-editor-code.md](md-editor-code.md) — 代码块、语言表、语言下拉 `Select`、代码高亮、Mermaid。查阅时机：改围栏、语言按钮或高亮时。
- [md-editor-react-view.md](md-editor-react-view.md) — 节点和 mark 的 React 外壳：`contentDOM` 槽、更新、事件。查阅时机：给一种节点或 mark 加 React 视图，或改这层挂法时。代码块和 Mermaid 怎么用它见 [md-editor-code.md](md-editor-code.md)。
- [md-editor-theme.md](md-editor-theme.md) — `theme` / `themes`、token 和 `.mded` 样式。查阅时机：改亮暗色、局部覆盖，或改正文、列表、代码块外观时。

## 公开出口

`src/index.tsx` 导出：

| 名字 | 种类 |
| --- | --- |
| `MdEditor` | 组件 |
| `markdownToDocJson` | 函数，Markdown 进 `DocJson` |
| `DocJson` | 类型 |
| `EditorCommand`、`Keybindings`、`MdEditorMode` | 类型 |
| `MdEditorTheme`、`MdEditorThemeTokens`、`MdEditorThemes` | 类型 |

不导出 `EditorCore`、`createEmptyDocJson`、`docJsonToMarkdown`、schema、`Select`。调用方要 Markdown 字符串时，包外没有出口；测试页存的是 `DocJson`。

`MdEditor` 的 props：

| prop | 默认 | 作用 |
| --- | --- | --- |
| `theme` | `'light'` | `'light' \| 'dark'`，写到外壳 `data-theme` |
| `themes` | | 按当前主题局部覆盖 token，见主题分文 |
| `mode` | `'edit'` | `'edit' \| 'read'` |
| `placeholder` | `请输入...` | 写成外壳变量 `--md-editor-placeholder`（`JSON.stringify`，给 `content` 用） |
| `value` | | `DocJson`。不传时用内部空文档 |
| `onChange` | | 文档变化时交出新的 `DocJson` |
| `keybindings` | | 按命令替换键，见输入分文 |
| `className` | | 接在外壳 class 后面 |
| `style` | | 写在主题变量之后，同名项以传入的为准 |

外壳 class 是 `flex min-h-full flex-col`。挂载节点是 `flex min-h-full flex-1 flex-col`，并让 `.mded` `flex-1`。组件自己 `import './styles/base.css'`，使用方不引 CSS。没有命令式 ref，外部调不到 `focus`。

`value` / `onChange` 的约定：

- 第一次渲染的 `value` 只在构造时读一次。之后父组件传入一份新对象才 `setValue`。
- `onChange` 交出的那份对象被记下来。父组件把同一引用传回来时不 `setValue`，选区和撤销栈留着。深拷贝或 `JSON.parse` 出的新对象会整篇换上，选区和撤销栈从头算。
- `value` 从缺省变成一份 `DocJson` 时会 `setValue`。之后再把 `value` 改回 `undefined` 不会清空，编辑器留在上一份文档。
- `setValue` 不走 `onChange`。

`mode`、`keybindings`、`theme`、`placeholder` 的变化不重建编辑器。阅读态不可编辑，不触发 `onChange`。切到阅读态会卸下 history，撤销栈丢掉；切回编辑态栈是空的。阅读态调用的 `keybindings` 只记着，回到编辑态再生效。

现在没有工具栏。改块、mark 走快捷键和输入规则。

## 目录

```
src/MdEditor.tsx          外壳
src/theme.ts              token 名到 CSS 变量
src/styles/               base.css、light.css、dark.css
src/icons/                表格减号、加号、对齐。笔画 2px，端点圆角铺满
src/ui/Select.ts          下拉，不从包入口导出
src/editor/EditorCore.ts  挂载、取值、换文档、换键、换模式
src/editor/schema.ts      Schema
src/editor/types.ts       DocJson / BlockJson
src/editor/json.ts        Markdown 进出
src/editor/nodes/         一种节点一个文件
src/editor/marks/         一种 mark 一个文件；color.ts 只做十六进制归一
src/editor/plugins/       输入、键、占位、任务、链接、颜色、定界符、表格视图、代码块视图、Mermaid 视图、图片视图、代码高亮
src/editor/mermaidRender.ts  预览渲染，动态加载 mermaid
src/editor/codeLanguages.ts
src/editor/reactNodeView.ts  节点和 mark 的 React 外壳，见 react-view 分文
```

节点文件和 mark 文件只放规格和 JSON 类型。输入规则、快捷键、Markdown、NodeView 不放进去。

`EditorCore` 不导出。`getValue()` 是当前 `DocJson`。`setValue` 新建一份 state。`setKeybindings` 和 `setMode` 走 `reconfigure`。编辑态 `contenteditable` 为真。`dispatchTransaction` 在 `docChanged` 时调用 `onChange`。

## 谁在用

仓库里只有 `app/mdplayground` 依赖这个包。`app/web` 不引用它。

## 测试页

`app/mdplayground`，包名 `@relax/mdplayground`。开发命令是根目录的 `pnpm dev:mdplayground`，不进 `pnpm dev`。端口用 Vite 默认值，被占用就顺延。站点图标是 `public/favicon.png`（800×800），`index.html` 用 `rel="icon"` 指向它。

页面从 `@relax/md-editor` 引入 `MdEditor`、`markdownToDocJson`、`DocJson`、`MdEditorMode`、`MdEditorTheme`。`MdEditor` 从第一帧受控。`onChange` 交出的同一引用写回 state，编辑器会跳过 `setValue`。

三块壳：左侧栏、右侧顶栏、顶栏下的主区域。侧栏有模式按钮（编辑 / 阅读）和「示例」。收起时这两颗按钮跟着藏起来。顶栏是收起和主题，用页面自己的 `src/ui/Button.tsx`（默认 `tone="brand"`、`solid`，页面上用 `sm`）。侧栏宽度 240px，用 `motion` 改宽度，时长读 `--pg-duration`，`useReducedMotion` 时时长为 0。

主区域正文栏宽 `min(760px, calc(100% - 64px))`，水平居中；视口窄于 700px 时改成 `min(720px, calc(100% - 32px))`。`MdEditor` 铺满这一栏。

`localStorage`：

| 键 | 值 |
| --- | --- |
| `mdplayground.doc` | `DocJson` 的 JSON。缺键、解析失败，或不是带非空 `content` 的 `doc` 时用一个空段落 |
| `mdplayground.theme` | `dark` 才是暗色，其它情况是亮色 |
| `mdplayground.sidebar-open` | `0` 收起，`1` 展开，缺省展开 |

读写失败就忽略，当次操作仍留在页面上。「示例」用 `markdownToDocJson` 解析 `src/sampleMarkdown.ts`，整篇覆盖并写入 `mdplayground.doc`。示例只含当前往返能保住的语法。图片的 `src` 写在 `DocJson` 里，本地图是 base64 data URL，大图可能超出 localStorage 配额，写失败就留在当次页面上。解析会丢掉的语法见 [md-editor-markdown.md](md-editor-markdown.md)（查阅时机：核对示例里某种语法为什么没进来时）。

壳层主题在 `src/theme.css`，变量前缀 `--pg-`，样式表不引用编辑器的 CSS。数值和编辑器主题对齐，暗色正文除外：壳是 `--pg-text: #f1f1f1`，编辑器正文是 `#d8d8d8`。`shell.css` 用 Tailwind v4，把 `--pg-*` 映成 `app`、`sidebar`、`surface`、`fg`、`border`。`--pg-*` 只写在 `[data-theme]` 上，所以同一组映射在这个选择器上再写一遍，工具类才能跟着主题变。顶栏切换时，壳的 `data-theme` 和 `MdEditor` 的 `theme` 一起变。

## 构建

`react` 和 `react-dom` 是 peer（`^19`）。`tsdown.config.mjs` 在共享选项上加 `platform: 'neutral'`、`entry: ['src/index.tsx']`，并保留 `fixedExtension: false`。JSX 用 `react-jsx`。`deps.neverBundle` 含 `react`、`react-dom`、ProseMirror 各包（含 `prosemirror-tables`）、`markdown-it`、`@floating-ui/react`、`cmdk`、`classnames`、`shiki`，以及 `/\.css$/`。`mermaid` 写在 `deps.alwaysBundle`，打进 `dist`。只把它留在 `dependencies`、不放进 `neverBundle` 时，构建仍会把它留成外部 `import`。产物保留 `import "./styles/base.css"`。构建脚本把 `src/styles/*.css` 抄到 `dist/styles/`。没有对外的 CSS export。`src/css.d.ts` 声明 `*.css`，供本包 `tsc` 用。

消费方 `tsc` 走 `import`，读 `dist`。跑测试页的 `typecheck` 或 `build` 之前，先构建这个包。Vite 开发带 `development` 条件，读 `src/index.tsx`；`optimizeDeps.exclude` 含 `@relax/md-editor`。

测试是 `node --experimental-strip-types --test`，脚本 `pnpm --filter @relax/md-editor test`，文件在 `src/**/*.test.ts`。被测的相对 import 带 `.ts` 后缀。`node:test` 的类型在 `src/node-test.d.ts`。
