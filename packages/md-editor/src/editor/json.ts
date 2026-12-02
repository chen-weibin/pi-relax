import MarkdownIt, { type Token } from 'markdown-it'
import { normalizeCodeLanguage } from './codeLanguages.ts'
import { imageAlign, imageSrc, imageWidth, type ImageJson } from './nodes/image.ts'
import { isMermaidInfo } from './nodes/mermaid.ts'
import { normalizeHexColor } from './marks/color.ts'
import type { MarkJson } from './marks/index.ts'
import type { TableCellJson, TableJson, TableRowJson } from './nodes/table.ts'
import { editorSchema } from './schema.ts'
import type { BlockJson, DocJson, InlineJson, ListItemJson, ParagraphJson, TaskItemJson, TaskListJson } from './types'

const md = new MarkdownIt({ html: true, linkify: false, typographer: false })

// ponytail: 行内代码里的 | 先换成 U+E000，markdown-it 切列时不当成列界，读 token 时再换回。原文里的 U+E000 会被当成管道。
const pipeSlot = '\uE000'

export function createEmptyDocJson(): DocJson {
	return editorSchema.nodes.doc.create(null, editorSchema.nodes.paragraph.create()).toJSON() as DocJson
}

export function markdownToDocJson(markdown: string): DocJson {
	const blocks = markdown ? parseBlocks(md.parse(protectCodeSpanPipes(markdown), {})) : []
	const json = blocks.length > 0 ? { type: 'doc', content: blocks } : createEmptyDocJson()
	return editorSchema.nodeFromJSON(json).toJSON() as DocJson
}

export function docJsonToMarkdown(doc: DocJson): string {
	return doc.content.map(serializeBlock).join('\n\n')
}

function parseBlocks(tokens: Token[], allowTable = true): BlockJson[] {
	const blocks: BlockJson[] = []
	let depth = 0
	let index = 0

	while (index < tokens.length) {
		const token = tokens[index]
		if (!token) break
		if (allowTable && depth === 0 && token.type === 'table_open') {
			const close = closeAt(tokens, index, 'table_open', 'table_close')
			const table = tableBlock(tokens.slice(index + 1, close))
			if (table) blocks.push(table)
			index = close + 1
			continue
		}
		if (depth === 0 && token.type === 'blockquote_open') {
			const close = closeAt(tokens, index, 'blockquote_open', 'blockquote_close')
			blocks.push(blockquoteBlock(parseBlocks(tokens.slice(index + 1, close), false)))
			index = close + 1
			continue
		}
		if (depth === 0 && (token.type === 'bullet_list_open' || token.type === 'ordered_list_open')) {
			const ordered = token.type === 'ordered_list_open'
			const close = closeAt(tokens, index, token.type, ordered ? 'ordered_list_close' : 'bullet_list_close')
			const items = parseListItems(tokens.slice(index + 1, close))
			const first = items[0]
			if (first) {
				const content: [ListItemJson, ...ListItemJson[]] = [first, ...items.slice(1)]
				if (ordered) blocks.push(orderedListBlock(token, content))
				else blocks.push(...bulletOrTaskBlocks(content))
			}
			index = close + 1
			continue
		}
		if (depth === 0 && token.type === 'hr') {
			blocks.push({ type: 'horizontal_rule' })
			index += 1
			continue
		}
		if (depth === 0 && token.type === 'html_block') {
			const image = imageFromHtml(token.content)
			if (image) blocks.push(image)
			index += 1
			continue
		}
		if (depth === 0 && token.type === 'fence') {
			blocks.push(codeBlockFromFence(token))
			index += 1
			continue
		}
		if (depth === 0 && (token.type === 'heading_open' || token.type === 'paragraph_open')) {
			const close = token.type === 'heading_open' ? 'heading_close' : 'paragraph_close'
			const inline = tokens[index + 1]
			const block = token.type === 'heading_open' ? headingBlock(token, inline) : paragraphBlock(inline)
			if (block) blocks.push(block)
			index = closeAt(tokens, index, token.type, close) + 1
			continue
		}
		if (token.nesting > 0) depth += 1
		else if (token.nesting < 0) depth -= 1
		index += 1
	}

	return blocks
}

