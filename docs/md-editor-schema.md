# 编辑器 schema 和 JSON

当前节点、mark，以及调用方能组装的 `DocJson`。外壳和 `value` 见 [md-editor.md](md-editor.md)（查阅时机：接组件或改受控约定时）。Markdown 怎么进这些节点见 [md-editor-markdown.md](md-editor-markdown.md)（查阅时机：改导入导出时）。

查阅时机：加一种块或 mark、改 content 表达式或 attrs，或在包外写一份 `DocJson` 时。

`schema.ts` 用 `nodes/index.ts` 和 `marks/index.ts` `new Schema`。运行时校验在 `nodeFromJSON`。`toJSON()` 的返回值是 `any`，`getValue`、`createEmptyDocJson` 和 `markdownToDocJson` 各断言成 `DocJson`。

## 节点

`nodes/index.ts` 的顺序就是 schema 顺序：`doc`、`paragraph`、`heading`、`blockquote`、`horizontal_rule`、`image`、`mermaid_block`、`code_block`、`bullet_list`、`ordered_list`、`list_item`、`task_list`、`task_item`、`table`、`table_row`、`table_cell`、`table_header`、`text`。

| 节点 | content | group | 其它 |
| --- | --- | --- | --- |
| `doc` | `block+` | | |
| `paragraph` | `inline*` | `block` | |
| `heading` | `inline*` | `block` | `defining`。`attrs.level` 默认 `1`，DOM 是 `h1`–`h6` |
| `blockquote` | `block+` | `block` | `defining` |
| `horizontal_rule` | 无 | `block` | 叶子 |
| `image` | 无 | `block` | `atom`，`selectable`，`draggable: false`。`attrs.src` 是 `http:` / `https:` 或 `data:image/png\|jpeg\|gif\|webp;base64,…`。`attrs.alt` 默认 `''`。`attrs.align` 是 `left` / `center` / `right`，默认 `center`。`attrs.width` 是正整数像素或 `null`，默认 `null`，不存高度。规格里的 `toDOM` 是 `img`，非居中写 `data-align`，有宽度才写 `width`。编辑时的选框、四角缩放和右上角对齐见 [md-editor-input.md](md-editor-input.md)（查阅时机：改选中线框、等比缩放或悬停对齐时） |
| `mermaid_block` | `text*` | `block` | `marks: ''`，`code: true`，`defining`。没有 attrs。规格里的 `toDOM` 是 `pre[data-mermaid] > code`，class 是 `language-mermaid`。外壳和预览见 [md-editor-code.md](md-editor-code.md)（查阅时机：改图的边框或源码/预览切换时） |
| `code_block` | `text*` | `block` | `marks: ''`，`code: true`，`defining`。`attrs.language` 默认 `plaintext`。规格里的 `toDOM` 是 `pre > code`，`data-language` 和 `language-*` 写在 `pre` 上。`data-mermaid` 或 `language-mermaid` 不收成这项。编辑时的外壳见 [md-editor-code.md](md-editor-code.md)（查阅时机：改语言按钮或节点视图时） |
| `bullet_list` | `list_item+` | `block` | DOM 是 `ul` |
| `ordered_list` | `list_item+` | `block` | `attrs.order` 默认 `1`。`order === 1` 时 `ol` 不写 `start` |
| `list_item` | `(paragraph \| task_list \| image) block*` | 无 | `defining`。只能出现在列表里。带 `mded-task` 的 `li` 不收成这项 |
| `task_list` | `task_item+` | `block` | DOM 是 `ul.mded-task-list`，`parseDOM` priority 60，盖过普通 `ul` |
| `task_item` | `paragraph block*` | 无 | `defining`。`attrs.checked` 默认 `false`。DOM 是 `li.mded-task`，`data-checked` 为 `true` 或 `false` |
| `table` | `table_row+` | `block` | 规格来自 `prosemirror-tables` 的 `tableNodes`，`cellContent` 是 `block+`。DOM 是 `table > tbody` |
| `table_row` | `(table_cell \| table_header)*` | 无 | DOM 是 `tr` |
| `table_cell` | `block+` | 无 | DOM 是 `td`。`attrs` 是库自带的 `colspan`（默认 1）、`rowspan`（默认 1）、`colwidth`（默认 `null`），再加上 `align`（`left` / `center` / `right`，默认 `left`）。编辑器把同一张表的每个格子写成同一个 `align`。`center` 和 `right` 写成 `style="text-align:…"`。左对齐不写 style |
| `table_header` | `block+` | 无 | DOM 是 `th`。attrs 与 `table_cell` 相同 |
| `text` | | `inline` | |

