import { normalizeCodeLanguage } from './codeLanguages.ts'

const colorPattern = /^#[0-9A-Fa-f]{3,8}$/
const themes = { light: 'github-light', dark: 'github-dark' } as const

export type HighlightToken = {
	content: string
	offset: number
	light?: string
	dark?: string
}

export type HighlightRange = {
	from: number
	to: number
	light?: string
	dark?: string
}

type DualThemeHighlighter = {
	codeToTokensWithThemes(
		code: string,
		options: { lang: string; themes: { light: string; dark: string } },
	): { content: string; offset: number; variants?: { light?: { color?: string }; dark?: { color?: string } } }[][]
}

let highlighter: DualThemeHighlighter | null = null
let loading: Promise<DualThemeHighlighter> | null = null

export function codeHighlighter() {
	return highlighter
}

export function loadCodeHighlighter() {
	loading ??= createCodeHighlighter().then((instance) => {
		highlighter = instance
		return instance
	})
	return loading
}

export function rangesFromTokens(lines: HighlightToken[][]): HighlightRange[] {
	const ranges: HighlightRange[] = []
	for (const line of lines) {
		for (const token of line) {
			if (!token.content.trim() || token.offset < 0) continue
			const light = colorPattern.test(token.light ?? '') ? token.light : undefined
			const dark = colorPattern.test(token.dark ?? '') ? token.dark : undefined
			if (!light && !dark) continue
			ranges.push({ from: token.offset, to: token.offset + token.content.length, light, dark })
		}
	}
	return ranges
}

export function rangesFromHighlighter(instance: DualThemeHighlighter, code: string, language: string): HighlightRange[] {
	const normalized = normalizeCodeLanguage(language)
	if (normalized === 'plaintext' || code.length === 0) return []
	const lines = instance.codeToTokensWithThemes(code, { lang: normalized, themes })
	return rangesFromTokens(
		lines.map((line) =>
			line.map((token) => ({
				content: token.content,
				offset: token.offset,
				light: token.variants?.light?.color,
				dark: token.variants?.dark?.color,
			})),
		),
	)
}

export async function highlightRanges(code: string, language: string) {
	const normalized = normalizeCodeLanguage(language)
	if (normalized === 'plaintext' || code.length === 0) return []
	return rangesFromHighlighter(await loadCodeHighlighter(), code, normalized)
}

async function createCodeHighlighter(): Promise<DualThemeHighlighter> {
	const { createHighlighterCore } = await import('shiki/core')
	const { createJavaScriptRegexEngine } = await import('shiki/engine/javascript')
	const instance = await createHighlighterCore({
		themes: [import('shiki/themes/github-light.mjs'), import('shiki/themes/github-dark.mjs')],
		langs: [
			import('shiki/langs/javascript.mjs'),
			import('shiki/langs/typescript.mjs'),
			import('shiki/langs/tsx.mjs'),
			import('shiki/langs/jsx.mjs'),
			import('shiki/langs/python.mjs'),
			import('shiki/langs/json.mjs'),
			import('shiki/langs/css.mjs'),
			import('shiki/langs/html.mjs'),
			import('shiki/langs/bash.mjs'),
		],
		engine: createJavaScriptRegexEngine(),
	})
	return instance as unknown as DualThemeHighlighter
}
