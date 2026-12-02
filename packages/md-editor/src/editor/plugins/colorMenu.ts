import type { MarkType } from 'prosemirror-model'
import { Plugin, TextSelection, type EditorState, type Transaction } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { normalizeHexColor } from '../marks/color.ts'
import { commitMarkSource } from './markMarkers.ts'
import { editorSchema } from '../schema.ts'

const palette = [
	{ text: '#868e96', light: '#f1f3f5', dark: '#adb5bd' },
	{ text: '#fa5252', light: '#ffc9c9', dark: '#ff6b6b' },
	{ text: '#fd7e14', light: '#ffd8a8', dark: '#ffa94d' },
	{ text: '#fab005', light: '#ffec99', dark: '#ffd43b' },
	{ text: '#40c057', light: '#b2f2bb', dark: '#69db7c' },
	{ text: '#228be6', light: '#a5d8ff', dark: '#4dabf7' },
	{ text: '#7950f2', light: '#d0bfff', dark: '#9775fa' },
]

export function selectionAllowsColor(state: EditorState) {
	const selection = state.selection
	if (!(selection instanceof TextSelection) || selection.empty) return false
	let hasText = false
	let allowed = true
	state.doc.nodesBetween(selection.from, selection.to, (node) => {
		if (!allowed) return false
		if (node.type.spec.code) {
			allowed = false
			return false
		}
		if (!node.isText) return
		hasText = true
		if (state.schema.marks.code?.isInSet(node.marks)) allowed = false
	})
	return hasText && allowed
}

export function colorTransaction(state: EditorState, markType: MarkType, color: string | null): Transaction | null {
	if (!selectionAllowsColor(state)) return null
	const { from, to } = state.selection
	if (!color) return state.tr.removeMark(from, to, markType)
	const normalized = normalizeHexColor(color)
	if (!normalized) return null
	return state.tr.addMark(from, to, markType.create({ color: normalized }))
}

export const colorMenuPlugin = new Plugin({
	view(view) {
		return new ColorMenu(view)
	},
})

class ColorMenu {
	private readonly panel = document.createElement('div')
	private view: EditorView
	private readonly onPlace = () => this.place()

	constructor(view: EditorView) {
		this.view = view
		const textGrid = document.createElement('div')
		const lightGrid = document.createElement('div')
		const darkGrid = document.createElement('div')
		textGrid.className = 'mded-color-grid'
		lightGrid.className = 'mded-color-grid'
		darkGrid.className = 'mded-color-grid'
		textGrid.append(
			letterButton('默认字体颜色', 'text:clear', null, () => this.apply(editorSchema.marks.text_color, null)),
			...palette.map((item) =>
				letterButton(item.text, `text:${item.text}`, item.text, () => this.apply(editorSchema.marks.text_color, item.text)),
			),
		)
		lightGrid.append(
			clearButton('默认背景颜色', 'background:clear', () => this.apply(editorSchema.marks.background_color, null)),
			...palette.map((item) =>
				swatch(item.light, `background:${item.light}`, () => this.apply(editorSchema.marks.background_color, item.light)),
			),
		)
		darkGrid.append(
			swatch('#dee2e6', 'background:#dee2e6', () => this.apply(editorSchema.marks.background_color, '#dee2e6')),
			...palette.map((item) =>
				swatch(item.dark, `background:${item.dark}`, () => this.apply(editorSchema.marks.background_color, item.dark)),
			),
		)
		this.panel.className = 'mded-color-panel'
		this.panel.hidden = true
		this.panel.contentEditable = 'false'
		this.panel.addEventListener('mousedown', (event) => event.preventDefault())
		this.panel.append(section('字体颜色', textGrid), section('背景颜色', lightGrid, darkGrid), restoreButton(() => {
			this.apply(editorSchema.marks.text_color, null)
			this.apply(editorSchema.marks.background_color, null)
		}))
		themeRoot(view).append(this.panel)
		window.addEventListener('scroll', this.onPlace, true)
		window.addEventListener('resize', this.onPlace)
		this.update(view)
	}

	update(view: EditorView) {
		this.view = view
		const selection = view.state.selection
		if (!(selection instanceof TextSelection) || !view.editable || !selectionAllowsColor(view.state)) {
			this.panel.hidden = true
			return
		}
		this.panel.hidden = false
		this.syncSwatches('text', selectionColor(view.state, editorSchema.marks.text_color))
		this.syncSwatches('background', selectionColor(view.state, editorSchema.marks.background_color))
		this.place()
	}

