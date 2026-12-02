const svgNs = 'http://www.w3.org/2000/svg'

export type TableIconName = 'plus' | 'minus' | 'align-left' | 'align-center' | 'align-right'

export function tableIcon(name: TableIconName) {
	const svg = document.createElementNS(svgNs, 'svg')
	svg.setAttribute('aria-hidden', 'true')
	if (name === 'plus' || name === 'minus') {
		svg.setAttribute('viewBox', '0 0 10 10')
		svg.append(bar(0, 4, 10))
		if (name === 'plus') svg.append(bar(4, 0, 2, 10))
		return svg
	}
	svg.setAttribute('viewBox', '0 0 24 24')
	const [long, short] = name === 'align-right' ? [6, 10] : name === 'align-center' ? [6, 8] : [6, 6]
	svg.append(bar(long, 8, 12), bar(short, 14, 8))
	return svg
}

function bar(x: number, y: number, width: number, height = 2) {
	const node = document.createElementNS(svgNs, 'rect')
	node.setAttribute('x', String(x))
	node.setAttribute('y', String(y))
	node.setAttribute('width', String(width))
	node.setAttribute('height', String(height))
	node.setAttribute('rx', '1')
	node.setAttribute('fill', 'currentColor')
	return node
}
