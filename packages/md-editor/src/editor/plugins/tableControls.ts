import { Plugin, type Transaction } from 'prosemirror-state'
import { addColumn, addRow, findTable, removeColumn, removeRow, TableMap, type TableRect } from 'prosemirror-tables'
import type { EditorView } from 'prosemirror-view'
import { tableIcon } from '../../icons/index.ts'
import { editorSchema } from '../schema.ts'
import type { TableAlign } from '../nodes/table.ts'

// ponytail: 悬停列按第一行的可见格子数，不按 TableMap。colspan > 1 时边界和列号会对不齐。
export const tableControlsPlugin = new Plugin({
	view(view) {
		return new TableControls(view)
	},
})

export function insertTableColumn(tr: Transaction, rect: TableRect, index: number) {
	if (index < 0 || index > rect.map.width) return null
	return addColumn(tr, rect, index)
}

export function insertTableRow(tr: Transaction, rect: TableRect, index: number) {
	if (index < 0 || index > rect.map.height) return null
	return addRow(tr, rect, index)
}

export function deleteTableColumn(tr: Transaction, rect: TableRect, index: number) {
	if (index < 0 || index >= rect.map.width) return null
	if (rect.map.width <= 1) return replaceTable(tr, rect)
	removeColumn(tr, rect, index)
	return tr
}

export function deleteTableRow(tr: Transaction, rect: TableRect, index: number) {
	if (index < 0 || index >= rect.map.height) return null
	if (rect.map.height <= 1) return replaceTable(tr, rect)
	removeRow(tr, rect, index)
	return tr
}

export function setTableAlign(tr: Transaction, rect: TableRect, align: TableAlign) {
	if (align !== 'left' && align !== 'center' && align !== 'right') return null
	const seen = new Set<number>()
	for (const rel of rect.map.map) {
		if (seen.has(rel)) continue
		seen.add(rel)
		const pos = rect.tableStart + rel
		const cell = tr.doc.nodeAt(pos)
		if (!cell) continue
		tr.setNodeMarkup(pos, undefined, { ...cell.attrs, align })
	}
	return tr
}

function replaceTable(tr: Transaction, rect: TableRect) {
	const from = rect.tableStart - 1
	const table = tr.doc.nodeAt(from)
	if (!table) return null
	return tr.replaceWith(from, from + table.nodeSize, editorSchema.nodes.paragraph.create())
}

function rectFromCell(view: EditorView, cell: HTMLElement): TableRect | null {
	const found = findTable(view.state.doc.resolve(view.posAtDOM(cell, 0)))
	if (!found) return null
	const map = TableMap.get(found.node)
	return { left: 0, top: 0, right: map.width, bottom: map.height, tableStart: found.start, map, table: found.node }
}

type Rail = 'column' | 'row'
type HoverKind = 'column' | 'row' | 'column-line' | 'row-line'

type Grid = {
	table: HTMLTableElement
	left: number
	right: number
	top: number
	bottom: number
	tableLeft: number
	tableRight: number
	tableTop: number
	tableBottom: number
	colLeft: number[]
	colRight: number[]
	rowTop: number[]
	rowBottom: number[]
}

class TableControls {
	private view: EditorView
	private table: HTMLTableElement | null = null
	private grid: Grid | null = null
	private hoverKey: string | null = null
	private readonly layer = document.createElement('div')
	private readonly columns = document.createElement('div')
	private readonly rows = document.createElement('div')
	private readonly lines = document.createElement('div')
	private readonly highlight = document.createElement('div')
	private readonly onMove = (event: PointerEvent) => this.sync(event)
	private readonly onScroll = () => {
		if (this.table?.isConnected) this.layout(this.table)
	}

	constructor(view: EditorView) {
		this.view = view
		this.layer.className = 'mded-table-controls'
		this.layer.hidden = true
		this.columns.className = 'mded-table-col-rail'
		this.rows.className = 'mded-table-row-rail'
		this.lines.className = 'mded-table-line-rail'
		this.highlight.className = 'mded-table-line'
		this.highlight.hidden = true
		this.layer.append(this.columns, this.rows, this.lines, this.highlight)
		this.layer.addEventListener('mousedown', (event) => event.preventDefault())
		const shell = view.dom.closest('[data-theme]')
		;(shell ?? document.body).append(this.layer)
		window.addEventListener('pointermove', this.onMove, true)
		window.addEventListener('scroll', this.onScroll, true)
	}

	update(view: EditorView) {
		this.view = view
		if (!view.editable || !this.table?.isConnected) {
			this.hide()
			return
		}
		this.layout(this.table)
	}

	destroy() {
		window.removeEventListener('pointermove', this.onMove, true)
		window.removeEventListener('scroll', this.onScroll, true)
		this.layer.remove()
	}

