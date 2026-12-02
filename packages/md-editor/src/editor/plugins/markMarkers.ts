import { isHistoryTransaction } from 'prosemirror-history'
import { Fragment, Slice, type Mark, type Node as ProseMirrorNode, type Schema } from 'prosemirror-model'
import { EditorState, Plugin, PluginKey, TextSelection, type Command, type Transaction } from 'prosemirror-state'
import { docJsonToMarkdown, markdownToDocJson } from '../json.ts'
import { editorSchema } from '../schema.ts'
import type { DocJson, InlineJson } from '../types.ts'

const markSourceKey = new PluginKey<SourceState>('markSource')

const editableNames = ['link', 'em', 'strong', 'strike', 'code', 'text_color', 'background_color'] as const

const editable = new Set<string>(editableNames)

type Range = { from: number; to: number }

type SourceState = {
	mark: Range | null
	heading: Range | null
	/** 刚用语法或快捷键生成的标题、mark。光标离开前不插入定界符。 */
	quiet: Range | null
	semantic: DocJson
}

type SourceMeta = {
	mark?: Range | null
	heading?: Range | null
	quiet?: Range | null
	settle?: boolean
}

type Run = {
	from: number
	to: number
	text: string
	marks: readonly Mark[]
}

export function semanticDoc(state: EditorState): DocJson {
	return markSourceKey.getState(state)?.semantic ?? (state.doc.toJSON() as DocJson)
}

export function commitMarkSource(state: EditorState): Transaction | null {
	const plugin = markSourceKey.getState(state)
	const mark = plugin?.mark ?? null
	const heading = plugin?.heading ?? null
	if (!mark && !heading) {
		const span = sourceSpan(state.doc)
		if (!span) return null
		return finish(commitMarkRange(state.tr, span), { mark: null, heading: null })
	}
	let tr = state.tr
	if (mark) tr = commitMarkRange(tr, mark)
	if (heading) tr = commitHeadingRange(tr, mapRange(tr, heading) ?? heading)
	return finish(tr, { mark: null, heading: null })
}

export function textblockHasSource(state: EditorState, pos: number) {
	const mark = markSourceKey.getState(state)?.mark
	if (mark && pos >= mark.from && pos <= mark.to) return true
	const parent = state.doc.resolve(pos).parent
	if (!parent.isTextblock) return false
	const start = state.doc.resolve(pos).start()
	let cursor = start
	let inside = false
	parent.forEach((node) => {
		const from = cursor
		const to = from + node.nodeSize
		cursor = to
		if (!node.isText || !editorSchema.marks.source_marker.isInSet(node.marks)) return
		if (pos > from && pos < to) inside = true
	})
	return inside
}

