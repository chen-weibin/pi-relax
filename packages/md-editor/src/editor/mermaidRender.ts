type EditorTheme = 'light' | 'dark'

type Palette = {
	fill: string
	border: string
	text: string
	line: string
}

type MermaidApi = {
	initialize: (config: {
		startOnLoad: boolean
		securityLevel: 'strict'
		suppressErrorRendering: boolean
		theme: 'base'
		look: 'classic'
		themeCSS: string
		flowchart: { look: 'classic' }
		themeVariables: {
			background: 'transparent'
			dropShadow: 'none'
			fontSize: '14px'
			primaryColor: string
			mainBkg: string
			nodeBkg: string
			nodeBorder: string
			primaryBorderColor: string
			lineColor: string
			nodeTextColor: string
			textColor: string
		}
	}) => void
	render: (id: string, text: string) => Promise<{ svg: string }>
}

const renderTimeoutMs = 5000
const palettes: Record<EditorTheme, Palette> = {
	dark: { fill: '#262626', border: '#5c5c5c', text: '#d8d8d8', line: '#8d8d8d' },
	light: { fill: '#f7f7f7', border: '#d0d0d0', text: '#171717', line: '#666666' },
}

let api: MermaidApi | null = null
let renderIndex = 0

export async function renderMermaid(source: string, theme: EditorTheme) {
	const code = source.trim()
	if (!code) return ''
	return withTimeout(renderSource(code, theme === 'dark' ? 'dark' : 'light'), renderTimeoutMs)
}

async function renderSource(code: string, theme: EditorTheme) {
	const instance = await loadMermaid()
	const palette = palettes[theme]
	instance.initialize({
		startOnLoad: false,
		securityLevel: 'strict',
		suppressErrorRendering: true,
		theme: 'base',
		look: 'classic',
		themeCSS: '.node rect { rx: 8px; ry: 8px; }',
		flowchart: { look: 'classic' },
		themeVariables: {
			background: 'transparent',
			dropShadow: 'none',
			fontSize: '14px',
			primaryColor: palette.fill,
			mainBkg: palette.fill,
			nodeBkg: palette.fill,
			nodeBorder: palette.border,
			primaryBorderColor: palette.border,
			lineColor: palette.line,
			nodeTextColor: palette.text,
			textColor: palette.text,
		},
	})
	const id = `mded-mermaid-${Date.now()}-${renderIndex++}`
	const result = await instance.render(id, code)
	return result.svg
}

async function loadMermaid() {
	if (!api) {
		const loaded = await import('mermaid')
		api = loaded.default
	}
	return api
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number) {
	return new Promise<T>((resolve, reject) => {
		const timer = setTimeout(() => {
			reject(new Error('渲染超时'))
		}, timeoutMs)
		promise.then(
			(value) => {
				clearTimeout(timer)
				resolve(value)
			},
			(error: unknown) => {
				clearTimeout(timer)
				reject(error)
			},
		)
	})
}
