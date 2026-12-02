# React 节点视图

`packages/md-editor/src/editor/reactNodeView.ts`。给自定义节点和 mark 画 React 外壳，可编辑正文仍是 ProseMirror 的 `contentDOM`。不进 `schema.ts`，不从包入口导出，也不挂进默认插件。谁要用，谁在自己的插件里挂 `nodeViews`，或在 `EditorView` 上挂 `markViews`。

查阅时机：给一种节点或 mark 加 React 外壳、改这层的更新和事件，或在编辑器外复用同一套挂法时。代码块语言按钮、Mermaid 预览见 [md-editor-code.md](md-editor-code.md)（查阅时机：改围栏或预览，而不是改这层时）。图片的缩放和对齐见 [md-editor-input.md](md-editor-input.md)（查阅时机：改选中线框或四角缩放时）。

现在挂上的节点：`code_block`、`mermaid_block`（`contentDOM` 都是 `code`）、`image`（`content: false`，没有正文槽）。`createReactMarkView` 有实现和测试，当前没有 mark 走它。表格仍是 DOM 节点视图，见 `plugins/tableView.ts`。

## 挂法

节点是 `createReactNodeView(Component, options)`，返回值放进插件的 `nodeViews`。mark 是 `createReactMarkView(Component)`，返回值放进 `EditorView` 的 `markViews`。`prosemirror-view` 已有这两个入口。

`options`：

| 字段 | 默认 | 作用 |
| --- | --- | --- |
| `content` | 有正文 | `false` 时不建 `contentDOM`，给原子块用 |
| `domElementTag` | `div` | 宿主 DOM，也是这个视图的 React 根 |
| `contentDOMElementTag` | `div` | 正文元素。只创建一次 |

每个视图自己 `createRoot(dom)`。不建全局 portal 表。主题在外壳的 `data-theme` 上，视图画在编辑器 DOM 里面就能继承。

## 正文槽

正文不是 React children。组件里 `NodeViewContent` 占一个槽，真正的 `contentDOM` 由这层创建，经 context 交给槽。`className` 以及 `data-*` / `aria-*` 写到 `contentDOM` 上，不写到占位元素上。

`render` 用 `flushSync` 把槽画进宿主。槽上有 `[data-node-view-content]` 时，`contentDOM` 还不是它的第一个子节点才 `insertBefore`。找不到槽、宿主里也还没有这份 `contentDOM` 时，才 `appendChild` 到宿主。`update` 返回 true 时，正文留在同一个 `contentDOM` 上。

## 节点参数

| 参数 | 作用 |
| --- | --- |
| `node` | 当前节点 |
| `view` | `EditorView` |
| `getPos` | 节点在文档里的位置，取不到是 `undefined` |
| `decorations` | 这一层传进来的装饰 |
| `selected` | 整节点被选中时为真 |
| `updateAttributes` | `setNodeMarkup`，与现有 attrs 合并 |
| `deleteNode` | 先把选区放到这个节点上，再删掉 |

`update` 只在节点类型变了时返回 false，让 ProseMirror 换一个视图。`node` 和 `decorations` 都还是原来的引用就跳过 React。属性或装饰变了再把新的 props 推进组件。

`selectNode` / `deselectNode` 只改 `selected` 并重绘。选区包住整节点、但不是节点选区时，`selected` 仍是 false。

## mark 参数

| 参数 | 作用 |
| --- | --- |
| `mark` | 当前 mark |
| `view` | `EditorView` |
| `inline` | 行内时宿主和 `contentDOM` 都是 `span`，否则都是 `div` |
| `updateAttributes` | 找到这个视图所在的那一段连续 mark，去掉再按新 attrs 加回去 |

没有 `selected`。`update` 只在 mark 类型变了时返回 false。

## 事件

`ignoreMutation`：选区变化不忽略。没有 `contentDOM` 时忽略其余变更。变更目标就是 `contentDOM` 时，只忽略它自己的 `attributes`。发生在 `contentDOM` 里面的变更不忽略。壳层上的变更忽略。

`stopEvent`：目标在 `contentDOM` 里交给编辑器。壳层上的 `button`、`input`、`select`、`textarea`，以及 `[data-node-view-stop-event="true"]`，拦住。拖拽（`dragstart`、`drag`、`dragend`、`dragover`、`dragenter`、`dragleave`、`drop`）和剪贴板（`copy`、`paste`、`cut`）不拦。

`destroy` 在 microtask 里 `unmount`。
