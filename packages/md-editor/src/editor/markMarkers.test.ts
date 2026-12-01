import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { history } from 'prosemirror-history'
import { NodeSelection, TextSelection } from 'prosemirror-state'
import { type DecorationSet } from 'prosemirror-view'
import { createEditorState } from './EditorCore.ts'
import { markdownToDocJson } from './json.ts'
import { createEditorPlugins } from './plugins/keymap.ts'
import { markMarkersPlugin } from './plugins/markMarkers.ts'
import { editorSchema } from './schema.ts'
import type { DocJson } from './types.ts'

function markers(value: DocJson, from: number, to = from) {
	const state = createEditorState(value, [markMarkersPlugin])
	const next = state.apply(state.tr.setSelection(TextSelection.create(state.doc, from, to)))
	const set = markMarkersPlugin.props.decorations?.call(markMarkersPlugin, next) as DecorationSet
	assert.equal(next.doc.textContent, state.doc.textContent)
	return set.find().map((decoration) => decoration.spec.marker as string)
}

describe('mark markers', () => {
	it('draws delimiters around the touched mark and leaves the document text alone', () => {
		const value = markdownToDocJson('甲**粗**乙')
		assert.deepEqual(markers(value, 1), [])
		assert.deepEqual(markers(value, 2), ['**', '**'])
		assert.deepEqual(markers(value, 3), ['**', '**'])
		assert.deepEqual(markers(value, 4), [])
		assert.deepEqual(markers(value, 2, 3), ['**', '**'])
	})

	it('draws the whole run when only part of it is selected', () => {
		const value = markdownToDocJson('**甲乙**')
		assert.deepEqual(markers(value, 1, 2), ['**', '**'])
	})

	it('merges adjacent text with the same mark into one pair', () => {
		const strong = editorSchema.marks.strong.create()
		const doc = editorSchema.node('doc', null, [
			editorSchema.node('paragraph', null, [editorSchema.text('甲', [strong]), editorSchema.text('乙', [strong])]),
		])
		const value = doc.toJSON() as DocJson
		assert.deepEqual(markers(value, 2), ['**', '**'])
	})

	it('stacks em outside strong, and shows a link href and code backticks', () => {
		const em = editorSchema.marks.em.create()
		const strong = editorSchema.marks.strong.create()
		const doc = editorSchema.node('doc', null, [
			editorSchema.node('paragraph', null, [editorSchema.text('斜粗', [em, strong])]),
		])
		assert.deepEqual(markers(doc.toJSON() as DocJson, 2), ['*', '**', '**', '*'])

		const link = markdownToDocJson('[去](https://example.com)')
		assert.deepEqual(markers(link, 2), ['[', '](https://example.com)'])

		const code = markdownToDocJson('`码`')
		assert.deepEqual(markers(code, 2), ['`', '`'])

		const strike = markdownToDocJson('~~删~~')
		assert.deepEqual(markers(strike, 2), ['~~', '~~'])
	})

	it('skips color marks and node selections', () => {
		const colored = markdownToDocJson('<span style="color: #e03131;">红</span>')
		assert.deepEqual(markers(colored, 1), [])

		const state = createEditorState(markdownToDocJson('**粗**'), [markMarkersPlugin])
		const node = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, 0)))
		const set = markMarkersPlugin.props.decorations?.call(markMarkersPlugin, node) as DecorationSet
		assert.deepEqual(set.find(), [])
	})

	it('stays off the read-mode plugin list', () => {
		const historyPlugin = history()
		assert.equal(createEditorPlugins(historyPlugin).includes(markMarkersPlugin), true)
		assert.equal(createEditorPlugins(historyPlugin, undefined, 'read').includes(markMarkersPlugin), false)
	})
})
