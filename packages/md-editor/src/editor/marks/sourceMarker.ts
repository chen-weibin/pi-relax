import type { MarkSpec } from 'prosemirror-model'

/** 源码态里插进正文的定界符。不进 MarkJson，对外 JSON 会先把这段解析掉。 */
export const source_marker: MarkSpec = {
	inclusive: false,
	parseDOM: [{ tag: 'span.mded-source' }],
	toDOM() {
		return ['span', { class: 'mded-source' }, 0]
	},
}