	destroy() {
		window.removeEventListener('scroll', this.onPlace, true)
		window.removeEventListener('resize', this.onPlace)
		this.panel.remove()
	}

	private apply(markType: MarkType, color: string | null) {
		const commit = commitMarkSource(this.view.state)
		if (commit) this.view.dispatch(commit)
		const transaction = colorTransaction(this.view.state, markType, color)
		if (!transaction) return
		this.view.dispatch(transaction.scrollIntoView())
		this.view.focus()
	}

	private syncSwatches(kind: 'text' | 'background', color: string | null) {
		const active = color === null ? '' : color === '' ? `${kind}:clear` : `${kind}:${color}`
		for (const button of this.panel.querySelectorAll<HTMLElement>(`[data-color-action^="${kind}:"]`)) {
			button.classList.toggle('is-active', active !== '' && button.dataset.colorAction === active)
		}
	}

	private place() {
		if (this.panel.hidden) return
		const selection = this.view.state.selection
		let from: { left: number; right: number; top: number; bottom: number }
		let to: { left: number; right: number; top: number; bottom: number }
		try {
			from = this.view.coordsAtPos(selection.from)
			to = this.view.coordsAtPos(selection.to)
		} catch {
			return
		}
		const margin = 8
		const width = this.panel.offsetWidth
		const height = this.panel.offsetHeight
		const maxLeft = Math.max(margin, window.innerWidth - width - margin)
		const left = clamp((from.left + to.right) / 2 - width / 2, margin, maxLeft)
		const below = Math.max(from.bottom, to.bottom) + margin
		const above = Math.min(from.top, to.top) - height - margin
		const maxTop = Math.max(margin, window.innerHeight - height - margin)
		const top = below + height <= window.innerHeight - margin ? below : clamp(above, margin, maxTop)
		this.panel.style.left = `${Math.round(left)}px`
		this.panel.style.top = `${Math.round(top)}px`
	}
}

function themeRoot(view: EditorView) {
	const closest = view.dom.closest('[data-theme]')
	if (closest instanceof HTMLElement) return closest
	return view.dom.parentElement ?? view.dom
}

function section(title: string, ...grids: HTMLElement[]) {
	const wrapper = document.createElement('section')
	wrapper.className = 'mded-color-section'
	const heading = document.createElement('div')
	heading.className = 'mded-color-title'
	heading.textContent = title
	wrapper.append(heading, ...grids)
	return wrapper
}

function letterButton(label: string, action: string, color: string | null, onClick: () => void) {
	const button = document.createElement('button')
	button.type = 'button'
	button.className = 'mded-color-swatch mded-color-letter'
	button.dataset.colorAction = action
	button.textContent = 'A'
	button.setAttribute('aria-label', label)
	if (color) button.style.setProperty('--swatch-color', color)
	button.addEventListener('click', onClick)
	return button
}

function swatch(color: string, action: string, onClick: () => void) {
	const button = document.createElement('button')
	button.type = 'button'
	button.className = 'mded-color-swatch mded-color-fill'
	button.dataset.colorAction = action
	button.style.setProperty('--swatch-color', color)
	button.setAttribute('aria-label', color)
	button.addEventListener('click', onClick)
	return button
}

function clearButton(label: string, action: string, onClick: () => void) {
	const button = document.createElement('button')
	button.type = 'button'
	button.className = 'mded-color-swatch mded-color-clear'
	button.dataset.colorAction = action
	button.setAttribute('aria-label', label)
	button.addEventListener('click', onClick)
	return button
}

function restoreButton(onClick: () => void) {
	const button = document.createElement('button')
	button.type = 'button'
	button.className = 'mded-color-restore'
	button.textContent = '恢复默认'
	button.addEventListener('click', onClick)
	return button
}

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max)
}

function selectionColor(state: EditorState, markType: MarkType) {
	const selection = state.selection
	if (!(selection instanceof TextSelection) || selection.empty) return null
	let color = ''
	let seen = false
	let mixed = false
	state.doc.nodesBetween(selection.from, selection.to, (node) => {
		if (mixed || !node.isText) return
		const mark = markType.isInSet(node.marks)
		const next = mark ? normalizeHexColor(String(mark.attrs.color ?? '')) : ''
		if (seen && next !== color) mixed = true
		color = next
		seen = true
	})
	if (!seen || mixed) return null
	return color
}
