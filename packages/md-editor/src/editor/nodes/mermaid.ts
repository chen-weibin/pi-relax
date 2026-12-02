import type { NodeSpec } from 'prosemirror-model'
import type { TextJson } from './text.ts'

export const mermaidBlock: NodeSpec = {
	content: 'text*',
	marks: '',
	group: 'block',
	code: true,
	defining: true,
	parseDOM: [
		{
			tag: 'pre[data-mermaid]',
			preserveWhitespace: 'full',
		},
	],
	toDOM() {
		return ['pre', { 'data-mermaid': 'true', class: 'language-mermaid' }, ['code', 0]]
	},
}

export type MermaidBlockJson = {
	type: 'mermaid_block'
	content?: TextJson[]
}

export function isMermaidInfo(info?: string | null) {
	return info?.trim().split(/\s+/)[0]?.toLowerCase() === 'mermaid'
}
