import type { MarkSpec } from 'prosemirror-model'
import { normalizeHexColor } from './color.ts'

export const background_color: MarkSpec = {
	attrs: { color: {} },
	parseDOM: [
		{
			style: 'background-color',
			getAttrs(value) {
				const color = normalizeHexColor(String(value))
				return color ? { color } : false
			},
		},
	],
	toDOM(mark) {
		return ['span', { style: `background-color: ${mark.attrs.color}` }, 0]
	},
}

export type BackgroundColorMarkJson = {
	type: 'background_color'
	attrs: { color: string }
}
