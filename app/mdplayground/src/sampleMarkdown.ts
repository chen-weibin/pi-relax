// 还没做的语法先不放进这篇。做完后再补进 sampleMarkdown，仍由侧栏「示例」覆盖载入：
// 硬换行 6.11。
export const sampleMarkdown = `# 编辑器示例

这篇覆盖当前已经能编辑的语法。侧栏「示例」会用它覆盖当前文档。

## 行内

输入 \`**粗体**\` 得到 **粗体**。快捷键是 \`Cmd/Ctrl + B\`。光标碰到这段粗体时，旁边出现 \`**\`，正文本身不变。

输入 \`*斜体*\` 得到 *斜体*。快捷键是 \`Cmd/Ctrl + I\`。

输入 \`~~删除线~~\` 得到 ~~删除线~~。快捷键是 \`Cmd/Ctrl + Shift + X\`。

输入反引号得到 \`行内代码\`。快捷键是 \`Cmd/Ctrl + E\`。代码里面不再套其它语法。

输入 \`[示例](https://example.com)\` 得到 [示例](https://example.com)。快捷键 \`Cmd/Ctrl + K\` 只开关链接，不写入地址。编辑态用 \`Cmd/Ctrl + Shift\` 点击打开，阅读态直接点击。

同一段可以叠在一起，例如 [**重点链接**](https://example.com)。

<span style="color: #e03131;">红色文字</span>

<span style="background-color: #fff3bf;">黄色背景</span>

<span style="color: #e03131; background-color: #fff3bf;">红字黄底</span>

选中文字后，浮层可以上色或清除。光标碰到颜色时不画出 span。

## 标题

# 一级标题

## 二级标题

### 三级标题

#### 四级标题

##### 五级标题

###### 六级标题

快捷键 \`Cmd/Ctrl + Alt + 1\` 到 \`6\` 设级，\`Cmd/Ctrl + Alt + 0\` 回到段落。

## 引用

> 引用里可以有 **重点**、*语气*、\`代码\` 和 [链接](https://example.com)。

空段按 Enter 拆出引用。

## 列表

- 无序项
- 另一项
  - 缩进的子项

快捷键 \`Cmd/Ctrl + Shift + 8\`。\`Tab\` 下沉，\`Shift + Tab\` 抬起。有字的项按 Enter 拆成下一项，空项退出列表。

1. 有序第一项
2. 有序第二项

快捷键 \`Cmd/Ctrl + Shift + 7\`。行首 \`3. \` 从 3 开始。

- [ ] 未完成
- [x] 已完成

行首 \`[ ] \` 或 \`[x] \` 收成任务。编辑态点击方框切换。

## 代码块

\`\`\`typescript
const value = 1
\`\`\`

\`\`\`python
def quicksort(items):
    if len(items) < 2:
        return items
    pivot = items[0]
    left = [item for item in items[1:] if item <= pivot]
    right = [item for item in items[1:] if item > pivot]
    return quicksort(left) + [pivot] + quicksort(right)
\`\`\`

\`\`\`javascript
function printTable() {
  for (let i = 1; i <= 9; i++) {
    const row = []
    for (let j = 1; j <= i; j++) row.push(\`\${j}×\${i}=\${i * j}\`)
    console.log(row.join('  '))
  }
}
printTable()
\`\`\`

行首写三个反引号，后面接 typescript，段尾按 Enter 变成代码块。\`js\` 收成 javascript，不认识的语言落到 plaintext。块上的语言控件会改围栏语言。

## 图

\`\`\`mermaid
graph TD
  A[GFM管道表] --> B[json.ts块规则]
  B --> C[table到header和cell]
\`\`\`

默认是这圈边框里的图。悬停右上角是「编辑」，进去之后按钮变成「预览」。

## 表格

| 名称 | 说明 |
| --- | --- |
| 表头 | 第一行 |
| **重点** | 格子里的行内语法还在 |

\`Tab\` 在格子之间移动，到最后一个格子不再新增一行。

| 甲 | 乙 | 丙 |
| :---: | :---: | :---: |
| a | b | c |

悬停表格上沿或左沿的沟槽时，可以插入或删除行列，按钮不贴在边线上。表头左侧的圆条展开后改整张表的对齐。表头有底色，第一行不放删除。

## 图片

![色块](data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAL0lEQVR42u3OIQEAAAgDMAKShew0gBg3E/Ornr2kEhAQEBAQEBAQEBAQEBAQSAceIPakl81umroAAAAASUVORK5CYII=)

默认居中。悬停右上角可以改成左对齐或右对齐。选中后拖四个角，按原图比例放大或缩小。

## 分隔线

---

整段至少三个 \`-\` 或 \`*\`，再输入空格，或在段尾按 Enter，换成横线。
`
