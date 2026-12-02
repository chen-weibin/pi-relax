# 输入、快捷键和编辑插件

`createEditorPlugins` 在 `src/editor/plugins/keymap.ts`。构造和 `setValue` 走同一份插件列表。外壳怎么把 `mode` 和 `keybindings` 传进来见 [md-editor.md](md-editor.md)（查阅时机：改受控或阅读态换文档时）。代码块的语言视图不在这篇，见 [md-editor-code.md](md-editor-code.md)（查阅时机：改围栏节点或语言按钮时）。

查阅时机：改命令键、行首语法、Enter 链、链接点击、任务勾选、颜色浮层、定界符或图片缩放时。

## 两套插件

编辑态顺序：`history()`、mark 源码、块输入规则、粘贴链接、表内 `Tab` / `Shift-Tab`、`tableEditing()`、表格悬停、命令 keymap、Enter 链、`baseKeymap`、占位、任务勾选、链接点击、颜色浮层、表格视图、代码块语言视图、Mermaid 视图、图片视图、代码高亮。mark 源码紧挨 history，这样它的按键和文字输入先于输入规则。

阅读态只有占位、链接点击、表格视图、同一份代码块语言视图、Mermaid 视图、图片视图和代码高亮。不挂 history、mark 源码、输入规则、表内移动、`tableEditing()`、表格悬停、命令键、Enter 链、`baseKeymap`、任务勾选、颜色浮层。切到阅读态时先把打开的源码收掉，再换这组插件。已经上过的颜色和对齐仍由 schema 画出来。阅读态卸下 history 后撤销栈丢掉。表仍由 schema 画出。Mermaid 视图重建后回到预览。图片视图在阅读态只显示图和对齐，没有手柄，也没有对齐按钮。

`baseKeymap` 负责普通 Enter、Backspace，不进命令表。

## 命令

`keybindings` 是 `Partial<Record<EditorCommand, readonly string[]>>`。省略的命令用默认键。传入的数组整份替换该命令，空数组表示没有键。`Mod-` 由 `prosemirror-keymap` 区分 Cmd / Ctrl。

| 命令 | 默认键 | 做什么 |
| --- | --- | --- |
| `undo` / `redo` | `Mod-z` / `Mod-Shift-z`、`Mod-y` | history |
| `paragraph` | `Mod-Alt-0` | `setBlockType` 成段落 |
| `heading1`…`heading6` | `Mod-Alt-1`…`Mod-Alt-6` | 对应 level |
| `bulletList` / `orderedList` | `Mod-Shift-8` / `Mod-Shift-7` | `wrapInList` |
| `sinkListItem` / `liftListItem` | `Tab` / `Shift-Tab` | 下沉或抬起。第一项、不在列表里时 `sink` 返回 false，不拦 Tab。顶层项 `lift` 会抬出列表 |
| `bold` / `italic` / `code` / `strike` / `link` | `Mod-b` / `Mod-i` / `Mod-e` / `Mod-Shift-x` / `Mod-k` | `toggleMark` |

`link` 不写入地址，`href` 用默认空串。已有链接再按一次去掉。引用、分隔线、代码块、任务列表、表格没有单独命令。表内 `Tab` 到下一格，`Shift-Tab` 到上一格；已经是最后一格或第一格时返回 false，不新增行。阅读态不挂这层。`tableEditing()` 负责单元格选区、方向键和避免 Backspace 拆穿格子。表内的 `Tab` / `Shift-Tab` 先走这层，移动了就不再沉或抬列表。

表格悬停只在编辑态。阅读态也有 `.mded-table-scroll`：格子最小宽 72px，列少时表铺满容器，放不下时容器横向滚动。控件用 `position: fixed` 画在表外的沟槽里，不进文档，也不贴在格子边线上。指针靠近表的上沿才露出列沟槽，靠近左沿才露出行沟槽；在格子里面不露出。列沟槽按滚动容器的可见范围裁剪。列沟槽在表上方 16px：每列一条圆角细条，悬停变成删除圆钮；列与列的边界（含两端）是圆点，悬停变成加号，同时用一条竖线标出插入位置。行沟槽在表左侧 16px：表头那一行不放删除条，改放整表对齐的圆条，悬停展开成左 / 中 / 右；从第二行起才有删除细条。行与行的边界从第一条内部分界开始，到底边为止，悬停变成加号并画一条横线。新格子是空段落，对齐默认左。末尾加列时，表头行仍是 `table_header`，正文行仍是 `table_cell`。末尾加行是 `table_cell`。插在表头和正文之间时，库会复制表头类型，新行也是 `table_header`。只剩一行或一列时，用一个空段落换掉整张表。点对齐会把整张表每个格子改成同一个 `align`。悬停列按第一行的可见格子，不按列图，`colspan` 大于 1 时边界会对不齐。不拖列宽。

## 图片

