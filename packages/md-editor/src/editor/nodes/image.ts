import type { NodeSpec } from 'prosemirror-model'

export type ImageAlign = 'left' | 'center' | 'right'

export type ImageJson = {
	type: 'image'
	attrs: {
		src: string
		alt: string
		align: ImageAlign
		width: number | null
	}
}

// ponytail: 5MB 是内存和 localStorage 配额的上限，更大要改成文件存储。
export const maxImageBytes = 5_000_000

const imageTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'])

export function isImageFile(file: File) {
	return imageTypes.has(file.type)
}

export function imageAlign(value: unknown): ImageAlign {
	if (value === 'left' || value === 'center' || value === 'right') return value
	return 'center'
}

export function imageWidth(value: unknown): number | null {
	if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value
	if (typeof value === 'string' && /^[1-9]\d*$/.test(value)) return Number(value)
	return null
}

export function imageSrc(value: string): string | null {
	const trimmed = value.trim()
	if (/^data:/i.test(trimmed)) {
		const compact = trimmed.replace(/\s+/g, '').replace(/^data:image\/jpg;/i, 'data:image/jpeg;')
		const match = /^data:image\/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(compact)
		if (!match) return null
		return `data:image/${match[1]?.toLowerCase()};base64,${match[2]}`
	}
	if (!/^https?:\/\//i.test(trimmed)) return null
	try {
		const url = new URL(trimmed)
		if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
		return trimmed
	} catch {
		return null
	}
}

export function imageAttrs(src: string, alt = '', align: ImageAlign = 'center', width: number | null = null): ImageJson['attrs'] {
	return { src, alt, align, width }
}

export const image: NodeSpec = {
	group: 'block',
	atom: true,
	selectable: true,
	draggable: false,
	attrs: {
		src: { default: '' },
		alt: { default: '' },
		align: { default: 'center' },
		width: { default: null },
	},
	parseDOM: [
		{
			tag: 'img[src]',
			getAttrs(dom) {
				const el = dom as HTMLElement
				const src = imageSrc(el.getAttribute('src') ?? '')
				if (!src) return false
				return imageAttrs(src, el.getAttribute('alt') ?? '', imageAlign(el.getAttribute('data-align')), imageWidth(el.getAttribute('width')))
			},
		},
	],
	toDOM(node) {
		const attrs: Record<string, string> = {
			src: String(node.attrs.src ?? ''),
			alt: String(node.attrs.alt ?? ''),
		}
		if (node.attrs.align === 'left' || node.attrs.align === 'right') attrs['data-align'] = node.attrs.align
		const width = imageWidth(node.attrs.width)
		if (width) attrs.width = String(width)
		return ['img', attrs]
	},
}
