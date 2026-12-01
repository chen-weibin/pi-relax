import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { flushSync } from 'react-dom'
import { EditorState } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { docJsonToMarkdown, markdownToDocJson } from './json.ts'
import { editorSchema } from './schema.ts'
import { installTestDom } from './testDom.ts'
import type { DocJson } from './types.ts'

installTestDom()

async function openCodeBlock(mode: 'edit' | 'read') {
	const { codeBlockViewPlugin } = await import('./plugins/codeBlockView.ts')
	const mount = document.createElement('div')
	const doc = editorSchema.nodeFromJSON(markdownToDocJson('```typescript\nconst a = 1\n```'))
	const view = new EditorView(mount, {
		state: EditorState.create({ schema: editorSchema, doc, plugins: [codeBlockViewPlugin] }),
		editable: () => mode === 'edit',
	})
	return view
}

function languageButton(view: EditorView) {
	const button = view.dom.querySelector('button.mded-code-lang')
	assert.equal(button?.nodeName, 'BUTTON')
	return button as HTMLButtonElement
}

function pointerEvent(type: string, target: HTMLElement) {
	const event = {
		type,
		bubbles: true,
		cancelable: true,
		target,
		currentTarget: null,
		defaultPrevented: false,
		cancelBubble: false,
		button: 0,
		timeStamp: 0,
		preventDefault() {
			this.defaultPrevented = true
		},
		stopPropagation() {
			this.cancelBubble = true
		},
	}
	target.dispatchEvent(event as unknown as Event)
}

function chooseLanguage(button: HTMLButtonElement, label: string) {
	flushSync(() => {
		pointerEvent('pointerdown', button)
		pointerEvent('mousedown', button)
		pointerEvent('click', button)
	})
	const option = [...document.body.querySelectorAll('.mded-select-item')].find((item) => item.textContent === label)
	assert.ok(option instanceof HTMLElement, `missing option ${label}`)
	pointerEvent('pointerdown', option)
	pointerEvent('click', option)
}

describe('code block language', () => {
	it('changes the fence language without replacing the code element', async () => {
		const view = await openCodeBlock('edit')
		const button = languageButton(view)
		assert.equal(button.textContent, 'typescript')
		assert.equal(button.disabled, false)
		const code = view.dom.querySelector('code')
		assert.ok(code instanceof HTMLElement)
		assert.equal(code.className, 'language-typescript')
		assert.equal(code.getAttribute('data-language'), 'typescript')
		assert.equal(code.textContent, 'const a = 1')

		await chooseLanguage(button, 'python')

		assert.equal(view.state.doc.firstChild?.attrs.language, 'python')
		assert.equal(view.dom.querySelector('code'), code)
		assert.equal(code.className, 'language-python')
		assert.equal(code.textContent, 'const a = 1')
		assert.equal(docJsonToMarkdown(view.state.doc.toJSON() as DocJson), '```python\nconst a = 1\n```')
		view.destroy()
	})

	it('disables the language control while reading', async () => {
		const view = await openCodeBlock('read')
		assert.equal(languageButton(view).disabled, true)

		const editing = await openCodeBlock('edit')
		const button = languageButton(editing)
		assert.equal(button.disabled, false)
		editing.setProps({ editable: () => false })
		assert.equal(button.disabled, true)
		editing.destroy()
		view.destroy()
	})
})
