import { tableNodes } from 'prosemirror-tables'
import type { BlockJson } from '../types'

export type TableAlign = 'left' | 'center' | 'right'

const tables = tableNodes({
	tableGroup: 'block',
	cellContent: 'block+',
	cellAttributes: {
		align: {
			default: 'left',
			getFromDOM: (dom) => alignFromStyle(dom.getAttribute('style')),
			setDOMAttr: (value, attrs) => {
				if (value === 'center' || value === 'right') attrs.style = `text-align:${value}`
			},
		},
	},
})

function alignFromStyle(style: string | null): TableAlign {
	const match = /text-align\s*:\s*(left|center|right)/i.exec(style ?? '')
	const value = match?.[1]?.toLowerCase()
	if (value === 'center' || value === 'right') return value
	return 'left'
}

export const table = tables.table
export const tableRow = tables.table_row
export const tableCell = tables.table_cell
export const tableHeader = tables.table_header

export type TableCellJson = {
	type: 'table_cell' | 'table_header'
	attrs?: {
		colspan?: number
		rowspan?: number
		colwidth?: number[] | null
		align?: TableAlign
	}
	content: [BlockJson, ...BlockJson[]]
}

export type TableRowJson = {
	type: 'table_row'
	content: [TableCellJson, ...TableCellJson[]]
}

export type TableJson = {
	type: 'table'
	content: [TableRowJson, ...TableRowJson[]]
}
