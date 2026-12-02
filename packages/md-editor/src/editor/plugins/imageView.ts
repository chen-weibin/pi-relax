import { createElement, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Plugin, Selection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { tableIcon, type TableIconName } from '../../icons/index.ts'
import { editorSchema } from '../schema.ts'
import { imageAlign, imageSrc, imageWidth, isImageFile, maxImageBytes, type ImageAlign } from '../nodes/image.ts'
import { createReactNodeView, type ReactNodeViewProps } from '../reactNodeView.ts'

type Corner = 'nw' | 'ne' | 'sw' | 'se'

const corners: readonly Corner[] = ['nw', 'ne', 'sw', 'se']

const alignItems: readonly { align: ImageAlign; icon: TableIconName; label: string }[] = [
	{ align: 'left', icon: 'align-left', label: '左对齐' },
	{ align: 'center', icon: 'align-center', label: '居中' },
	{ align: 'right', icon: 'align-right', label: '右对齐' },
]

function ImageBlockView({ node, view, selected, updateAttributes }: ReactNodeViewProps) {
	const align = imageAlign(node.attrs.align)
	const width = imageWidth(node.attrs.width)
	const [editable, setEditable] = useState(view.editable)
	const [dragWidth, setDragWidth] = useState<number | null>(null)
	const frameRef = useRef<HTMLDivElement>(null)
	const imgRef = useRef<HTMLImageElement>(null)
	const shown = dragWidth ?? width

	useEffect(() => {
		const sync = () => setEditable(view.editable)
		sync()
		const observer = new MutationObserver(sync)
		observer.observe(view.dom, { attributes: true, attributeFilter: ['contenteditable'] })
		return () => observer.disconnect()
	}, [view])

	const startResize = (corner: Corner, event: ReactPointerEvent<HTMLButtonElement>) => {
		const img = imgRef.current
		const frame = frameRef.current
		const ratio = img && img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 0
		if (!img || !frame || !(ratio > 0)) return
		event.preventDefault()
		event.stopPropagation()
		const handle = event.currentTarget
		const startX = event.clientX
		const startWidth = frame.getBoundingClientRect().width
		const sign = corner === 'nw' || corner === 'sw' ? -1 : 1
		let latest = clampWidth(startWidth, view)
		const move = (ev: PointerEvent) => {
			latest = clampWidth(startWidth + sign * (ev.clientX - startX), view)
			setDragWidth(latest)
		}
		const up = () => {
			handle.removeEventListener('pointermove', move)
			handle.removeEventListener('pointerup', up)
			handle.removeEventListener('pointercancel', up)
			updateAttributes({ width: latest })
			setDragWidth(null)
		}
		handle.setPointerCapture(event.pointerId)
		handle.addEventListener('pointermove', move)
		handle.addEventListener('pointerup', up)
		handle.addEventListener('pointercancel', up)
	}

	return createElement(
		'div',
		{ className: 'mded-image', 'data-align': align },
		createElement(
			'div',
			{
				className: 'mded-image-frame',
				'data-selected': selected ? 'true' : undefined,
				'data-sized': shown != null ? 'true' : undefined,
				ref: frameRef,
				style: shown != null ? { width: `${shown}px` } : undefined,
			},
			createElement('img', { ref: imgRef, src: String(node.attrs.src ?? ''), alt: String(node.attrs.alt ?? ''), draggable: false }),
			editable
				? createElement(
						'div',
						{ className: 'mded-image-tools', contentEditable: false },
						alignItems.map((item) =>
							createElement('button', {
								key: item.align,
								type: 'button',
								className: 'mded-image-align',
								'aria-label': item.label,
								'aria-pressed': item.align === align,
								'data-node-view-stop-event': 'true',
								onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault(),
								onClick: () => updateAttributes({ align: item.align }),
								ref: (element: HTMLButtonElement | null) => {
									if (!element || element.firstChild) return
									element.append(tableIcon(item.icon))
								},
							}),
						),
					)
				: null,
			editable && selected
				? corners.map((corner) =>
						createElement('button', {
							key: corner,
							type: 'button',
							className: 'mded-image-handle',
							'data-corner': corner,
							'aria-label': '调整大小',
							'data-node-view-stop-event': 'true',
							onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => startResize(corner, event),
						}),
					)
				: null,
		),
	)
}

function contentWidth(view: EditorView) {
	const style = getComputedStyle(view.dom)
	const pad = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0)
	return Math.max(48, view.dom.clientWidth - pad)
}

function clampWidth(value: number, view: EditorView) {
	return Math.round(Math.min(contentWidth(view), Math.max(48, value)))
}

function firstImageFile(data: DataTransfer | null) {
	if (!data) return null
	for (const file of data.files) {
		if (file.type.startsWith('image/')) return file
	}
	for (const item of data.items) {
		if (item.kind === 'file' && item.type.startsWith('image/')) return item.getAsFile()
	}
	return null
}

function readAsDataUrl(file: File) {
	return new Promise<string>((resolve, reject) => {
		const reader = new FileReader()
		reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
		reader.onerror = () => reject(reader.error ?? new Error('read failed'))
		reader.readAsDataURL(file)
	})
}

async function insertImageFile(view: EditorView, file: File, pos?: number) {
	if (!isImageFile(file) || file.size > maxImageBytes) return
	try {
		const src = imageSrc(await readAsDataUrl(file))
		if (!src || view.isDestroyed) return
		const node = editorSchema.nodes.image?.create({ src })
		if (!node) return
		const tr = view.state.tr
		if (pos != null && pos <= tr.doc.content.size) tr.setSelection(Selection.near(tr.doc.resolve(pos)))
		view.dispatch(tr.replaceSelectionWith(node).scrollIntoView())
	} catch {
		return
	}
}

function takeImage(view: EditorView, data: DataTransfer | null, pos?: number) {
	if (!view.editable) return false
	const file = firstImageFile(data)
	if (!file) return false
	if (isImageFile(file) && file.size <= maxImageBytes) void insertImageFile(view, file, pos)
	return true
}

export const imageViewPlugin = new Plugin({
	props: {
		nodeViews: {
			image: createReactNodeView(ImageBlockView, { content: false }),
		},
		handlePaste(view, event) {
			if (!takeImage(view, event.clipboardData)) return false
			event.preventDefault()
			return true
		},
		handleDrop(view, event) {
			const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
			if (!takeImage(view, event.dataTransfer, pos)) return false
			event.preventDefault()
			return true
		},
	},
})
