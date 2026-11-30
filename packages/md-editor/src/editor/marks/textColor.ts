import type { MarkSpec } from 'prosemirror-model'
import { normalizeHexColor } from './color.ts'

export const text_color: MarkSpec = {
	attrs: { color: {} },
	parseDOM: [
		{
			style: 'color',
			getAttrs(value) {
				const color = normalizeHexColor(String(value))
				return color ? { color } : false
			},
		},
		{
			tag: 'font[color]',
			getAttrs(dom) {
				const raw = dom instanceof HTMLElement ? dom.getAttribute('color') : null
				const color = normalizeHexColor(raw ?? '')
				return color ? { color } : false
			},
		},
	],
	toDOM(mark) {
		return ['span', { style: `color: ${mark.attrs.color}` }, 0]
	},
}

export type TextColorMarkJson = {
	type: 'text_color'
	attrs: { color: string }
}