export const markMarkersPlugin = new Plugin<SourceState>({
	key: markSourceKey,
	state: {
		init(_config, state) {
			return { ...rehydrate(state.doc), quiet: null, semantic: storedSemantic(state.doc, null) }
		},
		apply(tr, value, _old, newState) {
			if (isHistoryTransaction(tr)) return { ...rehydrate(newState.doc), quiet: null, semantic: storedSemantic(newState.doc, value.semantic) }
			const meta = tr.getMeta(markSourceKey) as SourceMeta | undefined
			return {
				mark: meta && 'mark' in meta ? (meta.mark ?? null) : mapRange(tr, value.mark),
				heading: meta && 'heading' in meta ? (meta.heading ?? null) : mapRange(tr, value.heading),
				quiet: meta && 'quiet' in meta ? (meta.quiet ?? null) : mapQuiet(tr, value.quiet),
				semantic: storedSemantic(newState.doc, value.semantic),
			}
		},
	},
	props: {
		handleKeyDown(view, event) {
			if (!shouldCommitOnKey(view.state, event)) return false
			const commit = commitMarkSource(view.state)
			if (!commit) return false
			view.dispatch(commit)
			return false
		},
		handleTextInput(view, from, to, text) {
			if (!textblockHasSource(view.state, from)) return false
			view.dispatch(view.state.tr.insertText(text, from, to).scrollIntoView())
			return true
		},
		clipboardTextSerializer(slice) {
			if (!fragmentHasSource(slice.content)) return ''
			// ponytail: 只复制到定界符时返回零宽字符，避免空串退回默认序列化把定界符抄出去。
			return plainFragment(slice.content) || '\u200b'
		},
	},
	appendTransaction(transactions, oldState, state) {
		if (transactions.some((tr) => isHistoryTransaction(tr) || (tr.getMeta(markSourceKey) as SourceMeta | undefined)?.settle)) return null
		const pluginState = markSourceKey.getState(state)
		if (!pluginState) return null
		const selection = state.selection
		const collapsed = selection instanceof TextSelection && selection.empty
		if (pluginState.quiet && collapsed && insideQuiet(state, pluginState.quiet)) return null
		const leftQuiet = pluginState.quiet != null && !(collapsed && insideQuiet(state, pluginState.quiet))
		if (collapsed && transactions.some((tr) => tr.docChanged) && !leftQuiet) {
			const created = createdRange(oldState, transactions, state)
			if (created) return state.tr.setMeta(markSourceKey, { quiet: created } satisfies SourceMeta)
		}
		// 代码高亮就绪这类事务不改选区。默认光标停在标题里时不能因此写出 #。
		if (!transactions.some((tr) => tr.selectionSet) && !pluginState.mark && !pluginState.heading) return null
		const inMark = pluginState.mark ? caretInside(state, pluginState.mark) : false
		const inHeading = pluginState.heading ? caretInside(state, pluginState.heading) : false
		if ((pluginState.mark && !inMark) || (pluginState.heading && !inHeading)) {
			let tr = state.tr
			if (pluginState.mark && !inMark) tr = commitMarkRange(tr, pluginState.mark)
			if (pluginState.heading && !inHeading) tr = commitHeadingRange(tr, mapRange(tr, pluginState.heading) ?? pluginState.heading)
			return finish(tr, {
				...(pluginState.mark && !inMark ? { mark: null } : {}),
				...(pluginState.heading && !inHeading ? { heading: null } : {}),
			})
		}
		if (!(selection instanceof TextSelection) || !selection.empty) {
			return leftQuiet ? state.tr.setMeta(markSourceKey, { quiet: null } satisfies SourceMeta) : syncHeadingLevel(state)
		}
		let tr = state.tr
		const meta: SourceMeta = {}
		if (leftQuiet) meta.quiet = null
		if (!pluginState.heading && selection.$from.parent.type.name === 'heading') {
			const heading = insertHeadingPrefix(tr, state)
			tr = heading.tr
			meta.heading = heading.range
		}
		if (!pluginState.mark) {
			const run = findRun(state.doc, selection.from)
			if (run) {
				const mark = insertMark(tr, state, run)
				tr = mark.tr
				meta.mark = mark.range
			}
		}
		if (tr.steps.length > 0 || leftQuiet) return tr.setMeta(markSourceKey, meta)
		return syncHeadingLevel(state)
	},
})

export function commitFirst(command: Command): Command {
	return (state, dispatch, view) => {
		const commit = commitMarkSource(state)
		if (!commit) return command(state, dispatch, view)
		if (!dispatch) return command(state.apply(commit), undefined, view)
		if (!view) return false
		dispatch(commit)
		return command(view.state, dispatch, view)
	}
}

function shouldCommitOnKey(state: EditorState, event: KeyboardEvent) {
	const plugin = markSourceKey.getState(state)
	if (!plugin?.mark && !plugin?.heading) return false
	if (event.key === 'Enter') return true
	const selection = state.selection
	if (!(selection instanceof TextSelection) || !selection.empty) return false
	if (event.key === 'Backspace') return selection.$from.parentOffset === 0
	if (event.key === 'Delete') return selection.$from.parentOffset === selection.$from.parent.content.size
	return false
}

function caretInside(state: EditorState, range: Range) {
	const selection = state.selection
	return (
		selection instanceof TextSelection &&
		selection.empty &&
		selection.from >= range.from &&
		selection.from <= range.to &&
		sameTextblock(state.doc, range.from, range.to)
	)
}

