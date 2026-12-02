import type { NodeSpec } from 'prosemirror-model'
import { normalizeCodeLanguage } from '../codeLanguages.ts'
import type { TextJson } from './text.ts'

export const codeBlock: NodeSpec = {
	content: 'text*',
	marks: '',
	group: 'block',
	code: true,
	defining: true,
	attrs: {
		language: { default: 'plaintext' },
	},
	parseDOM: [
		{
			tag: 'pre',
			preserveWhitespace: 'full',
			getAttrs(dom) {
				const el = dom as HTMLElement
				if (el.hasAttribute('data-mermaid') || /(?:^|\s)language-mermaid(?:\s|$)/.test(el.className)) return false
				const fromClass = el.className.match(/(?:^|\s)language-([^\s]+)/)?.[1]
				return { language: normalizeCodeLanguage(el.dataset.language ?? fromClass) }
			},
		},
	],
	toDOM(node) {
		const language = normalizeCodeLanguage(String(node.attrs.language ?? ''))
		return ['pre', { 'data-language': language, class: `language-${language}` }, ['code', 0]]
	},
}

export type CodeBlockJson = {
	type: 'code_block'
	attrs: { language: string }
	content?: TextJson[]
}