function parseListItems(tokens: Token[]) {
	const items: ListItemJson[] = []
	let index = 0
	while (index < tokens.length) {
		const token = tokens[index]
		if (!token) break
		if (token.type !== 'list_item_open') {
			index += 1
			continue
		}
		const close = closeAt(tokens, index, 'list_item_open', 'list_item_close')
		items.push(listItemBlock(parseBlocks(tokens.slice(index + 1, close), false)))
		index = close + 1
	}
	return items
}

function tableBlock(tokens: Token[]): TableJson | null {
	const rows: TableRowJson[] = []
	let index = 0
	while (index < tokens.length) {
		const token = tokens[index]
		if (!token) break
		if (token.type !== 'tr_open') {
			index += 1
			continue
		}
		const close = closeAt(tokens, index, 'tr_open', 'tr_close')
		const row = tableRow(tokens.slice(index + 1, close))
		if (row) rows.push(row)
		index = close + 1
	}
	const first = rows[0]
	if (!first) return null
	const align = first.content[0]?.attrs?.align
	if (align === 'center' || align === 'right') {
		for (const row of rows) {
			for (const cell of row.content) cell.attrs = { ...cell.attrs, align }
		}
	} else {
		for (const row of rows) {
			for (const cell of row.content) {
				if (!cell.attrs?.align) continue
				const { align: _align, ...rest } = cell.attrs
				cell.attrs = Object.keys(rest).length > 0 ? rest : undefined
			}
		}
	}
	return { type: 'table', content: [first, ...rows.slice(1)] }
}

function tableRow(tokens: Token[]): TableRowJson | null {
	const cells: TableCellJson[] = []
	let index = 0
	while (index < tokens.length) {
		const token = tokens[index]
		if (!token) break
		if (token.type !== 'th_open' && token.type !== 'td_open') {
			index += 1
			continue
		}
		const closeName = token.type === 'th_open' ? 'th_close' : 'td_close'
		const close = closeAt(tokens, index, token.type, closeName)
		const inline = tokens.slice(index + 1, close).find((child) => child.type === 'inline')
		const align = cellAlign(token)
		const cell: TableCellJson = {
			type: token.type === 'th_open' ? 'table_header' : 'table_cell',
			content: [paragraphFromInline(inline)],
		}
		if (align) cell.attrs = { align }
		cells.push(cell)
		index = close + 1
	}
	const first = cells[0]
	if (!first) return null
	return { type: 'table_row', content: [first, ...cells.slice(1)] }
}

function paragraphFromInline(token: Token | undefined): ParagraphJson {
	const content = inlineText(token)
	const paragraph: ParagraphJson = { type: 'paragraph' }
	if (content.length > 0) paragraph.content = content
	return paragraph
}

function protectCodeSpanPipes(markdown: string) {
	const lines = markdown.split('\n')
	let fence: { char: string; len: number } | null = null
	return lines
		.map((line) => {
			const marker = fenceMarker(line)
			if (!fence && marker) {
				fence = marker
				return line
			}
			if (fence && marker && marker.char === fence.char && marker.len >= fence.len && marker.rest === '') {
				fence = null
				return line
			}
			if (fence) return line
			return protectLine(line)
		})
		.join('\n')
}