function insertMark(tr: Transaction, state: EditorState, run: Run) {
	const from = tr.mapping.map(run.from, 1)
	const to = tr.mapping.map(run.to, -1)
	const { open, close } = delimiterTexts(run.marks)
	const marker = editorSchema.marks.source_marker.create()
	const nodes = [
		...open.map((text) => state.schema.text(text, [marker])),
		state.schema.text(run.text, run.marks),
		...close.map((text) => state.schema.text(text, [marker])),
	]
	const openLength = open.join('').length
	const atEnd = state.selection.from === run.to
	const offset = Math.max(0, Math.min(run.text.length, state.selection.from - run.from))
	const end = from + openLength + run.text.length + close.join('').length
	const next = tr.replaceWith(from, to, nodes)
	const caret = atEnd ? end : from + openLength + offset
	return { tr: next.setSelection(TextSelection.create(next.doc, caret)), range: { from, to: end } }
}

function insertHeadingPrefix(tr: Transaction, state: EditorState) {
	const parent = state.selection.$from.parent
	const start = tr.mapping.map(state.selection.$from.start(), -1)
	const end = tr.mapping.map(state.selection.$from.start() + parent.content.size, 1)
	const prefix = `${'#'.repeat(parent.attrs.level as number)} `
	const marker = editorSchema.marks.source_marker.create()
	const next = tr.insert(start, state.schema.text(prefix, [marker]))
	return { tr: next, range: { from: start, to: next.mapping.map(end, 1) } }
}

function syncHeadingLevel(state: EditorState) {
	const parent = state.selection.$from.parent
	if (parent.type.name !== 'heading') return null
	const level = headingPrefixLevel(parent)
	if (!level || level === parent.attrs.level) return null
	return state.tr.setNodeMarkup(state.selection.$from.before(), undefined, { level })
}

function commitMarkRange(tr: Transaction, range: Range) {
	const doc = tr.doc
	if (!sameTextblock(doc, range.from, range.to)) return stripAllSource(tr)
	const parsed = parseInlineSource(doc.textBetween(range.from, range.to))
	return parsed ? tr.replaceWith(range.from, range.to, textNodes(doc.type.schema, parsed)) : stripRange(tr, range)
}

function commitHeadingRange(tr: Transaction, range: Range) {
	const doc = tr.doc
	if (!sameTextblock(doc, range.from, range.to)) return deleteSourceNodes(tr, range)
	const parent = doc.resolve(range.from).parent
	if (parent.type.name !== 'heading') return deleteSourceNodes(tr, range)
	const parsed = parseHeadingSource(parent.textContent)
	if (parsed) {
		const pos = doc.resolve(range.from).before()
		return tr.replaceWith(pos, pos + parent.nodeSize, editorSchema.nodeFromJSON(parsed))
	}
	const prefix = sourcePrefix(parent)
	const next = deleteSourceNodes(tr, range)
	if (prefix.startsWith('#')) return next
	const mapped = next.mapping.map(range.from, -1)
	const after = next.doc.resolve(mapped)
	if (after.parent.type.name !== 'heading') return next
	const nodePos = after.before()
	return next.replaceWith(nodePos, nodePos + after.parent.nodeSize, editorSchema.nodes.paragraph.create(null, after.parent.content))
}

function finish(tr: Transaction, meta: SourceMeta) {
	return tr.setMeta(markSourceKey, { ...meta, settle: true } satisfies SourceMeta)
}

function mapRange(tr: Transaction, range: Range | null) {
	if (!range) return null
	const from = tr.mapping.map(range.from, -1)
	const to = tr.mapping.map(range.to, 1)
	return from < to ? { from, to } : null
}

function mapQuiet(tr: Transaction, range: Range | null) {
	if (!range) return null
	const from = tr.mapping.map(range.from, -1)
	const to = tr.mapping.map(range.to, 1)
	return from <= to ? { from, to } : null
}

function insideQuiet(state: EditorState, range: Range) {
	const selection = state.selection
	return selection instanceof TextSelection && selection.from >= range.from && selection.from <= range.to && sameTextblock(state.doc, range.from, range.to)
}

function createdRange(oldState: EditorState, transactions: readonly Transaction[], state: EditorState): Range | null {
	const selection = state.selection
	if (!(selection instanceof TextSelection) || !selection.empty) return null
	if (selection.$from.parent.type.name === 'heading' && oldState.selection.$from.parent.type.name !== 'heading') {
		return { from: selection.$from.start(), to: selection.$from.end() }
	}
	const run = findRun(state.doc, selection.from)
	if (!run || !markWasCreated(oldState, transactions, run)) return null
	return { from: run.from, to: run.to }
}

