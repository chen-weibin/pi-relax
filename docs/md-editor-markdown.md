# Markdown 往返

`src/editor/json.ts`。编辑器状态、`value` / `onChange`、`getValue` / `setValue` 都是 `DocJson`，`EditorCore` 不调用这里。JSON 形状见 [md-editor-schema.md](md-editor-schema.md)（查阅时机：对一下节点名和 attrs 时）。包入口只导出 `markdownToDocJson`。`docJsonToMarkdown` 和 `createEmptyDocJson` 不导出。

查阅时机：改导入导出、围栏语言归一，或核对某种 Markdown 进不进文档时。

`markdown-it` 的选项是 `html: true`、`linkify: false`、`typographer: false`。打开 `html` 是为了收颜色 span。解析结果再过一次 `nodeFromJSON`。空串得到一个空段落。

## 收成什么

顶层按 token 收：

- `heading_open` → `heading`，level 取标签数字，只留 1–6。Setext 进来也是 heading。
- `paragraph_open` → `paragraph`。
- `blockquote_open` 到 `blockquote_close` 递归。里面没有块时补一个空段落。
- `hr` → `horizontal_rule`。`---`、`***`、`___` 或更长都进这个节点。解析进来的横线后面不补段落。
- `fence` → `code_block`。语言走 `normalizeCodeLanguage`，正文去掉末尾一个换行。信息串第一个词是 `mermaid`（忽略大小写）时收成 `mermaid_block`，后面的词丢掉。
- 一段里只有一张图时收成 `image`。Markdown 图片和单独一行的 `<img>` 都算。`src` 只留 `http:`、`https:`，以及 `data:image/png`、`jpeg`、`gif`、`webp` 的 base64。其它地址整段丢掉。`align` 不是 `left` / `center` / `right` 时用 `center`。`width` 只留正整数，没有就是 `null`。和文字写在同一段里的图丢掉，周围文字还在。`title` 不收。任务项第一块仍必须是段落，所以任务行里的图留在段里时同样丢掉。列表项可以以图片开头。
- `bullet_list_open` / `ordered_list_open` → 对应列表。有序列表的 `order` 取 token 的 `start`；缺省或不是大于等于 1 的整数时用 `1`。项里没有块，或第一块既不是段落、任务列表也不是图片时，前面补一个空段落。
- 无序列表里连续以 `[ ] `、`[x] ` 或 `[X] ` 开头的项收成一块 `task_list`，方括号从正文剥掉，`[X]` 记成已勾选。`]` 后面没有空格的仍是普通无序项。同一份无序列表里夹着普通项时，按连续段拆成 `bullet_list` 和 `task_list`。有序列表里的 `[x]` 留在正文里。剥前缀时按字符切行内节点，剩下的 mark 留着。
- `table_open` → `table`。用 markdown-it 自带的 GFM 表。第一行是 `table_header`，其余行是 `table_cell`。每个格子一块段落，行内 mark 照旧。整张表只看第一格：分隔行第一段是 `:---:` 则每个格子居中，是 `---:` 则每个格子右对齐，其余（含 `---`、`:---`，以及后面列写了别的对齐）整表左对齐。短行补到表头的列数，多出来的格子按 GFM 丢掉。表头列数和分隔行不一致时，整段仍是段落。

行内按 token 栈收 `strong`、`em`、`strike`、`link`。`markdown-it` 14 把 `~~文字~~` 收成 strike。相邻且 mark 相同的文本先合并；`link` 比 `href`，两种颜色 mark 比 `color`。

解析前把不在围栏里的行内代码中的 `|` 换成 U+E000，切列之后再换回，所以 `` `c|d` `` 仍是一格。`\|` 由 markdown-it 收成一个 `|` 字符。原文里的 U+E000 会被当成管道。

`html_inline` 里认 `span` 和 `font`：`style` 的 `color`、`background-color`，以及 `font` 的 `color` 属性，收成 `text_color`、`background_color`。只收 `#rgb` 和 `#rrggbb`，`#rgb` 展成小写 `#rrggbb`。颜色名和 `rgb()` 丢掉。没有颜色的标签丢掉，里面的文字还在。块级 HTML 整段丢掉；单独一个 `<img>` 收成图片。

`code_inline` 单独成 `code` mark，不继承外面的 mark，外面的颜色也不留下。

`linkify` 关闭，裸网址仍是文字。尖括号自动链接会变成 link。

不收成节点、直接跳过的 token：脚注、缩进代码（`code_block` token）、不认识的行内。引用和列表里的表格也跳过；引用或列表项因此空了就补一个空段落。单独一张图的地址不合法时，这一段也不留。

## 写成什么

顶层块与块之间一个空行，不加结尾换行。空段落序列化成空串。

- 标题一律 ATX：`#` 重复 level、一个空格、再是文字。
- 横线一律 `---`。
- 代码块一律围栏：归一后的语言、换行、正文、换行、结束围栏。空块语言是 `plaintext`。`mermaid_block` 一律写成 `` ```mermaid ``，不保留进来时的大小写和额外词。
- 引用先把子块用空行接起来，再给每一行加 `> `。嵌套是 `> > `，引用里的标题是 `> # `，横线是 `> ---`，代码块和列表的每一行也加 `> `。
- 无序列表一律 `- `，不管进来时是 `+` 还是 `*`。有序列表从 `order` 起递增，写成 `1. `，`1)` 进来也变成点号。项与项之间一个换行。
- 项内第一块接在标记后面。第一块如果是任务列表，标记单独占一行，任务列表按标记宽度缩进接在下面。后面如果是子列表或任务列表，续行缩进标记那么宽；如果是别的块，中间空一行再同样缩进。
- 任务列表一律 `- [ ] ` 或 `- [x] `，`[X]` 出去写成 `[x]`。
- 表格第一行当表头，后面每一行当正文，不看格子节点是不是 `table_header`。列数取各行最大列数，短行补空格子。写成 `| a | b |`。分隔行整表跟第一格的 `align`：左对齐每列 `---`，居中每列 `:---:`，右对齐每列 `---:`。格子里多块用空格接成一段，块内换行也换成空格。格子文字里的 `|` 写成 `\|`；行内代码里的 `|` 留在反引号中。`colspan`、`rowspan`、`colwidth` 不写出。
- 图片居中且没有 `width`，并且 `alt` 里没有换行、方括号和反斜杠、`src` 里没有空白和括号时，写成 `![alt](src)`。否则写成一行 `<img src="..." alt="..." width="240" data-align="left">`。没有宽度就不写 `width`，居中就不写 `data-align`。属性里的 `&`、引号和尖括号要转义。不写高度。

行内包装顺序从内到外是 `code`、`strike`、`strong`、`em`、`link`：反引号、`~~`、`**`、`*`、`[文字](href)`。strong 一律 `**`，em 一律 `*`。颜色包在这些定界符外面，写成一个 span，只写有的声明，色值是小写 `#rrggbb`，例如 `<span style="color: #e03131; background-color: #fff3bf;">文字</span>`。