function fenceMarker(line: string) {
	const match = /^(?: {0,3})(`{3,}|~{3,})(.*)$/.exec(line)
	const marker = match?.[1]
	if (!marker) return null
	return { char: marker[0] ?? '`', len: marker.length, rest: (match?.[2] ?? '').trim() }
}

function protectLine(line: string) {
	let out = ''
	let index = 0
	while (index < line.length) {
		const current = line[index]
		if (current === '\\' && line[index + 1]) {
			out += current + line[index + 1]
			index += 2
			continue
		}
		if (current === '`') {
			let ticks = 0
			while (line[index + ticks] === '`') ticks += 1
			const marker = '`'.repeat(ticks)
			const closer = line.indexOf(marker, index + ticks)
			if (closer >= 0) {
				out += line.slice(index, closer + ticks).replaceAll('|', pipeSlot)
				index = closer + ticks
				continue
			}
		}
		out += current ?? ''
		index += 1
	}
	return out
}

function restorePipes(text: string) {
	return text.replaceAll(pipeSlot, '|')
}

function codeBlockFromFence(token: Token): BlockJson {
	const text = restorePipes(token.content.replace(/\n$/, ''))
	if (isMermaidInfo(token.info)) {
		const block: BlockJson = { type: 'mermaid_block' }
		if (text) block.content = [{ type: 'text', text }]
		return block
	}
	const block: BlockJson = { type: 'code_block', attrs: { language: normalizeCodeLanguage(token.info) } }
	if (text) block.content = [{ type: 'text', text }]
	return block
}

function listItemBlock(inner: BlockJson[]): ListItemJson {
	const first = inner[0]
	if (first?.type === 'paragraph' || first?.type === 'task_list' || first?.type === 'image') {
		return { type: 'list_item', content: [first, ...inner.slice(1)] }
	}
	return { type: 'list_item', content: [{ type: 'paragraph' }, ...inner] }
}

function bulletOrTaskBlocks(items: readonly ListItemJson[]): BlockJson[] {
	const blocks: BlockJson[] = []
	let plain: ListItemJson[] = []
	let tasks: TaskItemJson[] = []
	const flush = () => {
		const plainFirst = plain[0]
		if (plainFirst) {
			blocks.push({ type: 'bullet_list', content: [plainFirst, ...plain.slice(1)] })
			plain = []
		}
		const taskFirst = tasks[0]
		if (taskFirst) {
			blocks.push({ type: 'task_list', content: [taskFirst, ...tasks.slice(1)] })
			tasks = []
		}
	}
	for (const item of items) {
		const task = taskItemFromListItem(item)
		if (task) {
			if (plain.length > 0) flush()
			tasks.push(task)
			continue
		}
		if (tasks.length > 0) flush()
		plain.push(item)
	}
	flush()
	return blocks
}

function taskItemFromListItem(item: ListItemJson): TaskItemJson | null {
	const first = item.content[0]
	if (first?.type !== 'paragraph') return null
	const text = paragraphText(first)
	const match = /^\[([ xX])\]\s(.*)$/s.exec(text)
	if (!match) return null
	const rest = stripInlinePrefix(first.content ?? [], text.length - (match[2]?.length ?? 0))
	const paragraph: ParagraphJson = { type: 'paragraph' }
	if (rest.length > 0) paragraph.content = rest
	return {
		type: 'task_item',
		attrs: { checked: match[1]?.toLowerCase() === 'x' },
		content: [paragraph, ...item.content.slice(1)],
	}
}

function paragraphText(paragraph: ParagraphJson) {
	return paragraph.content?.map((node) => node.text).join('') ?? ''
}

function orderedListBlock(open: Token, content: [ListItemJson, ...ListItemJson[]]): BlockJson {
	const raw = Number(open.attrGet('start') ?? 1)
	const order = Number.isInteger(raw) && raw >= 1 ? raw : 1
	return { type: 'ordered_list', attrs: { order }, content }
}

function blockquoteBlock(inner: BlockJson[]): BlockJson {
	const first = inner[0]
	if (!first) return { type: 'blockquote', content: [{ type: 'paragraph' }] }
	return { type: 'blockquote', content: [first, ...inner.slice(1)] }
}

function headingBlock(open: Token, inline: Token | undefined): BlockJson | null {
	const level = Number(open.tag.slice(1))
	if (level < 1 || level > 6) return null
	const content = inlineText(inline)
	const block: BlockJson = { type: 'heading', attrs: { level } }
	if (content.length > 0) block.content = content
	return block
}

function paragraphBlock(inline: Token | undefined): BlockJson | null {
	const image = soleImage(inline)
	if (image !== undefined) return image
	const content = inlineText(inline)
	const block: BlockJson = { type: 'paragraph' }
	if (content.length > 0) block.content = content
	return block
}

function soleImage(token: Token | undefined): ImageJson | null | undefined {
	if (!token || token.type !== 'inline') return undefined
	const children = (token.children ?? []).filter((child) => child.type !== 'softbreak' && !(child.type === 'text' && !child.content.trim()))
	if (children.length !== 1) return undefined
	const only = children[0]
	if (!only) return undefined
	if (only.type === 'image') return imageFromMarkdown(only)
	if (only.type === 'html_inline' && /^\s*<img\b/i.test(only.content)) return imageFromHtml(only.content)
	return undefined
}

function imageFromMarkdown(token: Token): ImageJson | null {
	const src = imageSrc(token.attrGet('src') ?? '')
	if (!src) return null
	const alt = (token.children ?? []).map((child) => (child.type === 'text' ? child.content : '')).join('')
	return { type: 'image', attrs: { src, alt, align: 'center', width: null } }
}

function imageFromHtml(html: string): ImageJson | null {
	const match = html.trim().match(/^<img\b([^>]*)\/?>$/i)
	if (!match) return null
	const attrs = match[1] ?? ''
	const src = imageSrc(decodeAttr(attrValue(attrs, 'src')))
	if (!src) return null
	return {
		type: 'image',
		attrs: {
			src,
			alt: decodeAttr(attrValue(attrs, 'alt')),
			align: imageAlign(attrValue(attrs, 'data-align')),
			width: imageWidth(attrValue(attrs, 'width')),
		},
	}
}

function decodeAttr(value: string) {
	return value.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
}

const openMark: Record<string, (token: Token) => MarkJson> = {
	strong_open: () => ({ type: 'strong' }),
	em_open: () => ({ type: 'em' }),
	s_open: () => ({ type: 'strike' }),
	link_open: (token) => ({ type: 'link', attrs: { href: token.attrGet('href') ?? '' } }),
}

const closeMark: Record<string, MarkJson['type']> = {
	strong_close: 'strong',
	em_close: 'em',
	s_close: 'strike',
	link_close: 'link',
}

function inlineText(token: Token | undefined): InlineJson[] {
	if (!token || token.type !== 'inline') return []
	const nodes: InlineJson[] = []
	const stack: MarkJson[] = []
	const htmlCounts: number[] = []
	for (const child of token.children ?? []) {
		if (child.type === 'html_inline') {
			const colors = colorMarksFromHtml(child.content)
			if (colors.length > 0) {
				stack.push(...colors)
				htmlCounts.push(colors.length)
				continue
			}
			if (isColorCloseTag(child.content) && htmlCounts.length > 0) {
				const count = htmlCounts.pop() ?? 0
				stack.splice(Math.max(0, stack.length - count), count)
			}
			continue
		}
		const open = openMark[child.type]
		if (open) {
			stack.push(open(child))
			continue
		}
		const closing = closeMark[child.type]
		if (closing) {
			for (let index = stack.length - 1; index >= 0; index -= 1) {
				if (stack[index]?.type === closing) {
					stack.splice(index, 1)
					break
				}
			}
			continue
		}
		if (child.type === 'code_inline') {
			pushInline(nodes, restorePipes(child.content), [{ type: 'code' }])
			continue
		}
		if (child.type === 'text') pushInline(nodes, restorePipes(child.content), stack)
	}
	return nodes
}

function colorMarksFromHtml(html: string): MarkJson[] {
	const tag = html.match(/^<\s*(span|font)\b([^>]*)>$/i)
	if (!tag) return []
	const tagName = tag[1]?.toLowerCase() ?? ''
	const attrs = tag[2] ?? ''
	const style = parseStyleColors(attrValue(attrs, 'style'))
	const fontColor = tagName === 'font' ? normalizeHexColor(attrValue(attrs, 'color')) : ''
	const textColor = style.textColor || fontColor
	const marks: MarkJson[] = []
	if (textColor) marks.push({ type: 'text_color', attrs: { color: textColor } })
	if (style.backgroundColor) marks.push({ type: 'background_color', attrs: { color: style.backgroundColor } })
	return marks
}

function parseStyleColors(style: string) {
	const colors = { textColor: '', backgroundColor: '' }
	for (const declaration of style.split(';')) {
		const splitAt = declaration.indexOf(':')
		if (splitAt < 0) continue
		const property = declaration.slice(0, splitAt).trim().toLowerCase()
		const value = normalizeHexColor(declaration.slice(splitAt + 1).trim())
		if (!value) continue
		if (property === 'color') colors.textColor = value
		if (property === 'background-color') colors.backgroundColor = value
	}
	return colors
}

function attrValue(attrs: string, name: string) {
	const match = attrs.match(new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))
	return match?.[1] ?? match?.[2] ?? match?.[3] ?? ''
}