图片是原子块，视图是 [md-editor-react-view.md](md-editor-react-view.md) 的 `createReactNodeView`，`content: false`（查阅时机：改这层挂法，而不是改缩放时）。地址存在节点的 `src` 上，本地图是 `data:image/png|jpeg|gif|webp;base64,…`，外链是 `http:` 或 `https:`。不另存文件。粘贴或拖入时只收第一张图；不是这四种，或单张超过 5MB，就不插入。这 5MB 是内存和 localStorage 配额的上限，更大要改成文件存储。阅读态不插入。

默认居中。块铺满栏宽，图本身按 `align` 靠左、居中或靠右。还没拖过时按原始尺寸显示，并且不超过栏宽。选中后图周围一圈线，四个角各一个点。拖任意一角只改宽度，高度跟当时的原始宽高比；图还没加载出原始尺寸时不改。宽度夹在 48px 和编辑器内容宽度之间。松手才写入 `width`。不拖整块换位置，也不单独改高度。

编辑态里，指针在图片本身上时，图内右上角出现左 / 中 / 右三个按钮。块铺满栏宽，图旁边的空白不触发。按钮画在图内，移到按钮上仍算在图片上；焦点在按钮上时也保持显示。图标和表格对齐用的是同一套。出现方式跟 Mermaid 右上角按钮一样，淡入。当前对齐是按下状态。阅读态不显示这排按钮，也不显示四个角。

## 输入规则

全部设 `inCodeMark: false`：光标或匹配范围里已有 `code` mark 时不触发。`code: true` 的文本块不跑输入规则。mark 规则放在块规则后面。

行首（文本块开头）：

- `# ` 到 `###### ` → 对应 heading，井号和空格不留。
- `> ` → 包进 `blockquote`，紧挨着上一个引用时并进去。
- `- `、`+ `、`* ` → `bullet_list`，紧挨着上一个无序列表时并进去。一个 `*` 加空格不会抢 `*** ` 的分隔线。
- `1. ` 这类 → `ordered_list`，`order` 取这个数字。只有上一个有序列表的起始号加项数等于刚输入的数字时才并进去。
- `[ ] `、`[x] `、`[X] ` → 换成 `task_list`。`[x]` / `[X]` 为已勾选。已经在 `task_item` 里，或父节点放不下 `task_list` 时不换。紧挨着上一块任务列表时并进去。`[]` 中间没有空格不触发。没有整段 `- [x]` 的规则。

整段恰好是至少三个 `-` 或至少三个 `*` 时，后面再输入空格，或在段尾按 Enter，才换成 `horizontal_rule`。`___`、段里还有别的字、光标不在段尾，都不换。父节点这一位放不下横线时也不换，所以列表项里的第一段保持段落。这一块已经是父节点最后一块时，横线后面补一个空段落，光标放进去；后面还有块就不补。

整段恰好是 `table` 时，后面再输入空格，或在段尾按 Enter，换成两行两列的表。第一行是 `table_header`，第二行是 `table_cell`，每格一个空段落。光标放进第一行第一格。`Table`、段里还有别的字、光标不在段尾，都不换。父节点这一位放不下表时也不换，所以列表项里的第一段保持段落。不在表后补空段落。

mark：`**` 和 `__` → strong，`*` 和 `_` → em，不把 `**` / `__` 收成斜体。反引号 → code，`~~` → strike。`[文字](url)` → link，url 里不带空格。逐字输入在闭合括号上收。整段粘贴不经过输入规则，`linkSyntaxPlugin` 在文档变更后用同一条表达式补一次。行内 code 里不换。

## Enter

命令链：代码块围栏、横线、`table`、任务项 `splitListItem`（新项 `checked: false`）、列表项 `splitListItem`。对不上再交给 `baseKeymap`。

当前段是段落、光标在段尾、整段是三个反引号再加可选语言（字母、数字、`_`、`+`、`-`）时，围栏换成 `code_block`，语言按语言表归一，光标进块内。整段第一个词是 `mermaid`（忽略大小写）时换成 `mermaid_block`，不进语言表。这个新块在编辑态打开源码，不先画预览。父节点放不下目标节点时不换，所以列表项和任务项的第一段保持段落。块内 Enter 由 `baseKeymap` 的 `newlineInCode` 插入换行。不认闭合围栏。

有字的任务项或列表项拆成下一项。空项交给 `baseKeymap` 的 `liftEmptyBlock` 抬出列表。嵌套列表里末尾的空项仍由 `splitListItem` 拆开外层项。引用里的空段落同样被 `liftEmptyBlock` 抬出；有字的段落按 Enter 仍在引用里拆成下一段。

## 占位、任务、链接

占位：文档恰好一个空段落时给该段加 class `mded-empty`。文案不进插件，由 `.mded p.mded-empty::before` 读 `--md-editor-placeholder`。视图根类是 `mded`，基座的 `ProseMirror` 仍在。自加的类都以 `mded-` 开头。

