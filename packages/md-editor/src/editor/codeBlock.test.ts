import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { history } from 'prosemirror-history'
import { TextSelection, type EditorState, type Transaction } from 'prosemirror-state'
import { createEditorState } from './EditorCore.ts'
import { docJsonToMarkdown, markdownToDocJson } from './json.ts'
import { createEditorPlugins } from './plugins/keymap.ts'
import { codeBlockOnEnter } from './plugins/inputRules.ts'
import type { DocJson } from './types.ts'

function applyEnter(state: EditorState) {
	let next = state
	const handled = codeBlockOnEnter(state, (transaction: Transaction) => {
		next = state.apply(transaction)
	})
	return { handled, state: next }
}

function enterOnFence(value: DocJson) {
	let state = createEditorState(value, createEditorPlugins(history()))
	let at = 1
	state.doc.descendants((node, pos) => {
		if (node.type.name === 'paragraph' && node.textContent.startsWith('```')) at = pos + 1 + node.content.size
	})
	state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, at)))
	return applyEnter(state)
}

describe('code block', () => {
	it('round-trips fenced code and normalizes the language', () => {
		const typed = markdownToDocJson('```typescript\nconst a = 1\n```')
		const block = typed.content[0]
		assert.equal(block?.type, 'code_block')
		assert.equal(block?.type === 'code_block' && block.attrs.language, 'typescript')
		assert.equal(block?.type === 'code_block' && block.content?.[0]?.text, 'const a = 1')
		assert.equal(docJsonToMarkdown(typed), '```typescript\nconst a = 1\n```')

		const alias = markdownToDocJson('```js\nconst a = 1\n```')
		assert.equal(alias.content[0]?.type === 'code_block' && alias.content[0].attrs.language, 'javascript')
		assert.equal(docJsonToMarkdown(alias), '```javascript\nconst a = 1\n```')

		const ts = markdownToDocJson('```ts\nconst a = 1\n```')
		assert.equal(ts.content[0]?.type === 'code_block' && ts.content[0].attrs.language, 'typescript')

		const extra = markdownToDocJson('```typescript extra\nconst a = 1\n```')
		assert.equal(extra.content[0]?.type === 'code_block' && extra.content[0].attrs.language, 'typescript')
		assert.equal(docJsonToMarkdown(extra), '```typescript\nconst a = 1\n```')

		const unknown = markdownToDocJson('```nope\nconst a = 1\n```')
		assert.equal(unknown.content[0]?.type === 'code_block' && unknown.content[0].attrs.language, 'plaintext')
		assert.equal(docJsonToMarkdown(unknown), '```plaintext\nconst a = 1\n```')

		const mermaid = markdownToDocJson('```mermaid\ngraph TD\n  A --> B\n```')
		assert.equal(mermaid.content[0]?.type, 'mermaid_block')
		assert.equal(mermaid.content[0]?.type === 'mermaid_block' && mermaid.content[0].content?.[0]?.text, 'graph TD\n  A --> B')
		assert.equal(docJsonToMarkdown(mermaid), '```mermaid\ngraph TD\n  A --> B\n```')

		const mermaidCase = markdownToDocJson('```Mermaid extra\ngraph TD\n```')
		assert.equal(mermaidCase.content[0]?.type, 'mermaid_block')
		assert.equal(docJsonToMarkdown(mermaidCase), '```mermaid\ngraph TD\n```')

		const emptyMermaid = markdownToDocJson('```mermaid\n```')
		assert.equal(emptyMermaid.content[0]?.type, 'mermaid_block')
		assert.equal(emptyMermaid.content[0]?.type === 'mermaid_block' && emptyMermaid.content[0].content, undefined)
		assert.equal(docJsonToMarkdown(emptyMermaid), '```mermaid\n\n```')

		const empty = markdownToDocJson('```\n```')
		assert.equal(empty.content[0]?.type, 'code_block')
		assert.equal(empty.content[0]?.type === 'code_block' && empty.content[0].attrs.language, 'plaintext')
		assert.equal(empty.content[0]?.type === 'code_block' && empty.content[0].content, undefined)
		assert.equal(docJsonToMarkdown(empty), '```plaintext\n\n```')

		const quoted = markdownToDocJson('> ```typescript\n> const a = 1\n> ```')
		const quote = quoted.content[0]
		assert.equal(quote?.type, 'blockquote')
		assert.equal(quote?.type === 'blockquote' && quote.content[0]?.type, 'code_block')
		assert.equal(docJsonToMarkdown(quoted), '> ```typescript\n> const a = 1\n> ```')

		const indented = markdownToDocJson('    code')
		assert.equal(indented.content[0]?.type, 'paragraph')
		assert.equal(indented.content[0]?.type === 'paragraph' && indented.content[0].content, undefined)
	})

	it('turns a fence into a code block on Enter', () => {
		const value = {
			type: 'doc',
			content: [{ type: 'paragraph', content: [{ type: 'text', text: '```typescript' }] }],
		} as DocJson
		const early = createEditorState(value, createEditorPlugins(history()))
		assert.equal(applyEnter(early).handled, false)

		const turned = enterOnFence(value)
		assert.equal(turned.handled, true)
		const block = turned.state.doc.firstChild
		assert.equal(block?.type.name, 'code_block')
		assert.equal(block?.attrs.language, 'typescript')
		assert.equal(block?.textContent, '')
		assert.equal(turned.state.selection.$from.parent.type.name, 'code_block')

		const mermaidValue = {
			type: 'doc',
			content: [{ type: 'paragraph', content: [{ type: 'text', text: '```Mermaid' }] }],
		} as DocJson
		const mermaidTurned = enterOnFence(mermaidValue)
		assert.equal(mermaidTurned.handled, true)
		assert.equal(mermaidTurned.state.doc.firstChild?.type.name, 'mermaid_block')
		assert.equal(mermaidTurned.state.selection.$from.parent.type.name, 'mermaid_block')
	})

	it('leaves a fence in the first list item as a paragraph', () => {
		const value = {
			type: 'doc',
			content: [
				{
					type: 'bullet_list',
					content: [
						{
							type: 'list_item',
							content: [{ type: 'paragraph', content: [{ type: 'text', text: '```js' }] }],
						},
					],
				},
			],
		} as DocJson
		const pressed = enterOnFence(value)
		assert.equal(pressed.handled, false)
		const item = pressed.state.doc.firstChild?.firstChild
		assert.equal(item?.firstChild?.type.name, 'paragraph')
		assert.equal(item?.firstChild?.textContent, '```js')

		const mermaidList = {
			type: 'doc',
			content: [
				{
					type: 'bullet_list',
					content: [
						{
							type: 'list_item',
							content: [{ type: 'paragraph', content: [{ type: 'text', text: '```mermaid' }] }],
						},
					],
				},
			],
		} as DocJson
		const mermaidPressed = enterOnFence(mermaidList)
		assert.equal(mermaidPressed.handled, false)
		assert.equal(mermaidPressed.state.doc.firstChild?.firstChild?.firstChild?.type.name, 'paragraph')
	})
})