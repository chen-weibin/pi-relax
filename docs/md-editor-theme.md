# 编辑器主题

`theme`、`themes` 和 `.mded` 的样式。外壳怎么写 `data-theme` 见 [md-editor.md](md-editor.md)（查阅时机：改组件 props 时）。颜色浮层的色值在 [md-editor-input.md](md-editor-input.md)（查阅时机：改可选颜色，而不是改面板间距时）。

查阅时机：改亮色或暗色的变量、`themes` 能覆盖哪些键，或改正文、列表、表格、代码块、下拉的外观时。

## 怎么套上

`MdEditor` 只 `import './styles/base.css'`，不引 `prosemirror-view` 的样式。`base.css` 是 Tailwind v4 入口：`@import "tailwindcss" source("..")`，只扫描 `src/`。不建 `tailwind.config.js`。同一文件再引入 `light.css` 和 `dark.css`。两份都在对应的 `[data-theme]` 上赋值，变量前缀 `--md-editor-`。没有第三套主题，也不能注册新主题名。切换主题不重建编辑器。

`themes` 按当前 `theme` 局部覆盖。`themeStyleVars` 只把传入的键写成外壳 inline 变量，没传的键不出现，仍用样式表里的默认。默认值只在 CSS 里。键到变量名的映射是 `src/theme.ts` 的 `themeTokenVars`。`MdEditorThemeTokens` 是这张表的全部键都要有字符串；`MdEditorThemes` 的 `light` / `dark` 各是一份 `Partial`。

占位文案是外壳上的 `--md-editor-placeholder`，不在 token 表里，由 `placeholder` prop 写。占位颜色在表里，键名 `placeholder`，变量是 `--md-editor-placeholder-color`。

`--md-editor-quote-bg` 不在 token 表里，`themes` 覆盖不到。正文内边距写在 `.mded` 上，用间距 token 推出来，也没有单独的 pad 键：上 `--md-editor-space-8`（8px），左右 `--md-editor-space-24`（24px），下是 24px 的 2 倍（48px）。`space24` 目前只被这块内边距使用。

## token 里有什么

语义色：页面底、表面、两档边框、三级文字、muted、disabled、inverse、品牌和 soft、信息、成功、警告、错误和各自的 soft。中性色阶 0–950，品牌色阶 50–950。圆角 xs–xl 和 full，间距 4/8/12/16/24/32，字号 xs–4xl，四档阴影，八档层级，三档时长。正文专用：`fontFamily`、`fontSize`、`lineHeight`、`paragraphGap`、`placeholder`（颜色）、`caret`、`selection`、`rule`。

圆角、间距、字号、层级、时长和正文字体两边默认相同，仍各写一份。阴影、语义色、品牌色阶 500 及以后两边不同。色值直接写在两份 CSS 里，不从色阶再算一遍。

和正文有关的默认：

| | 亮色 | 暗色 |
| --- | --- | --- |
| `--md-editor-text` | `#171717` | `#d8d8d8` |
| `--md-editor-brand` / `brand-500` | `#6478e8` | `#8492ff` |
| `--md-editor-quote-bg` | `#f0f1ff`（和 brand-soft 相同） | `transparent` |
| 正文字号 / 行高 / 段距 | `16px` / `1.6` / `12px` | 相同 |
| 光标 | 品牌色 | 品牌色 |
| 选区 | 品牌色 0.28 透明度 | 同样算法 |
| 占位色 | `#858585` | `#929292` |

字号阶梯：xs 11、sm 12、base 14、lg 16、xl 20、2xl 24、3xl 24、4xl 28。圆角 xs / sm / md / lg / xl 是 4 / 6 / 8 / 10 / 12px。字体栈是系统无衬线，写在 `--md-editor-font-family`。

## 正文规则

`.mded` 使用文字、背景、光标、字号、行高、字体，`min-height: 100%`，`box-sizing: border-box`。`::selection` 用选区色。`.mded` 和 `.mded.ProseMirror-focused` 的 outline 都是 none。栏宽由使用方决定。

段落和 `h1`–`h6` 的 margin 都是 `0 0 12px`（`--md-editor-paragraph-gap`），上边距是 0。标题字重 600。字号：`h1` 4xl、`h2` 2xl、`h3` xl、`h4` lg、`h5` base、`h6` sm。

`strong` 字重 700，`em` 斜体，`s` 删除线。链接用品牌色，不画整段下划线，底边 1px、品牌色 40% 透明度；悬停字色 brand-600、底边 72%；按下 brand-700。

引用下边距是段距，左边 3px 品牌色，底是 `--md-editor-quote-bg`，内边距上下 8px、左右 16px，字色 `--md-editor-text-2`。最后一块的下边距去掉。

分隔线 2px `--md-editor-rule`，上下边距 16px。

表格滚动容器 `.mded-table-scroll` 宽 100%，横向滚动，纵向不滚，上下边距 24px。细滚动条高 6px，颜色用三级文字 80% 混透明。里面的 `table` 是 `width: max-content`、`min-width: 100%`、`table-layout: fixed`、`border-collapse: collapse`，自身没有外边距。`td` / `th` 最小宽 72px，边框 1px `--md-editor-border`，内边距上下 8px、左右 12px，顶对齐，左对齐。`style` 里的 `text-align:center` 或 `right` 盖过这层左对齐。表头底色亮色是 neutral-100、暗色是 neutral-800，字重 600。格子里最后一块的下边距去掉。`.selectedCell` 用选区色，盖过表头底色。不新加 token。列少时表仍铺满容器；列的最小宽度加起来超过容器时，容器横向滚动。

