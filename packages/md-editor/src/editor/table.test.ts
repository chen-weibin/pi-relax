import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { history } from 'prosemirror-history'
import { TextSelection, type EditorState, type Transaction } from 'prosemirror-state'
import { selectedRect } from 'prosemirror-tables'
import type { EditorView } from 'prosemirror-view'
import { createEditorState } from './EditorCore.ts'
import { createEmptyDocJson, docJsonToMarkdown, markdownToDocJson } from './json.ts'
import { createEditorPlugins } from './plugins/keymap.ts'
import { blockInputRules } from './plugins/inputRules.ts'
import { deleteTableColumn, deleteTableRow, insertTableColumn, insertTableRow, setTableAlign } from './plugins/tableControls.ts'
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

	it('keeps left alignment as the default, pads short rows, and flattens extra blocks', () => {
		const aligned = markdownToDocJson('| a | b |\n| :--- | ---: |\n| 1 | 2 |')
		assert.equal(cell(aligned, 0, 0)?.attrs?.align, 'left')
		assert.equal(cell(aligned, 0, 1)?.attrs?.align, 'left')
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

	it('round-trips one alignment for the whole table', () => {
		const source = '| 左 | 中 | 右 |\n| :---: | :---: | :---: |\n| a | b | c |'
		const doc = markdownToDocJson(source)
		assert.equal(cell(doc, 0, 0)?.attrs?.align, 'center')
		assert.equal(cell(doc, 0, 2)?.attrs?.align, 'center')
		assert.equal(cell(doc, 1, 1)?.attrs?.align, 'center')
		assert.equal(docJsonToMarkdown(doc), source)

		const mixed = markdownToDocJson('| 左 | 中 |\n| :--- | ---: |\n| a | b |')
		assert.equal(cell(mixed, 0, 1)?.attrs?.align, 'left')
		assert.equal(docJsonToMarkdown(mixed), '| 左 | 中 |\n| --- | --- |\n| a | b |')
	})

	it('appends a column and a row', () => {
		const doc = markdownToDocJson('| 甲 | 乙 |\n| --- | --- |\n| 丙 | 丁 |')
		const withColumn = editTable(doc, '甲', (tr, rect) => insertTableColumn(tr, rect, rect.map.width))
		const table = withColumn.doc.firstChild
		assert.equal(table?.child(0).childCount, 3)
		assert.equal(table?.child(0).child(2).type.name, 'table_header')
		assert.equal(table?.child(0).child(2).textContent, '')
		assert.equal(table?.child(1).child(2).type.name, 'table_cell')
		assert.equal(table?.child(1).child(2).firstChild?.type.name, 'paragraph')
		const withRow = editTable(withColumn.doc.toJSON() as DocJson, '甲', (tr, rect) => insertTableRow(tr, rect, rect.map.height))
		assert.equal(withRow.doc.firstChild?.childCount, 3)
		assert.equal(withRow.doc.firstChild?.child(2).firstChild?.type.name, 'table_cell')
		assert.equal(docJsonToMarkdown(withRow.doc.toJSON() as DocJson).split('\n').length, 4)
	})

	it('deletes a row and replaces the last row or column with a paragraph', () => {
		const doc = markdownToDocJson('| 甲 | 乙 |\n| --- | --- |\n| 丙 | 丁 |')
		const deleted = editTable(doc, '甲', (tr, rect) => deleteTableRow(tr, rect, 1))
		assert.equal(docJsonToMarkdown(deleted.doc.toJSON() as DocJson), '| 甲 | 乙 |\n| --- | --- |')
		const cleared = editTable(deleted.doc.toJSON() as DocJson, '甲', (tr, rect) => deleteTableRow(tr, rect, 0))
		assert.equal(cleared.doc.firstChild?.type.name, 'paragraph')
		assert.equal(cleared.doc.textContent, '')

		const oneColumn = markdownToDocJson('| 甲 |\n| --- |\n| 乙 |')
		const removed = editTable(oneColumn, '甲', (tr, rect) => deleteTableColumn(tr, rect, 0))
		assert.equal(removed.doc.firstChild?.type.name, 'paragraph')
	})

	it('sets alignment on the whole table', () => {
		const doc = markdownToDocJson('| 甲 | 乙 |\n| --- | --- |\n| 丙 | 丁 |')
		const next = editTable(doc, '甲', (tr, rect) => setTableAlign(tr, rect, 'right'))
		const json = next.doc.toJSON() as DocJson
		assert.equal(cell(json, 0, 0)?.attrs?.align, 'right')
		assert.equal(cell(json, 0, 1)?.attrs?.align, 'right')
		assert.equal(cell(json, 1, 0)?.attrs?.align, 'right')
		assert.equal(cell(json, 1, 1)?.attrs?.align, 'right')
		assert.equal(docJsonToMarkdown(json), '| 甲 | 乙 |\n| ---: | ---: |\n| 丙 | 丁 |')
	})

	it('turns a lone table word into a blank 2x2 table', () => {
		const word = paragraph('table')
		const atEnd = endOfFirstBlock(word)
		const typed = typeSpace(word, atEnd)
		assert.equal(typed.handled, true)
		assertBlankTable(typed.state)

		const entered = pressEnter(word)
		assert.equal(entered.handled, true)
		assertBlankTable(entered.state)

		for (const text of ['Table', 'a table']) {
			const ignored = typeSpace(paragraph(text), endOfFirstBlock(paragraph(text)))
			assert.equal(ignored.handled, false)
			assert.equal(ignored.state.doc.firstChild?.type.name, 'paragraph')
			assert.equal(ignored.state.doc.textContent, text)
		}

		const middle = typeSpace(word, 3)
		assert.equal(middle.handled, false)
		assert.equal(middle.state.doc.textContent, 'table')

		const earlyEnter = pressEnter(word, 3)
		assert.equal(earlyEnter.state.doc.firstChild?.type.name, 'paragraph')
		assert.equal(earlyEnter.state.doc.textContent, 'table')

		const item = {
			type: 'doc',
			content: [
				{
					type: 'bullet_list',
					content: [
						{ type: 'list_item', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'table' }] }] },
					],
				},
			],
		} as DocJson
		const inList = typeSpace(item, endOfFirstBlock(item))
		assert.equal(inList.handled, false)
		assert.equal(inList.state.doc.firstChild?.type.name, 'bullet_list')
		const split = pressEnter(item)
		assert.equal(split.handled, true)
		assert.equal(split.state.doc.firstChild?.type.name, 'bullet_list')
		assert.equal(split.state.doc.textContent, 'table')
	})

	it('wraps the table in a horizontal scroll container', async () => {
		const { installTestDom } = await import('./testDom.ts')
		installTestDom()
		const { EditorState } = await import('prosemirror-state')
		const { EditorView } = await import('prosemirror-view')
		const { editorSchema } = await import('./schema.ts')
		const { tableViewPlugin } = await import('./plugins/tableView.ts')
		const mount = document.createElement('div')
		const view = new EditorView(mount, {
			state: EditorState.create({
				schema: editorSchema,
				doc: editorSchema.nodeFromJSON(markdownToDocJson('| 甲 | 乙 |\n| --- | --- |\n| 丙 | 丁 |')),
				plugins: [tableViewPlugin],
			}),
		})
		const scroll = view.dom.querySelector('.mded-table-scroll')
		assert.equal(scroll?.nodeName, 'DIV')
		assert.equal(scroll?.querySelector('tbody')?.textContent, '甲乙丙丁')
		view.destroy()
	})
})