	private sync(event: PointerEvent) {
		if (!this.view.editable) {
			this.hide()
			return
		}
		const target = event.target
		if (!(target instanceof Element)) return
		if (this.layer.contains(target)) {
			if (target.closest('.mded-table-align')) {
				this.showRail('row')
				this.remember(null)
				return
			}
			const button = target.closest('[data-hover-kind]')
			if (!(button instanceof HTMLButtonElement)) return
			const kind = button.dataset.hoverKind
			const index = Number(button.dataset.hoverIndex)
			if (!isHoverKind(kind) || !Number.isFinite(index)) return
			this.remember({ kind, index })
			return
		}
		const table = tableAt(this.view, target, event.clientX, event.clientY)
		if (!table) {
			this.hide()
			return
		}
		if (table !== this.table) this.layout(table)
		this.hoverAt(event.clientX, event.clientY)
	}

	private hide() {
		this.table = null
		this.grid = null
		this.hoverKey = null
		this.layer.hidden = true
		this.columns.replaceChildren()
		this.rows.replaceChildren()
		this.lines.replaceChildren()
		this.clearHover()
	}

	private layout(table: HTMLTableElement) {
		const grid = measure(table)
		if (!grid) {
			this.hide()
			return
		}
		this.table = table
		this.grid = grid
		this.hoverKey = null
		this.layer.hidden = false
		this.columns.replaceChildren()
		this.rows.replaceChildren()
		this.lines.replaceChildren()
		this.clearHover()

		grid.colLeft.forEach((left, index) => {
			const right = grid.colRight[index] ?? left
			const barLeft = Math.max(left + 12, grid.left)
			const barRight = Math.min(right - 12, grid.right)
			if (barRight - barLeft < 12) return
			this.columns.append(hotspot('mded-table-col-bar', `删除第 ${index + 1} 列`, {
				left: barLeft,
				top: grid.top - 16,
				width: barRight - barLeft,
				height: 8,
			}, 'column', index, () => this.apply((tr, rect) => deleteTableColumn(tr, rect, index))))
		})
		columnBoundaries(grid).forEach((left, index, bounds) => {
			if (left < grid.left || left > grid.right) return
			this.lines.append(hotspot('mded-table-col-dot', columnInsertLabel(index, bounds.length - 1), {
				left: left - 4,
				top: grid.top - 16,
				width: 8,
				height: 8,
			}, 'column-line', index, () => this.apply((tr, rect) => insertTableColumn(tr, rect, index))))
		})

		grid.rowTop.forEach((top, index) => {
			if (index === 0) return
			const bottom = grid.rowBottom[index] ?? top
			const inset = 12
			const height = Math.max(8, bottom - top - inset * 2)
			this.rows.append(hotspot('mded-table-row-bar', `删除第 ${index + 1} 行`, {
				left: grid.left - 16,
				top: top + (bottom - top - height) / 2,
				width: 8,
				height,
			}, 'row', index, () => this.apply((tr, rect) => deleteTableRow(tr, rect, index))))
		})
		rowBoundaries(grid).forEach((top, index, bounds) => {
			if (index === 0) return
			this.lines.append(hotspot('mded-table-row-dot', rowInsertLabel(index, bounds.length - 1), {
				left: grid.left - 16,
				top: top - 4,
				width: 8,
				height: 8,
			}, 'row-line', index, () => this.apply((tr, rect) => insertTableRow(tr, rect, index))))
		})
		this.rows.append(alignTrigger(grid, (align) => this.apply((tr, rect) => setTableAlign(tr, rect, align))))
	}

	private hoverAt(x: number, y: number) {
		const grid = this.grid
		if (!grid) return
		if (inColumnRail(grid, x, y)) {
			this.showRail('column')
			this.remember(columnHover(grid, x, y))
			return
		}
		if (inRowRail(grid, x, y)) {
			this.showRail('row')
			this.remember(rowHover(grid, x, y))
			return
		}
		this.showRail(null)
		this.clearHover()
	}

	private remember(hover: { kind: HoverKind; index: number } | null) {
		const key = hover ? `${hover.kind}:${hover.index}` : null
		if (key === this.hoverKey) return
		this.hoverKey = key
		this.setHover(hover)
	}

	private showRail(rail: Rail | null) {
		this.columns.classList.toggle('is-visible', rail === 'column')
		this.lines.classList.toggle('is-column', rail === 'column')
		this.rows.classList.toggle('is-visible', rail === 'row')
		this.lines.classList.toggle('is-row', rail === 'row')
	}