function markWasCreated(oldState: EditorState, transactions: readonly Transaction[], run: Run) {
	let from = run.from
	let to = run.to
	for (let index = transactions.length - 1; index >= 0; index -= 1) {
		const mapping = transactions[index]?.mapping.invert()
		if (!mapping) continue
		from = mapping.map(from, 1)
		to = mapping.map(to, -1)
	}
	if (from >= to) return true
	let seen = false
	let created = false
	oldState.doc.nodesBetween(from, Math.min(to, oldState.doc.content.size), (node) => {
		if (!node.isText) return
		seen = true
		const same = run.marks.every((mark) => node.marks.some((other) => other.eq(mark)))
		if (!same) created = true
	})
	return !seen || created
}

function stripRange(tr: Transaction, range: Range) {
	const markerType = editorSchema.marks.source_marker
	const cuts: [number, number][] = []
	tr.doc.nodesBetween(range.from, range.to, (node, pos) => {
		if (!node.isText || !markerType.isInSet(node.marks)) return
		const from = Math.max(pos, range.from)
		const to = Math.min(pos + node.nodeSize, range.to)
		if (from < to) cuts.push([from, to])
	})
	for (const [from, to] of cuts.reverse()) tr = tr.delete(from, to)
	const from = tr.mapping.map(range.from, -1)
	const to = tr.mapping.map(range.to, 1)
	if (from < to) {
		for (const name of editableNames) tr = tr.removeMark(from, to, editorSchema.marks[name])
	}
	return tr
}

function stripAllSource(tr: Transaction) {
	const span = sourceSpan(tr.doc)
	return span ? stripRange(tr, span) : tr
}

function findRun(doc: ProseMirrorNode, pos: number) {
	const $pos = doc.resolve(pos)
	if (!$pos.parent.isTextblock || $pos.parent.type.spec.code) return null
	const hits = collectRuns($pos.parent, $pos.start()).filter((run) => pos >= run.from && pos <= run.to)
	const inner = hits.filter((run) => pos < run.to)
	const matched = inner.length > 0 ? inner : hits
	if (matched.length === 0) return null
	if (matched.length === 1) return matched[0]
	const wanted = markKey($pos.marks().filter((mark) => editable.has(mark.type.name)))
	return matched.find((run) => markKey(run.marks) === wanted) ?? matched[0]
}

function collectRuns(parent: ProseMirrorNode, start: number) {
	const runs: Run[] = []
	let cursor = start
	parent.forEach((child) => {
		const from = cursor
		const to = from + child.nodeSize
		cursor = to
		if (!child.isText || !child.text) return
		const marks = child.marks.filter((mark) => editable.has(mark.type.name))
		if (marks.length === 0) return
		const last = runs[runs.length - 1]
		if (last && last.to === from && sameMarks(last.marks, marks)) {
			last.to = to
			last.text += child.text
			return
		}
		runs.push({ from, to, text: child.text, marks })
	})
	return runs
}

function delimiterTexts(marks: readonly Mark[]) {
	const open: string[] = []
	const close: string[] = []
	const wrap = (left: string, right: string) => {
		open.push(left)
		close.unshift(right)
	}
	const color = marks.find((mark) => mark.type.name === 'text_color')?.attrs.color as string | undefined
	const background = marks.find((mark) => mark.type.name === 'background_color')?.attrs.color as string | undefined
	const styles = [color ? `color: ${color}` : '', background ? `background-color: ${background}` : ''].filter(Boolean)
	if (styles.length > 0) wrap(`<span style="${styles.join('; ')};">`, '</span>')
	const link = marks.find((mark) => mark.type.name === 'link')
	if (link) wrap('[', `](${(link.attrs.href as string | undefined) ?? ''})`)
	if (marks.some((mark) => mark.type.name === 'em')) wrap('*', '*')
	if (marks.some((mark) => mark.type.name === 'strong')) wrap('**', '**')
	if (marks.some((mark) => mark.type.name === 'strike')) wrap('~~', '~~')
	if (marks.some((mark) => mark.type.name === 'code')) wrap('`', '`')
	return { open, close }
}

