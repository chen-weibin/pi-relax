# 代码块和语言下拉

围栏节点、语言表、编辑时的语言按钮，以及按钮用的 `Select`。Enter 把段落收成围栏的规则在 [md-editor-input.md](md-editor-input.md)（查阅时机：改「三个反引号后按 Enter」时）。节点规格和 JSON 在 [md-editor-schema.md](md-editor-schema.md)（查阅时机：改 `code_block` 的 content 或 attrs 时）。往返在 [md-editor-markdown.md](md-editor-markdown.md)（查阅时机：改围栏怎么写出时）。

查阅时机：改支持的语言、语言按钮、下拉、代码高亮，或 React 节点视图时。

## 语言

`src/editor/codeLanguages.ts` 的 `supportedCodeLanguages`：`plaintext`、`javascript`、`typescript`、`tsx`、`jsx`、`python`、`json`、`css`、`html`、`bash`。

`normalizeCodeLanguage` 只取第一个词，转小写。`js` → `javascript`，`ts` → `typescript`。空串和不认识的落到 `plaintext`。

## 两套 DOM

schema 的 `toDOM` 仍是 `pre > code`，`data-language` 和 `language-*` 写在 `pre` 上。`EditorCore` 没有自定义 clipboard serializer，复制走这份。

编辑和阅读都挂 `codeBlockViewPlugin`。节点视图换成外壳 `.mded-code-block`（上也有 `data-language`）：上面靠左是语言 `Select`，类名 `mded-code-lang`，`ariaLabel` 是「代码语言」，`dropdownWidth` 为 160，选项是语言表的 id；下面是 `pre`，正文槽是 `code`，`language-*` 和 `data-language` 写在这个 `code` 上。`onChange` 经 `updateAttributes` 走 `setNodeMarkup`，再归一一次。

阅读态 `view.editable` 为假，`Select` 的 `disabled` 跟着它。插件的 `view.update` 再把已有 `button.mded-code-lang` 的 `disabled` 拨到和 `view.editable` 一致，模式切换不必重建节点。

## 高亮

`codeHighlightPlugin` 和语言视图一起挂在编辑态和阅读态。高亮不进文档，复制仍走上面的 `pre > code`。

`shiki` 用 `shiki/core` 和 `shiki/engine/javascript`，只加载 `github-light`、`github-dark`，以及语言表里除 `plaintext` 以外的语法。这两套主题和 `app/web` 的 DiffView 相同。首次打开编辑器时异步加载；加载完成前代码块是纯文本。

分词用 `codeToTokensWithThemes`，一次取出两套颜色。token 的 `offset` 相对整块文本。空白 token 和不是 `#` 十六进制的颜色丢掉。装饰是 `Decoration.inline`，class 为 `mded-token`，style 写入 `--shiki-light` 和 `--shiki-dark`。字色由样式表按外壳 `data-theme` 选择，切换主题不再分词。块的底色不变。

同一 `code_block` 节点引用会记住区间。块里的字变了才整块重算。组字期间沿用上一份装饰，结束后再算。`plaintext` 和空块不上色。

## Select

`src/ui/Select.ts`，用 `createElement` 写，测试能在 `node --experimental-strip-types` 里跑。不从包入口导出。现在只有代码块语言按钮使用。

props：`value` / `defaultValue` / `onChange` / `placeholder`（默认 `选择...`）/ `disabled` / `className` / `options` / `loadOptions` / `pageSize`（20）/ `searchable`（默认关）/ `debounceMs`（200）/ `placement`（默认 `bottom-start`）/ `dropdownWidth`（`'trigger'` 或像素数）/ `theme` / `ariaLabel`。选项是 `{ value, label, disabled? }`。

`options` 且不搜索时整表渲染。`searchable` 且不是懒加载时按 label 本地过滤。只有 `loadOptions` 时按页拉取，滚到距底部 8px 继续要下一页。搜索框是下拉里的 `input.mded-select-search`，占位 `搜索...`。`shouldFilter` 关掉。选中和悬停用 `is-selected` / `is-hovered`。空列表写「暂无结果」，加载中写「加载中...」，没有下一页写「没有更多了」。

没传 `theme` 时，打开浮层从触发器最近的 `[data-theme]` 读，没有则 `light`。浮层用 `FloatingPortal`。根优先是这个 `[data-theme]` 外壳，这时不写浮层自己的 `data-theme`，外壳上的变量还能继承。找不到外壳，或传了 `theme`，浮层自己写 `data-theme`。浮层 `mousedown` 先 `preventDefault`，避免点选项时改掉选区。中间件是 `offset(6)`、`flip`、`shift({ padding: 4 })`。

语言按钮不传 `searchable`，也不传 `loadOptions`。触发器按文字收缩，列表宽 160，从左边展开。外观在 [md-editor-theme.md](md-editor-theme.md) 的 `.mded-select`（查阅时机：改下拉高度或代码块按钮对齐时）。

## Mermaid

`mermaid_block` 和代码块分开。围栏信息串的第一个词是 `mermaid` 时走这个节点，写出仍是 `` ```mermaid ``。源码不上色。

编辑和阅读都挂 `mermaidViewPlugin`，外壳是 `.mded-mermaid`。已有正文时默认 `data-mode="preview"`，画出来的就是这圈边框里的图，左上角不写语言。编辑态里新建的空块默认源码，光标可以接着打。右上角只有一个按钮，平时不显示，块悬停或焦点在块内时淡入。预览时按钮是「编辑」，编辑时按钮是「预览」。没有放大。源码档是 `pre > code`。阅读态不可编辑；切到阅读态时视图重建，有正文或空块都回到预览。源码和预览不进文档。

预览用依赖 `mermaid` 画 SVG，第一次打开预览才加载。主题是 `base`，流程图 `look` 是 `classic`，不用 neo 的发光。默认方框圆角 8px。亮暗各一套灰，跟外壳 `data-theme`。图的底色是透明，块底由样式表铺。空源码预览是空白，不写字，也不请求渲染。失败写错误文字。单次超过 5 秒写「渲染超时」。人在源码档打字时不渲染，切回预览再画。

外观在 [md-editor-theme.md](md-editor-theme.md)（查阅时机：改这圈边框或右上角按钮时）。

## React 节点视图

`src/editor/reactNodeView.ts`。不进 `schema.ts`，不从包入口导出。编辑器里 `code_block` 和 `mermaid_block` 使用 `createReactNodeView`。`createReactMarkView` 有实现和测试，当前没有 mark 走它；颜色和链接仍是 schema 的 `toDOM`。

节点用 `createReactNodeView(Component, options)` 挂到 `nodeViews`。每个视图自己 `createRoot`。可编辑正文是单独的 `contentDOM`，组件里用 `NodeViewContent` 占槽。工厂返回前 `flushSync` 把槽画出来，再把 `contentDOM` 挂进 `[data-node-view-content]`。`className` 以及 `data-*` / `aria-*` 写到 `contentDOM` 上，不是写到占位元素上。代码块和 Mermaid 都把 `contentDOM` 指定成 `code`。

`update` 只在节点类型变了时返回 false。节点和 decorations 还是原来的引用就跳过 React。`ignoreMutation` 忽略壳层和 `contentDOM` 自己的属性变更，不忽略选区和正文内部变更。`stopEvent` 把 `contentDOM` 里的事件交给编辑器；壳层上的按钮、输入框和 `[data-node-view-stop-event="true"]` 拦住。拖拽和剪贴板事件不拦。节点 `updateAttributes` 走 `setNodeMarkup`。mark 的 `updateAttributes` 只改这个视图所在的那一段连续 mark。
