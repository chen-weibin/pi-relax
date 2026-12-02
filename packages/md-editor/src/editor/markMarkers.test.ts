import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { baseKeymap } from 'prosemirror-commands'
import { history, redo, undo } from 'prosemirror-history'
import { NodeSelection, TextSelection, type EditorState, type Transaction } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { blockInputRules } from './plugins/inputRules.ts'
import { commandBindings, createEditorPlugins } from './plugins/keymap.ts'
import { commitMarkSource, markMarkersPlugin, semanticDoc } from './plugins/markMarkers.ts'
import { editorSchema } from './schema.ts'
import { createEditorState, emittedValue } from './EditorCore.ts'
import { markdownToDocJson } from './json.ts'

import type { DocJson } from './types.ts'

function typeRule(state: EditorState, text: string) {
	const at = state.selection.from
	const view = {
		composing: false,
		state,
		dispatch(transaction: Transaction) {
			view.state = view.state.apply(transaction)
		},
	}
	blockInputRules.props.handleTextInput?.call(blockInputRules, view as unknown as EditorView, at, at, text, () => view.state.tr)
	return view.state
}

function plugins() {
	return createEditorPlugins(history())
}

function place(value: DocJson, pos: number) {
	const state = createEditorState(value, plugins())
	return state.apply(state.tr.setSelection(TextSelection.create(state.doc, pos)))
}

function textPos(state: EditorState, text: string) {
	let found = -1
	state.doc.descendants((node, pos) => {
		if (found >= 0 || !node.isText || node.text !== text) return
		found = pos
	})
	assert.ok(found >= 0, text)
	return found
}

function enter(value: DocJson, text: string) {
	const state = createEditorState(value, plugins())
	const pos = textPos(state, text)
	return state.apply(state.tr.setSelection(TextSelection.create(state.doc, pos)))
}

function leave(state: EditorState) {
	return state.apply(state.tr.setSelection(NodeSelection.create(state.doc, 0)))
}

function names(state: EditorState) {
	const found: string[] = []
	state.doc.descendants((node) => {
		if (!node.isText) return
		for (const mark of node.marks) found.push(mark.type.name)
	})
	return found
}

function semanticText(state: EditorState) {
	return editorSchema.nodeFromJSON(semanticDoc(state)).textContent
}

function stored(state: EditorState) {
	return JSON.stringify(semanticDoc(state))
}

function viewOf(state: EditorState) {
	const view = {
		state,
		dispatch(tr: Transaction) {
			view.state = view.state.apply(tr)
		},
	}
	return view
}

function replaceInSource(state: EditorState, fromText: string, toText: string, which: 'all' | 'first' | 'last' = 'all') {
	const ranges: { from: number; to: number }[] = []
	state.doc.descendants((node, pos) => {
		if (!node.isText || !node.text || !editorSchema.marks.source_marker.isInSet(node.marks)) return
		let index = node.text.indexOf(fromText)
		while (index >= 0) {
			ranges.push({ from: pos + index, to: pos + index + fromText.length })
			index = node.text.indexOf(fromText, index + fromText.length)
		}
	})
	assert.ok(ranges.length > 0)
	const picked = which === 'first' ? ranges.slice(0, 1) : which === 'last' ? ranges.slice(-1) : ranges
	const marker = editorSchema.marks.source_marker.create()
	let tr = state.tr
	for (const range of picked.reverse()) tr = tr.replaceWith(range.from, range.to, state.schema.text(toText, [marker]))
	return state.apply(tr)
}