悬停控件 `.mded-table-controls` 固定铺满视口，自己不接指针。沟槽按滚动容器的可见范围裁剪，滚出视野的列不画删除条和加号。沟槽平时是 8px 的胶囊细条和圆点，圆角 999px，颜色用 neutral-300，悬停略深。列细条两端各让出 12px。行细条在行内上下也各留 12px，再把剩下的高度居中；行高不够 48px 时不再把细条撑到 24px，否则多出来的高度会全部堆到下沿，离下面的插入圆点更近。删除圆钮 20px、错误色，里面是一道 10×2 的减号，线端圆角 999px。加号圆钮 22px、品牌色，横竖都是 10×2。插入位置另画一条 2px 品牌色线，圆角 999px，外面再晕 1px 品牌色 18%。线在边线上，按钮仍留在沟槽里。表头行的左侧沟槽不放删除条，那里放整表对齐。参考项目全局是 `border-box`，所以收起外框就是 8×28，圆角 999px，底色是文字色 44% 混表面色，比沟槽细条深，边框 1px 算在这 8×28 里面。悬停或聚焦外框就是 88×32，圆角 8px，内边距 4px，阴影 `0 10px 28px`、文字色 14%。三个按钮各 24px，长短两道线高 2px、圆角 999px：上道 12px，下道 8px，左对齐都靠左 6px，居中下道靠左 8px，右对齐两道都靠右 6px。当前项铺品牌色、图标白色。

列表下边距用段距，左内边距 `1.5em`。Tailwind preflight 会清掉标记，这里把 `ol` 设回 `decimal`。`ul` 的标记按 `disc`、`circle`、`square` 循环，选择器写到 12 层，再深仍是第 12 层的 `square`。圆点和序号用 `li::marker` 取品牌色，字重 600。`li > p`、`li > ul`、`li > ol` 的下边距是 0。

任务列表去掉标记，左内边距 `1.7em`。方框是 `li.mded-task::before`：左边 `-1.45em`，边长 `1em`，顶边按行高放在首行正中，圆角 14.3%，边框 1.5px。亮色边框用 `--md-editor-border`，暗色用 `--md-editor-neutral-400`。已勾选是 `--md-editor-success` 实心，勾是白色。已勾选时，该项直接段落用 `--md-editor-text-3` 并加删除线，行内子节点跟这段字色；嵌套的后续块不套。任务列表自己没有圆点；包在普通列表里时，外层的圆点或序号还在。点击命中和这个矩形对齐，见输入分文。

行内 `code` 等宽，`0.88em`，上下 2px、左右 4px，圆角 sm。底色亮色 neutral-200、暗色 neutral-700。`.mded pre` 用同一档底色，`pre-wrap`。代码块里的 `code` 是块级，内边距和底色清掉；暗色行内 `code` 的选择器更具体，清不掉的话每一行会画出一条灰底。代码块外壳 `.mded-code-block` 承接底色、圆角和内边距，下边距写死 20px。暗色这块和单独的 `.mded pre` 用 `--md-editor-surface-2`，再加 1px `--md-editor-border`，不用 neutral-700。里面的 `pre` 去掉自己的底色、内边距和外边距。没有节点视图时，单独的 `.mded pre` 仍是一块代码底。代码 token 的字色不在 token 表里：`.mded-token` 亮色用 `--shiki-light`，暗色用 `--shiki-dark`。

Mermaid 外壳 `.mded-mermaid` 是 1px `--md-editor-border`、圆角 md，下边距 20px。亮色底是 `--md-editor-surface-2`，暗色底是 `--md-editor-neutral-950`，比正文底色深一档。图本身的底色画成透明，让这层底露出来。不写语言名。右上角 `.mded-mermaid-tools` 距边 8px，平时透明且不接指针，悬停或焦点在块内时用 `--md-editor-duration-fast` 淡入。只有一颗 24px 高的字按钮，亮色底 neutral-200，暗色底 neutral-800，字色是正文色。`prefers-reduced-motion: reduce` 时没有这段过渡。源码档里的 `pre` 去掉自己的底色、边框和外边距。预览最小高 72px，图最大宽 100%。空预览不写字。「正在渲染」用三级文字，错误用 `--md-editor-error`。不新加 token。

通用触发器 `.mded-select` 高 24px，字号 sm。代码块上的 `.mded-code-lang` 高 28px，字号 base，用左内边距加 1px 边框做负外边距，语言文字和下面代码的左边对齐。默认没有底，也没有箭头。悬停、键盘聚焦或展开时才铺底并露出箭头；展开时箭头转到 90°。列表最高 240px，项高 30px，滚动条宽 6px。选中行用品牌色 16% 混色并画勾。面板用表面色、边框、圆角 md、阴影 lg 和 `--md-editor-z-popover`。

源码定界符和标题前缀 `.mded-source` 用三级文字色、等宽、`0.92em`、字重 500，是正文里的字，可以改。`.mded-marker` 仍是不可选的等宽装饰。颜色浮层用表面、边框、文字、阴影 lg 和同一档 popover 层级，没有过渡。
