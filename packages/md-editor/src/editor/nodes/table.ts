import { tableNodes } from 'prosemirror-tables'
import type { BlockJson } from '../types'

const tables = tableNodes({ tableGroup: 'block', cellContent: 'block+', cellAttributes: {} })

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