	private setHover(hover: { kind: HoverKind; index: number } | null) {
		this.clearHover()
		if (!hover || !this.grid) return
		const button = this.layer.querySelector<HTMLButtonElement>(`[data-hover-kind="${hover.kind}"][data-hover-index="${hover.index}"]`)
		if (hover.kind === 'column' || hover.kind === 'row') button?.classList.add('is-delete')
		if (hover.kind === 'column-line' || hover.kind === 'row-line') button?.classList.add('is-add')
		if (button) grow(button, hover.kind === 'column' || hover.kind === 'row' ? 20 : 22, hover.kind === 'column' || hover.kind === 'row' ? 'minus' : 'plus')
		if (hover.kind === 'column-line') {
			const left = columnBoundaries(this.grid)[hover.index]
			if (left != null) this.showLine({ left: left - 1, top: this.grid.top, width: 2, height: this.grid.bottom - this.grid.top })
		}
		if (hover.kind === 'row-line') {
			const top = rowBoundaries(this.grid)[hover.index]
			if (top != null) this.showLine({ left: this.grid.left, top: top - 1, width: this.grid.right - this.grid.left, height: 2 })
		}
	}

	private clearHover() {
		this.highlight.hidden = true
		this.layer.querySelectorAll<HTMLButtonElement>('.is-delete, .is-add').forEach((button) => {
			button.classList.remove('is-delete', 'is-add')
			resetHotspot(button)
		})
	}

	private showLine(rect: { left: number; top: number; width: number; height: number }) {
		this.highlight.hidden = false
		this.highlight.style.left = `${rect.left}px`
		this.highlight.style.top = `${rect.top}px`
		this.highlight.style.width = `${rect.width}px`
		this.highlight.style.height = `${rect.height}px`
	}

	private apply(edit: (tr: Transaction, rect: TableRect) => Transaction | null) {
		const cell = this.table?.rows[0]?.cells[0]
		if (!cell) return
		const rect = rectFromCell(this.view, cell)
		if (!rect) return
		const tr = edit(this.view.state.tr, rect)
		if (!tr) return
		this.view.dispatch(tr.scrollIntoView())
		this.hide()
	}
}

function isHoverKind(kind: string | undefined): kind is HoverKind {
	return kind === 'column' || kind === 'row' || kind === 'column-line' || kind === 'row-line'
}

function measure(table: HTMLTableElement): Grid | null {
	const rows = Array.from(table.rows)
	const cells = Array.from(rows[0]?.cells ?? [])
	if (rows.length === 0 || cells.length === 0) return null
	const tableRect = table.getBoundingClientRect()
	const frame = scrollFrame(table) ?? tableRect
	return {
		table,
		left: frame.left,
		right: frame.right,
		top: frame.top,
		bottom: frame.bottom,
		tableLeft: tableRect.left,
		tableRight: tableRect.right,
		tableTop: tableRect.top,
		tableBottom: tableRect.bottom,
		colLeft: cells.map((cell) => cell.getBoundingClientRect().left),
		colRight: cells.map((cell) => cell.getBoundingClientRect().right),
		rowTop: rows.map((row) => row.getBoundingClientRect().top),
		rowBottom: rows.map((row) => row.getBoundingClientRect().bottom),
	}
}

function scrollFrame(table: HTMLTableElement) {
	const scroll = table.closest('.mded-table-scroll')
	return scroll instanceof HTMLElement ? scroll.getBoundingClientRect() : null
}

function tableAt(view: EditorView, target: Element, x: number, y: number) {
	const inside = target.closest('table')
	if (inside instanceof HTMLTableElement && view.dom.contains(inside)) return inside
	for (const table of view.dom.querySelectorAll('table')) {
		if (!(table instanceof HTMLTableElement)) continue
		const rect = scrollFrame(table) ?? table.getBoundingClientRect()
		if (x >= rect.left - 28 && x <= rect.right + 12 && y >= rect.top - 56 && y <= rect.bottom + 12) return table
	}
	return null
}

function inColumnRail(grid: Grid, x: number, y: number) {
	return x >= grid.left - 4 && x <= grid.right + 4 && y >= grid.top - 20 && y <= grid.top - 2
}

function inRowRail(grid: Grid, x: number, y: number) {
	return x >= grid.left - 28 && x <= grid.left - 2 && y >= grid.top - 4 && y <= grid.bottom + 4
}

function columnHover(grid: Grid, x: number, y: number) {
	const bounds = columnBoundaries(grid)
	const line = nearest(bounds, x, 10)
	if (line != null && y <= grid.top - 6) return { kind: 'column-line' as const, index: line }
	for (let index = 0; index < grid.colLeft.length; index += 1) {
		const left = Math.max((grid.colLeft[index] ?? 0) + 13, grid.left)
		const right = Math.min((grid.colRight[index] ?? 0) - 13, grid.right)
		if (x >= left && x <= right) return { kind: 'column' as const, index }
	}
	return null
}