function parseInlineSource(source: string) {
	if (source.includes('\n')) return null
	const doc = markdownToDocJson(source)
	if (doc.content.length !== 1) return null
	const block = doc.content[0]
	if (!block || block.type !== 'paragraph') return null
	if (docJsonToMarkdown(doc) !== source) return null
	const inlines = block.content ?? []
	const visible = inlines.map((inline) => inline.text).join('')
	// 没被解析吃掉、又落在普通文字上的定界符，例如少了一个 * 变成「*」加斜体。半截源码不能当成功。
	if (visible === source && /[*~`[\]]|<\/?span/.test(source)) return null
	if (inlines.some((inline) => !inline.marks?.length && /[*~`[\]<>]/.test(inline.text))) return null
	return inlines
}

function textNodes(schema: Schema, inlines: readonly InlineJson[]) {
	return inlines.map((inline) => {
		const marks = (inline.marks ?? []).map((mark) => {
			if (mark.type === 'link') return editorSchema.marks.link.create({ href: mark.attrs.href })
			if (mark.type === 'text_color') return editorSchema.marks.text_color.create({ color: mark.attrs.color })
			if (mark.type === 'background_color') return editorSchema.marks.background_color.create({ color: mark.attrs.color })
			return editorSchema.marks[mark.type].create()
		})
		return schema.text(inline.text, marks)
	})
}

