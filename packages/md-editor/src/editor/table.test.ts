import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { history } from 'prosemirror-history'
import { TextSelection, type EditorState, type Transaction } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { createEditorState } from './EditorCore.ts'
import { createEmptyDocJson, docJsonToMarkdown, markdownToDocJson } from './json.ts'
import { createEditorPlugins } from './plugins/keymap.ts'
import type { DocJson } from './types.ts'

function textEnd(value: DocJson, text: string) {
	const state = createEditorState(value, createEditorPlugins(history()))
	let pos = 1
	state.doc.descendants((node, nodePos) => {
		if (node.isText && node.text === text) pos = nodePos + text.length
	})
	return pos
}

function selectText(value: DocJson, text: string) {
	const state = createEditorState(value, createEditorPlugins(history()))
	return state.apply(state.tr.setSelection(TextSelection.create(state.doc, textEnd(value, text))))
}

function pressKey(state: EditorState, key: string) {
	let next = state
	const event = { key, shiftKey: key.startsWith('Shift-'), altKey: false, ctrlKey: false, metaKey: false } as KeyboardEvent
	const name = key.replace(/^Shift-/, '')
	for (const plugin of next.plugins) {
		const handle = plugin.props.handleKeyDown
		if (!handle) continue
		const view = {
			state: next,
			dispatch(transaction: Transaction) {
				next = next.apply(transaction)
			},
		}
		if (handle.call(plugin, view as EditorView, { ...event, key: name })) return { handled: true, state: next }
	}
	return { handled: false, state: next }
}

function cell(doc: DocJson, row: number, column: number) {
	const table = doc.content[0]
	assert.equal(table?.type, 'table')
	if (table?.type !== 'table') return null
	return table.content[row]?.content[column] ?? null
}

describe('tables', () => {
	it('round-trips header, body text, and inline marks', () => {
		const source = '| 名称 | 说明 |\n| --- | --- |\n| **甲** | `乙` |'
		const doc = markdownToDocJson(source)
		const header = cell(doc, 0, 0)
		const body = cell(doc, 1, 0)
		assert.equal(header?.type, 'table_header')
		assert.equal(body?.type, 'table_cell')
		assert.equal(body?.content[0]?.type === 'paragraph' && body.content[0].content?.[0]?.marks?.[0]?.type, 'strong')
		assert.equal(docJsonToMarkdown(doc), source)
		assert.deepEqual(markdownToDocJson(''), createEmptyDocJson())
	})

	it('keeps escaped pipes and pipes inside inline code', () => {
		const source = '| a\\|b | `c|d` |\n| --- | --- |\n| 1 | 2 |'
		const doc = markdownToDocJson(source)
		const pipe = cell(doc, 0, 0)
		const code = cell(doc, 0, 1)
		assert.equal(pipe?.content[0]?.type === 'paragraph' && pipe.content[0].content?.[0]?.text, 'a|b')
		assert.equal(code?.content[0]?.type === 'paragraph' && code.content[0].content?.[0]?.text, 'c|d')
		assert.equal(code?.content[0]?.type === 'paragraph' && code.content[0].content?.[0]?.marks?.[0]?.type, 'code')
		assert.equal(docJsonToMarkdown(doc), source)
	})

	it('drops alignment marks, pads short rows, and flattens extra blocks', () => {
		const aligned = markdownToDocJson('| a | b |\n| :--- | ---: |\n| 1 | 2 |')
		assert.equal(docJsonToMarkdown(aligned), '| a | b |\n| --- | --- |\n| 1 | 2 |')

		const short = markdownToDocJson('| a | b |\n| --- | --- |\n| 1 |')
		assert.equal(cell(short, 1, 1)?.content[0]?.type, 'paragraph')
		assert.equal(docJsonToMarkdown(short), '| a | b |\n| --- | --- |\n| 1 |  |')

		const stacked = {
			type: 'doc',
			content: [
				{
					type: 'table',
					content: [
						{
							type: 'table_row',
							content: [
								{
									type: 'table_header',
									content: [
										{ type: 'paragraph', content: [{ type: 'text', text: '甲' }] },
										{ type: 'paragraph', content: [{ type: 'text', text: '乙' }] },
									],
								},
							],
						},
						{
							type: 'table_row',
							content: [{ type: 'table_cell', content: [{ type: 'paragraph' }] }],
						},
					],
				},
			],
		} as DocJson
		const flat = markdownToDocJson(docJsonToMarkdown(stacked))
		const first = cell(flat, 0, 0)?.content[0]
		assert.equal(first?.type, 'paragraph')
		assert.equal(first?.type === 'paragraph' && first.content?.[0]?.text, '甲 乙')
	})

	it('drops tables inside quotes and lists', () => {
		const quote = markdownToDocJson('> | a | b |\n> | --- | --- |\n> | 1 | 2 |')
		assert.equal(quote.content[0]?.type, 'blockquote')
		assert.equal(docJsonToMarkdown(quote), '> ')
		assert.equal(JSON.stringify(quote).includes('table'), false)

		const withText = markdownToDocJson('> 前文\n>\n> | a | b |\n> | --- | --- |\n> | 1 | 2 |')
		assert.equal(docJsonToMarkdown(withText), '> 前文')

		const list = markdownToDocJson('- | a | b |\n  | --- | --- |\n  | 1 | 2 |')
		assert.equal(list.content[0]?.type, 'bullet_list')
		assert.equal(docJsonToMarkdown(list), '- ')
	})

	it('moves Tab inside a table and still sinks a list outside', () => {
		const doc = markdownToDocJson('| 甲 | 乙 |\n| --- | --- |\n| 丙 | 丁 |')
		const next = pressKey(selectText(doc, '甲'), 'Tab')
		assert.equal(next.handled, true)
		assert.equal(next.state.selection.$from.parent.textContent, '乙')
		assert.equal(next.state.doc.childCount, 1)
		assert.equal(next.state.doc.firstChild?.type.name, 'table')

		const last = pressKey(selectText(doc, '丁'), 'Tab')
		assert.equal(last.handled, false)
		assert.equal(last.state.doc.firstChild?.childCount, 2)

		const back = pressKey(next.state, 'Shift-Tab')
		assert.equal(back.handled, true)
		assert.equal(back.state.selection.$from.parent.textContent, '甲')

		const bullets = markdownToDocJson('- 甲\n- 乙')
		const sunk = pressKey(selectText(bullets, '乙'), 'Tab')
		assert.equal(sunk.handled, true)
		assert.equal(docJsonToMarkdown(sunk.state.doc.toJSON() as DocJson), '- 甲\n  - 乙')

		const reading = pressKey(createEditorState(doc, createEditorPlugins(history(), undefined, 'read')), 'Tab')
		assert.equal(reading.handled, false)
	})
})
