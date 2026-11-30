import { type Mark, type Node as ProseMirrorNode } from 'prosemirror-model'
import { Plugin, TextSelection } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'

const markerOrder = ['link', 'em', 'strong', 'strike', 'code'] as const

type MarkerName = (typeof markerOrder)[number]

const openText: Record<MarkerName, string> = {
	link: '[',
	em: '*',
	strong: '**',
	strike: '~~',
	code: '`',
}

type MarkRange = {
	from: number
	to: number
	mark: Mark
}

export const markMarkersPlugin = new Plugin({
	props: {
		decorations(state) {
			const { selection } = state
			if (!(selection instanceof TextSelection)) return DecorationSet.empty
			const decorations: Decoration[] = []
			for (const block of textblocks(state.doc, selection.from, selection.to)) {
				for (const range of markRanges(block.node, block.pos + 1)) {
					if (!intersects(range, selection.from, selection.to)) continue
					const name = range.mark.type.name as MarkerName
					const depth = markerOrder.length - markerOrder.indexOf(name)
					decorations.push(markerWidget(range.from, openText[name], -depth, `${name}:${range.from}:open`))
					decorations.push(markerWidget(range.to, closeText(range.mark), depth, `${name}:${range.to}:close`))
				}
			}
			decorations.sort((a, b) => a.from - b.from || (a.spec.side ?? 0) - (b.spec.side ?? 0))
			return DecorationSet.create(state.doc, decorations)
		},
	},
})

function textblocks(doc: ProseMirrorNode, from: number, to: number) {
	const blocks: { node: ProseMirrorNode; pos: number }[] = []
	const seen = new Set<number>()
	const add = (node: ProseMirrorNode, pos: number) => {
		if (!node.isTextblock || seen.has(pos)) return
		seen.add(pos)
		blocks.push({ node, pos })
	}
	const $from = doc.resolve(from)
	const $to = doc.resolve(to)
	if ($from.depth > 0) add($from.parent, $from.before($from.depth))
	if ($to.depth > 0) add($to.parent, $to.before($to.depth))
	doc.nodesBetween(from, to, (node, pos) => {
		if (!node.isTextblock) return
		add(node, pos)
		return false
	})
	return blocks
}

function markRanges(parent: ProseMirrorNode, start: number) {
	const ranges: MarkRange[] = []
	const open = new Map<string, MarkRange>()
	parent.forEach((child, offset) => {
		const from = start + offset
		const to = from + child.nodeSize
		const marks = child.isText ? child.marks.filter(isMarker) : []
		const keys = new Set(marks.map(markKey))
		for (const [key, range] of open) {
			if (!keys.has(key)) {
				ranges.push(range)
				open.delete(key)
			}
		}
		for (const mark of marks) {
			const key = markKey(mark)
			const current = open.get(key)
			if (current) current.to = to
			else open.set(key, { from, to, mark })
		}
	})
	for (const range of open.values()) ranges.push(range)
	return ranges
}

function intersects(range: MarkRange, from: number, to: number) {
	if (from === to) return from >= range.from && from <= range.to
	return from < range.to && to > range.from
}

function isMarker(mark: Mark) {
	return (markerOrder as readonly string[]).includes(mark.type.name)
}

function markKey(mark: Mark) {
	return `${mark.type.name}:${JSON.stringify(mark.attrs)}`
}

function closeText(mark: Mark) {
	if (mark.type.name === 'link') return `](${mark.attrs.href ?? ''})`
	return openText[mark.type.name as MarkerName]
}

function markerWidget(pos: number, marker: string, side: number, key: string) {
	return Decoration.widget(
		pos,
		() => {
			const span = document.createElement('span')
			span.className = 'mded-marker'
			span.textContent = marker
			span.contentEditable = 'false'
			return span
		},
		{ marker, side, ignoreSelection: true, key },
	)
}