function isColorCloseTag(html: string) {
	return /^<\s*\/\s*(span|font)\s*>$/i.test(html)
}

function pushInline(nodes: InlineJson[], text: string, marks: readonly MarkJson[]) {
	if (!text) return
	const next = marks.length > 0 ? marks.slice() : undefined
	const last = nodes[nodes.length - 1]
	if (last && sameMarks(last.marks, next)) {
		last.text += text
		return
	}
	const node: InlineJson = { type: 'text', text }
	if (next) node.marks = next
	nodes.push(node)
}

function sameMarks(left: readonly MarkJson[] | undefined, right: readonly MarkJson[] | undefined) {
	const a = left ?? []
	const b = right ?? []
	if (a.length !== b.length) return false
	return a.every((mark, index) => {
		const other = b[index]
		if (!other || mark.type !== other.type) return false
		if (mark.type === 'link' && other.type === 'link') return mark.attrs.href === other.attrs.href
		if (mark.type === 'text_color' && other.type === 'text_color') return mark.attrs.color === other.attrs.color
		if (mark.type === 'background_color' && other.type === 'background_color') return mark.attrs.color === other.attrs.color
		return true
	})
}

function stripInlinePrefix(nodes: readonly InlineJson[], count: number): InlineJson[] {
	const result: InlineJson[] = []
	let left = count
	for (const node of nodes) {
		if (left <= 0) {
			pushInline(result, node.text, node.marks ?? [])
			continue
		}
		if (node.text.length <= left) {
			left -= node.text.length
			continue
		}
		pushInline(result, node.text.slice(left), node.marks ?? [])
		left = 0
	}
	return result
}