function paragraph(text: string): DocJson {
	return { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] } as DocJson
}

function endOfFirstBlock(value: DocJson) {
	const state = createEditorState(value, createEditorPlugins(history()))
	return state.selection.$from.end()
}

function typeSpace(value: DocJson, from: number) {
	const view = {
		composing: false,
		state: createEditorState(value, createEditorPlugins(history())),
		dispatch(transaction: Transaction) {
			view.state = view.state.apply(transaction)
		},
	}
	const handled = blockInputRules.props.handleTextInput?.call(
		blockInputRules,
		view as unknown as EditorView,
		from,
		from,
		' ',
		() => view.state.tr,
	)
	return { handled, state: view.state }
}

function pressEnter(value: DocJson, at?: number) {
	let state = createEditorState(value, createEditorPlugins(history()))
	const pos = at ?? state.selection.$from.end()
	state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, pos)))
	return pressKey(state, 'Enter')
}

function assertBlankTable(state: EditorState) {
	const table = state.doc.firstChild
	assert.equal(state.doc.childCount, 1)
	assert.equal(table?.type.name, 'table')
	assert.equal(table?.childCount, 2)
	assert.equal(table?.child(0).childCount, 2)
	assert.equal(table?.child(1).childCount, 2)
	assert.equal(table?.child(0).child(0).type.name, 'table_header')
	assert.equal(table?.child(0).child(1).type.name, 'table_header')
	assert.equal(table?.child(1).child(0).type.name, 'table_cell')
	assert.equal(table?.child(1).child(1).type.name, 'table_cell')
	assert.equal(state.doc.textContent, '')
	const $from = state.selection.$from
	assert.equal($from.parent.type.name, 'paragraph')
	assert.equal($from.parentOffset, 0)
	assert.equal($from.node(-1).type.name, 'table_header')
	assert.equal($from.index(-2), 0)
	assert.equal($from.index(-3), 0)
}

function editTable(
	doc: DocJson,
	text: string,
	run: (tr: Transaction, rect: ReturnType<typeof selectedRect>) => Transaction | null,
) {
	const state = selectText(doc, text)
	const tr = run(state.tr, selectedRect(state))
	assert.ok(tr)
	return state.apply(tr)
}