`list_item`、`task_item`、`table_row`、`table_cell`、`table_header` 不属于 `block`，不进 `BlockJson`。

## Mark

`marks/index.ts` 的顺序：`link`、`em`、`strong`、`strike`、`text_color`、`background_color`、`code`、`source_marker`。`source_marker` 不进 `MarkJson`。

| mark | attrs | DOM |
| --- | --- | --- |
| `link` | `href`，默认 `''`。`inclusive: false` | `a[href]` |
| `em` | 无 | `em` |
| `strong` | 无 | `strong` |
| `strike` | 无 | 解析认 `s` 和 `del`，写出 `s` |
| `text_color` | `color`，必有，没有默认值 | `span`，`style` 的 `color`；也认 `font[color]`。只留 `#rgb` / `#rrggbb`，`#rgb` 展成 `#rrggbb` |
| `background_color` | 同上 | `span`，`style` 的 `background-color` |
| `code` | 无 | `code`。`code: true`，`excludes: '_'`，不能和别的 mark 叠在同一段文字上 |
| `source_marker` | 无 | `span.mded-source`，`inclusive: false`。只在编辑态光标进入 mark 时插进正文，标记定界符。`getValue` 和 `onChange` 先把它解析掉，包外的 `DocJson` 里没有它。行为见 [md-editor-input.md](md-editor-input.md)（查阅时机：改定界符进入、离开或存储时） |

颜色归一在 `marks/color.ts` 的 `normalizeHexColor`。颜色名和 `rgb()` 得到空串，规格的 `getAttrs` 返回 `false`，不收成 mark。

## JSON

`types.ts` 把节点 JSON 收成三层。各节点自己的类型写在对应文件里，从 `types.ts` 再导出。

- `InlineJson` 现在只有 `TextJson`：`type: 'text'`，`text` 必有。没有 mark 时不写 `marks`。
- `BlockJson` 是 `ParagraphJson | HeadingJson | BlockquoteJson | HorizontalRuleJson | ImageJson | MermaidBlockJson | CodeBlockJson | BulletListJson | OrderedListJson | TaskListJson | TableJson`。
- `DocJson` 是 `type: 'doc'`，`content` 是一块或多块 `BlockJson`（`[BlockJson, ...BlockJson[]]`）。空数组过不了类型检查。`DocJson` 放在 `types.ts`，`doc.ts` 不再写一份。

没有 attrs 的节点不写 `attrs`。`paragraph` 和 `heading` 没有子节点时不写 `content`。`blockquote`、两种列表、`task_list`、`list_item`、`task_item`、`table`、`table_row`、`table_cell`、`table_header` 的 `content` 必有，至少一块（或一行、一格）。格子里至少一块，空格子是一个空段落。自己组 JSON 时，`colspan`、`rowspan`、`colwidth` 等于默认、`align` 为 `left` 可以不写。`toJSON()` 会把这些默认值写出来。`horizontal_rule` 没有 content。`mermaid_block` 没有 attrs；没有正文时不写 `content`，有正文时只有不带 mark 的文本。`code_block` 的 `attrs.language` 必有；没有正文时不写 `content`，有正文时只有不带 mark 的文本。`heading` 的 `attrs.level` 必有。`ordered_list` 的 `attrs.order` 必有。`task_item` 的 `attrs.checked` 必有。`image` 的 `attrs.src`、`attrs.alt`、`attrs.align`、`attrs.width` 都会被 `toJSON()` 写出来；`width` 为 `null` 表示还没拖过。

`marks` 的联合是 `MarkJson`：`link`（`attrs.href`）、`em`、`strong`、`strike`、`text_color`（`attrs.color`）、`background_color`（`attrs.color`）、`code`。

空文档是 `{ type: 'doc', content: [{ type: 'paragraph' }] }`，由 `createEmptyDocJson()` 用 schema 生成。这个函数不从包入口导出。

加一种块或行内节点时，在节点文件里写规格和 JSON 类型，收进 `nodes/index.ts`，再放进 `BlockJson` 或 `InlineJson`。加对外 mark 时同样收进 `marks/index.ts` 和 `MarkJson`。`source_marker` 只收进 schema，不进 `MarkJson`。