任务勾选只在编辑态。按下时不改选区。命中范围是项左边 `1.45em`、边长 `1em`、顶边按行高落在首行正中的方框，判断在 `isTaskCheckboxPoint`。这个矩形和样式里的方框是同一套数，改一边要改另一边。阅读态不挂这个插件。

链接点击：编辑态要 Ctrl 或 Cmd 再加 Shift 才打开，阅读态直接点。会打开时 mousedown 先 `preventDefault`。`window.open(href, '_blank')` 后把 `opener` 置空。只打开 `http:`、`https:`、`mailto:`。

## 颜色浮层

`colorMenu.ts`，只挂编辑态。非空文本选区才显示。选区碰到行内 `code` 或 `code: true` 的节点（代码块）时不显示，上色和清除也不做。没有快捷键，也没有输入规则。

面板是 `position: fixed` 的 `.mded-color-panel`，挂在最近的 `[data-theme]` 上，找不到就挂在视图父节点。按下时 `preventDefault`，选区留着。水平放在选区中点，优先在选区下方 8px，放不下就改到上方，再夹进视口。

字体一行：默认「A」（清掉 `text_color`）再加 7 个彩色「A」。背景第一行：默认斜线（清掉 `background_color`）加 7 个浅色。第二行开头是 `#dee2e6`，对齐斜线下面，后面是同一套色相的深色。7 色从左到右是灰、红、橙、黄、绿、蓝、紫：

| | 文字 | 浅底 | 深底 |
| --- | --- | --- | --- |
| 灰 | `#868e96` | `#f1f3f5` | `#adb5bd` |
| 红 | `#fa5252` | `#ffc9c9` | `#ff6b6b` |
| 橙 | `#fd7e14` | `#ffd8a8` | `#ffa94d` |
| 黄 | `#fab005` | `#ffec99` | `#ffd43b` |
| 绿 | `#40c057` | `#b2f2bb` | `#69db7c` |
| 蓝 | `#228be6` | `#a5d8ff` | `#4dabf7` |
| 紫 | `#7950f2` | `#d0bfff` | `#9775fa` |

两套主题用同一组色值。选区里该组颜色一致时点亮对应色块；没有这种颜色时点亮该组的默认；不一致时不点亮。「恢复默认」两种都清掉。没有自定义取色器。写入前再过 `normalizeHexColor`。尺寸和悬停色在 `base.css`。

## 定界符

`markMarkers.ts`，只挂编辑态。折叠的 `TextSelection` 落在一段 mark 里（`pos >= from && pos < to`，紧贴这段末尾不算）时，把定界符写进正文，标上运行时 mark `source_marker`（`span.mded-source`，`inclusive: false`）。这段是相邻、可编辑 mark 集合完全相同的文字：`link`、`em`、`strong`、`strike`、`code`、`text_color`、`background_color`。外到内是颜色 span、`[文字](href)`、`*`、`**`、`~~`、反引号。颜色串是 `<span style="color: #rrggbb; background-color: #rrggbb;">`，没有的声明不写，末尾保留分号。空 `href` 是 `]()`。更宽的颜色段不跟进来。`code` 独占文字，它的反引号是旁边的节点。

光标仍在这段里（`from <= pos < to`）时保持源码。非空选区、`NodeSelection`、Enter、段首 Backspace、段尾 Delete，以及除撤销/重做以外的格式命令，先提交再做原来的事。颜色菜单上色前同样先提交。源码打开时，这段里的打字由插件自己插入，输入规则和链接粘贴不再吃定界符。

提交用同一段源码走 Markdown 往返。往返结果必须仍是一段段落，且无 mark 的文字节点里不能再留下星号、波浪号、反引号、方括号或尖括号。半截源码（少一个星号、颜色 span 没闭合）不改语义，也不触发 `onChange`。光标离开时删掉定界符节点，并去掉这段上的可编辑 mark，正文留下来。解析成功则按新的 mark 写回。

标题也用同一套 `source_marker`。选区移入标题时，段首写成 `#{level} `。不改选区的事务（例如代码高亮就绪）不算，刚打开页面时不会先写出 `#`。用 `## `、`**` 或对应快捷键刚生成的标题和 mark 先不显示定界符；光标离开这段再进来才显示。改成 1 到 6 个 `#` 再加空格，标题层级马上跟着变；哈希删掉后这段变成段落。半截前缀（没有空格、超过 6 个）不改已存的层级。非空选区和 `NodeSelection` 不插入。阅读态不挂这个插件。光标贴在 mark 末尾、闭合定界符之后时，源码保持打开，退格可以删掉后侧定界符。

`getValue` 和 `onChange` 只出 `semanticDoc`：先按上面的规则提交，失败则剥掉定界符。注入本身不改语义，所以不发 `onChange`。不靠退出钩子清符号。撤销走正常历史；历史事务不再次注入或提交，事后按文档里还在的 `source_marker` 找回当前段。复制时去掉这些节点，纯行内不再用空行拼起来。