describe('mark source', () => {
	it('writes delimiters into the document and keeps them out of the stored json', () => {
		const opened = enter(markdownToDocJson('甲**粗**乙'), '粗')
		assert.equal(opened.doc.textContent, '甲**粗**乙')
		assert.ok(names(opened).includes('source_marker'))
		assert.ok(names(opened).includes('strong'))
		assert.equal(semanticText(opened), '甲粗乙')
		assert.equal(stored(opened).includes('source_marker'), false)
		assert.equal(stored(opened).includes('**'), false)
		const base = createEditorState(markdownToDocJson('甲**粗**乙'), plugins())
		assert.equal(emittedValue(base, opened), null)
	})

	it('opens on both sides of a mark and stays closed once the caret enters the next word', () => {
		const value = markdownToDocJson('甲**粗体**乙')
		const state = createEditorState(value, plugins())
		const pos = textPos(state, '粗体')
		const atStart = state.apply(state.tr.setSelection(TextSelection.create(state.doc, pos)))
		assert.equal(atStart.doc.textContent, '甲**粗体**乙')
		const atEnd = state.apply(state.tr.setSelection(TextSelection.create(state.doc, pos + '粗体'.length)))
		assert.equal(atEnd.doc.textContent, '甲**粗体**乙')
		const beside = textPos(atEnd, '乙')
		const still = atEnd.apply(atEnd.tr.setSelection(TextSelection.create(atEnd.doc, beside)))
		assert.equal(still.doc.textContent, '甲**粗体**乙')
		const insideNext = still.apply(still.tr.setSelection(TextSelection.create(still.doc, beside + 1)))
		assert.equal(insideNext.doc.textContent, '甲粗体乙')
		const before = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 1)))
		assert.equal(before.doc.textContent, '甲粗体乙')
	})

	it('does not open for a range selection, a node selection, or a code block', () => {
		const value = markdownToDocJson('甲**粗**乙')
		const state = createEditorState(value, plugins())
		const pos = textPos(state, '粗')
		const ranged = state.apply(state.tr.setSelection(TextSelection.create(state.doc, pos, pos + 1)))
		assert.equal(ranged.doc.textContent, '甲粗乙')
		const node = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, 0)))
		assert.equal(node.doc.textContent, '甲粗乙')

		const code = createEditorState(markdownToDocJson('```\nconst a = 1\n```'), plugins())
		const inside = code.apply(code.tr.setSelection(TextSelection.create(code.doc, 2)))
		assert.equal(inside.doc.textContent.includes('source_marker'), false)
		assert.equal(names(inside).includes('source_marker'), false)
	})

	it('restores the mark when the caret leaves', () => {
		const opened = enter(markdownToDocJson('甲**粗**乙'), '粗')
		const closed = leave(opened)
		assert.equal(closed.doc.textContent, '甲粗乙')
		assert.equal(names(closed).includes('source_marker'), false)
		assert.deepEqual(names(closed), ['strong'])
		assert.equal(semanticText(closed), '甲粗乙')
	})

	it('updates strong, em, strike, and code from the delimiter text', () => {
		const strong = leave(replaceInSource(enter(markdownToDocJson('**粗**'), '粗'), '**', '*'))
		assert.equal(strong.doc.textContent, '粗')
		assert.deepEqual(names(strong), ['em'])

		const em = leave(enter(markdownToDocJson('*斜*'), '斜'))
		assert.equal(em.doc.textContent, '斜')
		assert.deepEqual(names(em), ['em'])

		const strike = leave(enter(markdownToDocJson('~~删~~'), '删'))
		assert.equal(strike.doc.textContent, '删')
		assert.deepEqual(names(strike), ['strike'])

		const code = leave(enter(markdownToDocJson('`码`'), '码'))
		assert.equal(code.doc.textContent, '码')
		assert.deepEqual(names(code), ['code'])
	})

	it('edits the words inside the delimiters and the link address', () => {
		const opened = enter(markdownToDocJson('**粗**'), '粗')
		const pos = textPos(opened, '粗')
		const typed = opened.apply(opened.tr.insertText('X', pos))
		assert.equal(typed.doc.textContent, '**X粗**')
		assert.equal(semanticText(typed), 'X粗')
		assert.equal(stored(typed).includes('**'), false)
		const closed = leave(typed)
		assert.equal(closed.doc.textContent, 'X粗')
		assert.deepEqual(names(closed), ['strong'])

		const link = enter(markdownToDocJson('[去](https://example.com)'), '去')
		assert.equal(link.doc.textContent, '[去](https://example.com)')
		const retargeted = replaceInSource(link, 'https://example.com', 'https://b.example')
		assert.equal(semanticText(retargeted), '去')
		assert.equal(stored(retargeted).includes('https://b.example'), true)
		assert.equal(stored(retargeted).includes(']('), false)
		const done = leave(retargeted)
		assert.equal(done.doc.textContent, '去')
		assert.equal(done.doc.firstChild?.firstChild?.marks[0]?.attrs.href, 'https://b.example')

		const empty = leave(enter(markdownToDocJson('[去]()'), '去'))
		assert.equal(empty.doc.firstChild?.firstChild?.marks[0]?.attrs.href, '')
	})

	it('keeps the previous document while delimiters are broken, then drops the mark on leave', () => {
		const opened = enter(markdownToDocJson('甲**粗**乙'), '粗')
		const broken = replaceInSource(opened, '**', '*', 'last')
		assert.equal(broken.doc.textContent.includes('*'), true)
		assert.equal(emittedValue(opened, broken), null)
		assert.equal(semanticText(broken), '甲粗乙')
		assert.equal(stored(broken).includes('source_marker'), false)
		assert.equal(stored(broken).includes('*'), false)
		const closed = leave(broken)
		assert.equal(closed.doc.textContent, '甲粗乙')
		assert.deepEqual(names(closed), [])
	})

	it('serializes every layer of one run and does not pull in a wider color', () => {
		const nested = enter(markdownToDocJson('***斜粗***'), '斜粗')
		assert.equal(nested.doc.textContent, '***斜粗***')
		const closed = leave(nested)
		assert.equal(closed.doc.textContent, '斜粗')
		assert.ok(names(closed).includes('strong'))
		assert.ok(names(closed).includes('em'))

		const color = editorSchema.marks.text_color.create({ color: '#e03131' })
		const strong = editorSchema.marks.strong.create()
		const doc = editorSchema.node('doc', null, [
			editorSchema.node('paragraph', null, [
				editorSchema.text('红', [color]),
				editorSchema.text('粗', [color, strong]),
				editorSchema.text('字', [color]),
			]),
		])
		const state = createEditorState(doc.toJSON() as DocJson, plugins())
		const opened = state.apply(state.tr.setSelection(TextSelection.create(state.doc, textPos(state, '粗'))))
		assert.equal(opened.doc.textContent, '红<span style="color: #e03131;">**粗**</span>字')
		const colored = replaceInSource(opened, '#e03131', '#228be6')
		assert.equal(stored(colored).includes('#228be6'), true)
		assert.equal(stored(colored).includes('<span'), false)
		const done = leave(colored)
		assert.equal(done.doc.textContent, '红粗字')
		const middle = done.doc.firstChild?.child(1)
		assert.equal(middle?.text, '粗')
		assert.equal(middle?.marks.find((mark) => mark.type.name === 'text_color')?.attrs.color, '#228be6')
		assert.equal(done.doc.firstChild?.firstChild?.marks[0]?.attrs.color, '#e03131')
	})

	it('updates a text and background color together', () => {
		const value = markdownToDocJson('<span style="color: #e03131; background-color: #fff3bf;">红</span>')
		const opened = enter(value, '红')
		assert.equal(opened.doc.textContent, '<span style="color: #e03131; background-color: #fff3bf;">红</span>')
		const closed = leave(opened)
		assert.equal(closed.doc.textContent, '红')
		assert.deepEqual(
			names(closed).filter((name) => name === 'text_color' || name === 'background_color').sort(),
			['background_color', 'text_color'],
		)
	})

	it('merges adjacent text with the same marks and keeps a different neighbor out', () => {
		const strong = editorSchema.marks.strong.create()
		const doc = editorSchema.node('doc', null, [
			editorSchema.node('paragraph', null, [editorSchema.text('甲', [strong]), editorSchema.text('乙', [strong]), editorSchema.text('丙')]),
		])
		const state = createEditorState(doc.toJSON() as DocJson, plugins())
		const opened = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 1)))
		assert.equal(opened.doc.textContent, '**甲乙**丙')
		const split = enter(markdownToDocJson('**甲**乙**丙**'), '甲')
		assert.equal(split.doc.textContent, '**甲**乙丙')
		const last = split.doc.firstChild?.lastChild
		assert.equal(last?.text, '丙')
		assert.equal(last?.marks[0]?.type.name, 'strong')
	})

	it('hides delimiters while a shortcut is first typed, then shows them on a later visit', () => {
		const heading = typeRule(createEditorState(undefined, plugins()), '# ')
		assert.equal(heading.doc.firstChild?.type.name, 'heading')
		assert.equal(heading.doc.textContent, '')
		const titled = heading.apply(heading.tr.insertText('示例'))
		assert.equal(titled.doc.textContent, '示例')
		const away = titled.apply(titled.tr.setSelection(NodeSelection.create(titled.doc, 0)))
		assert.equal(away.doc.textContent, '示例')
		const back = away.apply(away.tr.setSelection(TextSelection.create(away.doc, 2)))
		assert.equal(back.doc.textContent, '# 示例')

		const literal = {
			type: 'doc',
			content: [{ type: 'paragraph', content: [{ type: 'text', text: '**粗*' }] }],
		} as DocJson
		const starred = createEditorState(literal, plugins())
		const atEnd = starred.apply(starred.tr.setSelection(TextSelection.create(starred.doc, starred.doc.content.size - 1)))
		const marked = typeRule(atEnd, '*')
		assert.equal(marked.doc.textContent, '粗')
		assert.deepEqual(names(marked), ['strong'])
		const left = marked.apply(marked.tr.setSelection(NodeSelection.create(marked.doc, 0)))
		const returned = left.apply(left.tr.setSelection(TextSelection.create(left.doc, 1)))
		assert.equal(returned.doc.textContent, '**粗**')
	})

	it('does not open a heading when a transaction leaves the selection alone', () => {
		const state = createEditorState(markdownToDocJson('# 标题'), plugins())
		const quiet = state.apply(state.tr.setMeta('highlight', 'ready'))
		assert.equal(quiet.doc.textContent, '标题')
		assert.equal(names(quiet).includes('source_marker'), false)
		const opened = quiet.apply(quiet.tr.setSelection(TextSelection.create(quiet.doc, 2)))
		assert.equal(opened.doc.textContent, '# 标题')
	})

	it('writes an editable heading prefix and changes the level with the hash count', () => {
		const heading = place(markdownToDocJson('# 标题'), 2)
		assert.equal(heading.doc.textContent, '# 标题')
		assert.equal(semanticText(heading), '标题')
		assert.equal(stored(heading).includes('#'), false)
		const third = place(markdownToDocJson('### 三级'), 2)
		assert.equal(third.doc.textContent, '### 三级')
		assert.equal(third.doc.firstChild?.attrs.level, 3)
		const second = replaceInSource(third, '### ', '## ')
		assert.equal(second.doc.textContent, '## 三级')
		assert.equal(second.doc.firstChild?.attrs.level, 2)
		assert.equal(stored(second).includes('#'), false)
		const fifth = replaceInSource(second, '## ', '##### ')
		assert.equal(fifth.doc.firstChild?.attrs.level, 5)
		const left = leave(fifth)
		assert.equal(left.doc.textContent, '三级')
		assert.equal(left.doc.firstChild?.attrs.level, 5)
		assert.equal(names(left).includes('source_marker'), false)

		const removed = leave(replaceInSource(place(markdownToDocJson('### 三级'), 2), '### ', ' '))
		assert.equal(removed.doc.firstChild?.type.name, 'paragraph')
		assert.equal(removed.doc.textContent, '三级')

		const empty = place({ type: 'doc', content: [{ type: 'heading', attrs: { level: 2 } }] }, 1)
		assert.equal(empty.doc.textContent, '## ')
		assert.equal(semanticText(empty), '')
		assert.equal(stored(empty).includes('#'), false)
		const paragraph = place(markdownToDocJson('正文'), 1)
		assert.equal(paragraph.doc.textContent, '正文')
		const node = createEditorState(markdownToDocJson('# 标题'), plugins())
		const selected = node.apply(node.tr.setSelection(NodeSelection.create(node.doc, 0)))
		assert.equal(selected.doc.textContent, '标题')

		const both = markdownToDocJson('# 甲\n\n## 乙')
		const state = createEditorState(both, plugins())
		const across = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 1, state.doc.content.size - 1)))
		assert.equal(across.doc.textContent, '甲乙')
	})

	it('shows a heading hash and mark delimiters together', () => {
		const opened = enter(markdownToDocJson('# **粗**'), '粗')
		assert.equal(opened.doc.textContent, '# **粗**')
		assert.equal(semanticText(opened), '粗')
		assert.equal(stored(opened).includes('#'), false)
		assert.equal(stored(opened).includes('*'), false)
	})

	it('does not let input rules or link syntax swallow an open delimiter', () => {
		const opened = enter(markdownToDocJson('[去](https://example.com)'), '去')
		const handled = markMarkersPlugin.props.handleTextInput?.call(
			markMarkersPlugin,
			viewOf(opened) as EditorView,
			textPos(opened, '去'),
			textPos(opened, '去'),
			'X',
			() => opened.tr,
		)
		assert.equal(handled, true)
		assert.equal(opened.doc.textContent, '[去](https://example.com)')
		const typed = viewOf(opened)
		markMarkersPlugin.props.handleTextInput?.call(markMarkersPlugin, typed as EditorView, textPos(opened, '去'), textPos(opened, '去'), 'X', () => typed.state.tr)
		assert.equal(typed.state.doc.textContent, '[X去](https://example.com)')
		assert.equal(semanticText(typed.state), 'X去')
		assert.equal(stored(typed.state).includes(']('), false)
	})

	it('commits before Enter and Backspace at the block start', () => {
		const opened = enter(markdownToDocJson('**粗体**'), '粗体')
		const pos = textPos(opened, '粗体')
		const view = viewOf(opened.apply(opened.tr.setSelection(TextSelection.create(opened.doc, pos + 1))))
		const handled = markMarkersPlugin.props.handleKeyDown?.call(
			markMarkersPlugin,
			view as EditorView,
			{ key: 'Enter' } as KeyboardEvent,
		)
		assert.equal(handled, false)
		assert.equal(view.state.doc.textContent, '粗体')
		const split = baseKeymap.Enter
		assert.ok(split)
		split(view.state, view.dispatch)
		assert.equal(view.state.doc.childCount, 2)
		assert.equal(semanticText(view.state), '粗体')
		assert.equal(stored(view.state).includes('*'), false)

		const start = enter(markdownToDocJson('**粗**'), '粗')
		const atStart = start.apply(start.tr.setSelection(TextSelection.create(start.doc, 1)))
		const backspace = viewOf(atStart)
		markMarkersPlugin.props.handleKeyDown?.call(markMarkersPlugin, backspace as EditorView, { key: 'Backspace' } as KeyboardEvent)
		assert.equal(backspace.state.doc.textContent, '粗')
	})

	it('commits an open mark before a formatting shortcut', () => {
		const opened = enter(markdownToDocJson('**粗**'), '粗')
		const view = viewOf(opened)
		const bold = commandBindings()['Mod-b']
		assert.ok(bold)
		assert.equal(bold(view.state, view.dispatch, view as EditorView), true)
		assert.equal(semanticText(view.state), '粗')
		assert.equal(stored(view.state).includes('*'), false)
		assert.equal(view.state.doc.textContent, '粗')
		assert.equal(names(view.state).includes('source_marker'), false)
	})

	it('copies the words and not the delimiters', () => {
		const opened = enter(markdownToDocJson('甲**粗**乙'), '粗')
		const from = opened.doc.textContent.indexOf('*')
		assert.ok(from >= 0)
		const slice = opened.doc.slice(1, opened.doc.content.size - 1)
		const text = markMarkersPlugin.props.clipboardTextSerializer?.call(markMarkersPlugin, slice, undefined as unknown as EditorView)
		assert.equal(text, '甲粗乙')
	})

	it('undoes back to the original document without eating the neighboring characters', () => {
		const initial = createEditorState(markdownToDocJson('甲**粗**乙'), plugins())
		const opened = enter(markdownToDocJson('甲**粗**乙'), '粗')
		const pos = textPos(opened, '粗')
		const typed = opened.apply(opened.tr.insertText('X', pos))
		const closed = leave(typed)
		assert.equal(closed.doc.textContent, '甲X粗乙')
		let once = closed
		assert.equal(undo(closed, (tr) => {
			once = closed.apply(tr)
		}), true)
		assert.equal(once.doc.textContent.includes('甲'), true)
		assert.equal(once.doc.textContent.includes('乙'), true)
		assert.equal(semanticText(once).includes('甲'), true)
		assert.equal(semanticText(once).includes('乙'), true)

		let current = closed
		for (let i = 0; i < 20; i += 1) {
			let next = current
			const handled = undo(current, (tr) => {
				next = current.apply(tr)
			})
			if (!handled || next.doc.eq(current.doc)) break
			current = next
		}
		assert.deepEqual(current.doc.toJSON(), initial.doc.toJSON())
		let restored = current
		assert.equal(
			redo(current, (tr) => {
				restored = current.apply(tr)
			}),
			true,
		)
		assert.equal(semanticText(restored).includes('甲'), true)
		assert.equal(semanticText(restored).includes('乙'), true)
	})

	it('keeps stored json clean while the caret stays inside, then read mode drops the delimiters', () => {
		const opened = enter(markdownToDocJson('**粗**'), '粗')
		assert.equal(opened.doc.textContent.includes('**'), true)
		assert.equal(stored(opened).includes('source_marker'), false)
		assert.equal(stored(opened).includes('*'), false)
		const base = createEditorState(markdownToDocJson('**粗**'), plugins())
		assert.equal(emittedValue(base, opened), null)

		const broken = replaceInSource(opened, '**', '*', 'last')
		assert.equal(emittedValue(opened, broken), null)
		assert.equal(stored(broken).includes('*'), false)
		const commit = commitMarkSource(broken)
		assert.ok(commit)
		const closed = broken.apply(commit)
		const read = closed.reconfigure({ plugins: createEditorPlugins(history(), undefined, 'read') })
		assert.equal(read.doc.textContent.includes('*'), false)
		assert.equal(names(read).includes('source_marker'), false)
		assert.equal(read.doc.textContent, '粗')
	})
})
