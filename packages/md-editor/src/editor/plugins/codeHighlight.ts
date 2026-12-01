import type { Node as ProseMirrorNode } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { codeHighlighter, loadCodeHighlighter, rangesFromHighlighter, type HighlightRange } from '../codeHighlight.ts'

const key = new PluginKey<DecorationSet>('codeHighlight')
const rangeCache = new WeakMap<ProseMirrorNode, HighlightRange[]>()

// ponytail: one composing flag for every editor. A second editor composing at the same time would freeze this one's colors. Move the flag into plugin state if two MdEditors mount together.
let composing = false

function rangesFor(node: ProseMirrorNode) {
	const cached = rangeCache.get(node)
	if (cached) return cached
	const instance = codeHighlighter()
	if (!instance) return []
	// ponytail: retokenize the whole block. Keep a grammar checkpoint if one block gets large enough to stall typing.
	let ranges: HighlightRange[] = []
	try {
		ranges = rangesFromHighlighter(instance, node.textContent, String(node.attrs.language ?? ''))
	} catch {
		ranges = []
	}
	rangeCache.set(node, ranges)
	return ranges
}

function tokenStyle(range: HighlightRange) {
	const parts: string[] = []
	if (range.light) parts.push(`--shiki-light:${range.light}`)
	if (range.dark) parts.push(`--shiki-dark:${range.dark}`)
	return parts.join(';')
}

function build(doc: ProseMirrorNode) {
	if (!codeHighlighter()) return DecorationSet.empty
	const decorations: Decoration[] = []
	doc.descendants((node, pos) => {
		if (node.type.name !== 'code_block') return
		const start = pos + 1
		const contentEnd = pos + node.nodeSize - 1
		for (const range of rangesFor(node)) {
			const style = tokenStyle(range)
			const from = start + range.from
			const to = start + range.to
			if (!style || from >= to || to > contentEnd) continue
			decorations.push(Decoration.inline(from, to, { class: 'mded-token', style }))
		}
		return false
	})
	return DecorationSet.create(doc, decorations)
}

export const codeHighlightPlugin = new Plugin({
	key,
	state: {
		init(_config, state) {
			return build(state.doc)
		},
		apply(tr, value, _old, state) {
			if (composing) return value.map(tr.mapping, tr.doc)
			if (!codeHighlighter()) return DecorationSet.empty
			if (!tr.docChanged && tr.getMeta(key) !== 'ready') return value.map(tr.mapping, tr.doc)
			return build(state.doc)
		},
	},
	props: {
		decorations(state) {
			return key.getState(state) ?? DecorationSet.empty
		},
		handleDOMEvents: {
			compositionstart() {
				composing = true
				return false
			},
			compositionend(view) {
				composing = false
				queueMicrotask(() => {
					if (view.isDestroyed || !codeHighlighter()) return
					view.dispatch(view.state.tr.setMeta(key, 'ready'))
				})
				return false
			},
		},
	},
	view(editorView) {
		let dead = false
		void loadCodeHighlighter().then(() => {
			if (dead || editorView.isDestroyed || composing) return
			editorView.dispatch(editorView.state.tr.setMeta(key, 'ready'))
		})
		return {
			destroy() {
				dead = true
			},
		}
	},
})