function closeAt(tokens: Token[], start: number, open: string, close: string) {
	let depth = 0
	for (let index = start; index < tokens.length; index += 1) {
		const token = tokens[index]
		if (!token) break
		if (token.type === open) depth += 1
		else if (token.type === close) {
			depth -= 1
			if (depth === 0) return index
		}
	}
	return tokens.length - 1
}

function serializeBlock(block: BlockJson): string {
	if (block.type === 'blockquote') {
		return block.content
			.map(serializeBlock)
			.join('\n\n')
			.split('\n')
			.map((line) => `> ${line}`)
			.join('\n')
	}
	if (block.type === 'horizontal_rule') return '---'
	if (block.type === 'image') return serializeImage(block)
	if (block.type === 'mermaid_block') {
		const text = block.content?.map((node) => node.text).join('') ?? ''
		return `\`\`\`mermaid\n${text}\n\`\`\``
	}
	if (block.type === 'code_block') {
		const text = block.content?.map((node) => node.text).join('') ?? ''
		return `\`\`\`${normalizeCodeLanguage(block.attrs.language)}\n${text}\n\`\`\``
	}
	if (block.type === 'bullet_list') return serializeList(block.content, null)
	if (block.type === 'ordered_list') return serializeList(block.content, block.attrs.order)
	if (block.type === 'task_list') return serializeTaskList(block)
	if (block.type === 'table') return serializeTable(block)
	const text = serializeInline(block.content)
	if (block.type === 'heading') return `${'#'.repeat(block.attrs.level)} ${text}`
	return text
}

const wrapOrder = ['link', 'em', 'strong', 'strike', 'code'] as const

function serializeImage(block: ImageJson) {
	const align = imageAlign(block.attrs.align)
	const width = imageWidth(block.attrs.width)
	const { src, alt } = block.attrs
	if (align === 'center' && width == null && !/[\r\n[\]\\]/.test(alt) && !/[\s()]/.test(src)) return `![${alt}](${src})`
	const attrs = [`src="${escapeAttr(src)}"`, `alt="${escapeAttr(alt)}"`]
	if (width != null) attrs.push(`width="${width}"`)
	if (align !== 'center') attrs.push(`data-align="${align}"`)
	return `<img ${attrs.join(' ')}>`
}