function rowHover(grid: Grid, x: number, y: number) {
	const bounds = rowBoundaries(grid)
	const line = nearest(bounds, y, 10)
	if (line != null && line > 0 && x <= grid.left - 6) return { kind: 'row-line' as const, index: line }
	for (let index = 1; index < grid.rowTop.length; index += 1) {
		const top = (grid.rowTop[index] ?? 0) + 13
		const bottom = (grid.rowBottom[index] ?? 0) - 13
		if (y >= top && y <= bottom) return { kind: 'row' as const, index }
	}
	return null
}

function columnBoundaries(grid: Grid) {
	return [grid.tableLeft, ...grid.colLeft.slice(1), grid.tableRight]
}

function rowBoundaries(grid: Grid) {
	return [grid.tableTop, ...grid.rowTop.slice(1), grid.tableBottom]
}

function nearest(points: number[], value: number, tolerance: number) {
	for (let index = 0; index < points.length; index += 1) {
		if (Math.abs((points[index] ?? 0) - value) <= tolerance) return index
	}
	return null
}

function columnInsertLabel(index: number, count: number) {
	if (index === 0) return '在第一列前插入列'
	if (index === count) return '在最后一列后插入列'
	return `在第 ${index} 列后插入列`
}

function rowInsertLabel(index: number, count: number) {
	if (index === count) return '在最后一行后插入行'
	return `在第 ${index} 行后插入行`
}

function hotspot(
	className: string,
	label: string,
	rect: { left: number; top: number; width: number; height: number },
	kind: HoverKind,
	index: number,
	run: () => void,
) {
	const button = document.createElement('button')
	button.type = 'button'
	button.className = className
	button.dataset.hoverKind = kind
	button.dataset.hoverIndex = String(index)
	button.dataset.baseLeft = String(rect.left)
	button.dataset.baseTop = String(rect.top)
	button.dataset.baseWidth = String(rect.width)
	button.dataset.baseHeight = String(rect.height)
	button.setAttribute('aria-label', label)
	resetHotspot(button)
	button.addEventListener('click', (event) => {
		event.preventDefault()
		event.stopPropagation()
		run()
	})
	return button
}

function resetHotspot(button: HTMLButtonElement) {
	button.replaceChildren()
	button.style.left = `${button.dataset.baseLeft}px`
	button.style.top = `${button.dataset.baseTop}px`
	button.style.width = `${button.dataset.baseWidth}px`
	button.style.height = `${button.dataset.baseHeight}px`
}

function grow(button: HTMLButtonElement, size: number, icon: 'plus' | 'minus') {
	const left = Number(button.dataset.baseLeft ?? 0)
	const top = Number(button.dataset.baseTop ?? 0)
	const width = Number(button.dataset.baseWidth ?? 0)
	const height = Number(button.dataset.baseHeight ?? 0)
	button.style.left = `${Math.round(left + width / 2 - size / 2)}px`
	button.style.top = `${Math.round(top + height / 2 - size / 2)}px`
	button.style.width = `${size}px`
	button.style.height = `${size}px`
	button.replaceChildren(tableIcon(icon))
}

function alignTrigger(grid: Grid, apply: (align: TableAlign) => void) {
	const headerTop = grid.rowTop[0] ?? grid.top
	const headerBottom = grid.rowBottom[0] ?? headerTop
	const height = 28
	const top = Math.max(headerTop + 4, Math.min(headerTop + 8, headerBottom - height - 8))
	const trigger = document.createElement('div')
	trigger.className = 'mded-table-align'
	trigger.style.left = `${grid.left - 16}px`
	trigger.style.top = `${top}px`
	trigger.style.width = '8px'
	trigger.style.height = `${height}px`
	trigger.style.setProperty('--mded-table-align-top', `${top - 2}px`)
	const align = shownAlign(grid.table.rows[0]?.cells[0])
	for (const item of ['left', 'center', 'right'] as const) {
		const button = document.createElement('button')
		button.type = 'button'
		button.className = `mded-table-align-${item}`
		button.setAttribute('aria-label', alignName(item))
		button.append(tableIcon(`align-${item}`))
		if (item === align) button.setAttribute('aria-pressed', 'true')
		button.addEventListener('click', (event) => {
			event.preventDefault()
			event.stopPropagation()
			apply(item)
		})
		trigger.append(button)
	}
	return trigger
}

function shownAlign(cell: HTMLTableCellElement | undefined): TableAlign {
	const value = cell?.style.textAlign
	if (value === 'center' || value === 'right') return value
	return 'left'
}

function alignName(align: TableAlign) {
	if (align === 'center') return '居中'
	if (align === 'right') return '右对齐'
	return '左对齐'
}
