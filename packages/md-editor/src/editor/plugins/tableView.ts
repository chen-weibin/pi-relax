import { Plugin } from 'prosemirror-state'
import type { NodeView } from 'prosemirror-view'

export function createTableNodeView(): NodeView {
	const dom = document.createElement('div')
	const table = document.createElement('table')
	const contentDOM = document.createElement('tbody')
	dom.className = 'mded-table-scroll'
	table.appendChild(contentDOM)
	dom.appendChild(table)
	return { dom, contentDOM }
}

export const tableViewPlugin = new Plugin({
	props: {
		nodeViews: {
			table: () => createTableNodeView(),
		},
	},
})