function escapeAttr(value: string) {
	return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function serializeInline(nodes: readonly InlineJson[] | undefined) {
	if (!nodes || nodes.length === 0) return ''
	let out = ''
	let pending = ''
	let marks: readonly MarkJson[] | undefined
	for (const node of nodes) {
		if (pending && !sameMarks(marks, node.marks)) {
			out += wrapMarks(pending, marks ?? [])
			pending = ''
		}
		pending += node.text
		marks = node.marks
	}
	return out + wrapMarks(pending, marks ?? [])
}

function wrapMarks(text: string, marks: readonly MarkJson[]) {
	let value = text
	for (let index = wrapOrder.length - 1; index >= 0; index -= 1) {
		const name = wrapOrder[index]
		const mark = marks.find((item) => item.type === name)
		if (!mark || !name) continue
		if (name === 'code') value = `\`${value}\``
		else if (name === 'strike') value = `~~${value}~~`
		else if (name === 'strong') value = `**${value}**`
		else if (name === 'em') value = `*${value}*`
		else value = `[${value}](${mark.type === 'link' ? mark.attrs.href : ''})`
	}
	const textColor = marks.find((mark) => mark.type === 'text_color')
	const backgroundColor = marks.find((mark) => mark.type === 'background_color')
	const styles = [
		textColor?.type === 'text_color' && textColor.attrs.color ? `color: ${textColor.attrs.color}` : '',
		backgroundColor?.type === 'background_color' && backgroundColor.attrs.color
			? `background-color: ${backgroundColor.attrs.color}`
			: '',
	].filter(Boolean)
	return styles.length > 0 ? `<span style="${styles.join('; ')};">${value}</span>` : value
}

function serializeTable(table: TableJson) {
	const width = table.content.reduce((max, row) => Math.max(max, row.content.length), 1)
	const headerRow = table.content[0]
	const lines = table.content.map((row) => serializeTableRow(row, width))
	const separator = `| ${Array.from({ length: width }, () => alignmentRule(headerRow?.content[0])).join(' | ')} |`
	const [header, ...body] = lines
	return [header, separator, ...body].join('\n')
}

function alignmentRule(cell: TableCellJson | undefined) {
	const align = cell?.attrs?.align
	if (align === 'center') return ':---:'
	if (align === 'right') return '---:'
	return '---'
}

function cellAlign(token: Token): 'center' | 'right' | null {
	const match = /text-align\s*:\s*(center|right)/i.exec(token.attrGet('style') ?? '')
	const value = match?.[1]?.toLowerCase()
	if (value === 'center' || value === 'right') return value
	return null
}

function serializeTableRow(row: TableRowJson, width: number) {
	const cells: string[] = []
	for (let index = 0; index < width; index += 1) {
		const cell = row.content[index]
		cells.push(cell ? escapeTableCell(serializeCell(cell)) : '')
	}
	return `| ${cells.join(' | ')} |`
}

function serializeCell(cell: TableCellJson) {
	return cell.content.map((block) => serializeBlock(block).replace(/[ \t]*\n[ \t]*/g, ' ')).join(' ')
}

function escapeTableCell(text: string) {
	let out = ''
	let index = 0
	while (index < text.length) {
		if (text[index] === '`') {
			let ticks = 0
			while (text[index + ticks] === '`') ticks += 1
			const marker = '`'.repeat(ticks)
			const closer = text.indexOf(marker, index + ticks)
			if (closer >= 0) {
				out += text.slice(index, closer + ticks)
				index = closer + ticks
				continue
			}
		}
		if (text[index] === '|') {
			out += '\\|'
			index += 1
			continue
		}
		out += text[index] ?? ''
		index += 1
	}
	return out
}

function serializeList(items: readonly ListItemJson[], start: number | null) {
	return items.map((item, index) => serializeListItem(item.content, start == null ? '- ' : `${start + index}. `)).join('\n')
}

function serializeTaskList(block: TaskListJson) {
	return block.content
		.map((item) => serializeListItem(item.content, item.attrs.checked ? '- [x] ' : '- [ ] '))
		.join('\n')
}

function serializeListItem(content: readonly BlockJson[], marker: string) {
	const pad = ' '.repeat(marker.length)
	const lines: string[] = []
	content.forEach((block, index) => {
		const blockLines = serializeBlock(block).split('\n')
		const nested = block.type === 'bullet_list' || block.type === 'ordered_list' || block.type === 'task_list'
		if (index === 0) {
			if (block.type === 'task_list') {
				lines.push(marker)
				for (const line of blockLines) lines.push(`${pad}${line}`)
				return
			}
			lines.push(`${marker}${blockLines[0] ?? ''}`)
			for (const line of blockLines.slice(1)) lines.push(`${pad}${line}`)
			return
		}
		if (!nested) lines.push('')
		for (const line of blockLines) lines.push(`${pad}${line}`)
	})
	return lines.join('\n')
}