function parseHeadingSource(source: string) {
	if (source.includes('\n')) return null
	const doc = markdownToDocJson(source)
	if (doc.content.length !== 1) return null
	const block = doc.content[0]
	if (!block || block.type !== 'heading') return null
	if (docJsonToMarkdown(doc) !== source) return null
	const inlines = block.content ?? []
	if (inlines.some((inline) => !inline.marks?.length && /[*~`[\]<>]/.test(inline.text))) return null
	return block
}

function headingPrefixLevel(node: ProseMirrorNode) {
	const level = /^(#{1,6}) $/.exec(sourcePrefix(node))?.[1]
	return level ? level.length : null
}

function sourcePrefix(node: ProseMirrorNode) {
	const first = node.firstChild
	if (!first?.isText || !first.text || !editorSchema.marks.source_marker.isInSet(first.marks)) return ''
	return first.text
}

function projectDoc(doc: ProseMirrorNode) {
	const block = textblockWithSource(doc)
	if (!block) return doc
	if (block.node.type.name === 'heading') return projectHeading(doc, block.pos, block.node)
	const span = markerSpan(block.node, block.pos)
	if (!span) return doc
	const parsed = parseInlineSource(doc.textBetween(span.from, span.to))
	if (!parsed) return null
	try {
		return doc.replace(span.from, span.to, new Slice(Fragment.from(textNodes(doc.type.schema, parsed)), 0, 0))
	} catch {
		return null
	}
}

function projectHeading(doc: ProseMirrorNode, pos: number, node: ProseMirrorNode) {
	const prefix = sourcePrefix(node)
	if (/^(#{1,6}) $/.test(prefix)) {
		const parsed = parseHeadingSource(node.textContent)
		if (!parsed) return null
		try {
			return doc.replace(pos, pos + node.nodeSize, new Slice(Fragment.from(editorSchema.nodeFromJSON(parsed)), 0, 0))
		} catch {
			return null
		}
	}
	if (prefix.startsWith('#')) return null
	const children: ProseMirrorNode[] = []
	node.forEach((child) => {
		if (child.isText && editorSchema.marks.source_marker.isInSet(child.marks)) return
		children.push(child)
	})
	try {
		const paragraph = editorSchema.nodes.paragraph.create(null, children)
		return doc.replace(pos, pos + node.nodeSize, new Slice(Fragment.from(paragraph), 0, 0))
	} catch {
		return null
	}
}

function textblockWithSource(doc: ProseMirrorNode) {
	const found: { current: { pos: number; node: ProseMirrorNode } | null } = { current: null }
	doc.descendants((node, pos) => {
		if (found.current || !node.isTextblock) return
		node.forEach((child) => {
			if (child.isText && editorSchema.marks.source_marker.isInSet(child.marks)) found.current = { pos, node }
		})
		return false
	})
	return found.current
}

function markerSpan(node: ProseMirrorNode, pos: number): Range | null {
	let from = -1
	let to = -1
	let cursor = pos + 1
	node.forEach((child) => {
		const start = cursor
		const end = start + child.nodeSize
		cursor = end
		if (!child.isText || !editorSchema.marks.source_marker.isInSet(child.marks)) return
		if (from < 0) from = start
		to = end
	})
	return from < 0 ? null : { from, to }
}

function rehydrate(doc: ProseMirrorNode): { mark: Range | null; heading: Range | null } {
	const block = textblockWithSource(doc)
	if (!block) return { mark: null, heading: null }
	const markers = sourceRanges(block.node, block.pos)
	const mark = rangeOf(markers)
	if (block.node.type.name !== 'heading') return { mark, heading: null }
	const heading = { from: block.pos + 1, to: block.pos + block.node.nodeSize - 1 }
	const prefixLength = sourcePrefix(block.node).length
	const rest = markers.filter((range) => range.from !== heading.from || range.to - range.from !== prefixLength)
	return { mark: rangeOf(rest), heading }
}

function sourceRanges(node: ProseMirrorNode, pos: number) {
	const ranges: Range[] = []
	let cursor = pos + 1
	node.forEach((child) => {
		const from = cursor
		const to = from + child.nodeSize
		cursor = to
		if (child.isText && editorSchema.marks.source_marker.isInSet(child.marks)) ranges.push({ from, to })
	})
	return ranges
}

function rangeOf(ranges: Range[]): Range | null {
	const first = ranges[0]
	const last = ranges[ranges.length - 1]
	return first && last ? { from: first.from, to: last.to } : null
}

function deleteSourceNodes(tr: Transaction, range: Range) {
	const markerType = editorSchema.marks.source_marker
	const cuts: [number, number][] = []
	tr.doc.nodesBetween(range.from, range.to, (node, pos) => {
		if (!node.isText || !markerType.isInSet(node.marks)) return
		const from = Math.max(pos, range.from)
		const to = Math.min(pos + node.nodeSize, range.to)
		if (from < to) cuts.push([from, to])
	})
	for (const [from, to] of cuts.reverse()) tr = tr.delete(from, to)
	return tr
}

function storedSemantic(doc: ProseMirrorNode, previous: DocJson | null) {
	const projected = projectDoc(doc)
	if (projected) return projected.toJSON() as DocJson
	if (!sourceSpan(doc)) return doc.toJSON() as DocJson
	if (previous) return previous
	return stripAllSource(EditorState.create({ schema: doc.type.schema, doc }).tr).doc.toJSON() as DocJson
}

function sourceSpan(doc: ProseMirrorNode): Range | null {
	let from = -1
	let to = -1
	doc.descendants((node, pos) => {
		if (!node.isText || !editorSchema.marks.source_marker.isInSet(node.marks)) return
		if (from < 0) from = pos
		to = pos + node.nodeSize
	})
	if (from < 0 || to < from) return null
	return { from, to }
}

function sameTextblock(doc: ProseMirrorNode, from: number, to: number) {
	try {
		const $from = doc.resolve(from)
		const $to = doc.resolve(to)
		return $from.sameParent($to) && $from.parent.isTextblock
	} catch {
		return false
	}
}

function sameMarks(left: readonly Mark[], right: readonly Mark[]) {
	return left.length === right.length && left.every((mark) => mark.isInSet(right))
}

function markKey(marks: readonly Mark[]) {
	return marks.map((mark) => `${mark.type.name}:${JSON.stringify(mark.attrs)}`).join('|')
}

function fragmentHasSource(fragment: Fragment) {
	let found = false
	fragment.descendants((node) => {
		if (node.isText && node.marks.some((mark) => mark.type.name === 'source_marker')) found = true
	})
	return found
}

function plainFragment(fragment: Fragment) {
	let text = ''
	fragment.forEach((node) => {
		if (node.isBlock && text) text += '\n\n'
		text += plainNode(node)
	})
	return text
}

function plainNode(node: ProseMirrorNode): string {
	if (node.isText) return node.marks.some((mark) => mark.type.name === 'source_marker') ? '' : (node.text ?? '')
	let text = ''
	node.forEach((child) => {
		text += plainNode(child)
	})
	return text
}
