import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { TextSelection } from 'prosemirror-state'
import { createEditorState } from './EditorCore.ts'
import { docJsonToMarkdown, markdownToDocJson } from './json.ts'
import { colorTransaction, selectionAllowsColor } from './plugins/colorMenu.ts'
import { editorSchema } from './schema.ts'
import type { DocJson } from './types.ts'

function paragraph(text: string): DocJson {
	return { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] }
}

function selected(value: DocJson, from = 1, to = 1 + (value.content[0]?.type === 'paragraph' ? (value.content[0].content?.[0]?.text.length ?? 0) : 0)) {
	const state = createEditorState(value, [])
	return state.apply(state.tr.setSelection(TextSelection.create(state.doc, from, to)))
}

describe('color marks', () => {
	it('round-trips span colors and drops anything that is not hex', () => {
		assert.equal(
			docJsonToMarkdown(markdownToDocJson('<span style="color: #e03131;">文字</span>')),
			'<span style="color: #e03131;">文字</span>',
		)
		assert.equal(
			docJsonToMarkdown(markdownToDocJson('<span style="color: #e03131; background-color: #fff3bf;">文字</span>')),
			'<span style="color: #e03131; background-color: #fff3bf;">文字</span>',
		)
		assert.equal(
			docJsonToMarkdown(markdownToDocJson('<span style="color: #f00;">字</span>')),
			'<span style="color: #ff0000;">字</span>',
		)
		assert.equal(docJsonToMarkdown(markdownToDocJson('<span style="color: red;">文字</span>')), '文字')
		assert.equal(docJsonToMarkdown(markdownToDocJson('<font color="#00ff00">字</font>')), '<span style="color: #00ff00;">字</span>')
		assert.equal(
			docJsonToMarkdown(markdownToDocJson('<span style="color: #e03131;">**粗**</span>')),
			'<span style="color: #e03131;">**粗**</span>',
		)
		assert.equal(docJsonToMarkdown(markdownToDocJson('<span style="color: #e03131;">`码`</span>')), '`码`')
		assert.equal(docJsonToMarkdown(markdownToDocJson('<div>甲</div>')), '')
		assert.equal(docJsonToMarkdown(markdownToDocJson('<b>粗</b>')), '粗')
	})

	it('paints and clears the selection, and skips inline code', () => {
		const state = selected(paragraph('颜色'))
		const painted = state.apply(colorTransaction(state, editorSchema.marks.text_color, '#E03131')!)
		assert.equal(painted.doc.firstChild?.firstChild?.marks[0]?.attrs.color, '#e03131')
		const cleared = painted.apply(colorTransaction(painted, editorSchema.marks.text_color, null)!)
		assert.equal(cleared.doc.firstChild?.firstChild?.marks.length, 0)

		const coded = selected({
			type: 'doc',
			content: [{ type: 'paragraph', content: [{ type: 'text', text: '码', marks: [{ type: 'code' }] }] }],
		})
		assert.equal(selectionAllowsColor(coded), false)
		assert.equal(colorTransaction(coded, editorSchema.marks.background_color, '#fff3bf'), null)

		const fenced = createEditorState(markdownToDocJson('```\nconst a = 1\n```'), [])
		let from = 1
		let to = 1
		fenced.doc.descendants((node, pos) => {
			if (node.isText && node.text) {
				from = pos
				to = pos + node.text.length
			}
		})
		const block = fenced.apply(fenced.tr.setSelection(TextSelection.create(fenced.doc, from, to)))
		assert.equal(selectionAllowsColor(block), false)
		assert.equal(colorTransaction(block, editorSchema.marks.text_color, '#e03131'), null)
	})
})