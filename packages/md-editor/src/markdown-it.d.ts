declare module 'markdown-it' {
	export type Token = {
		type: string
		tag: string
		content: string
		info?: string
		nesting: number
		children: Token[] | null
		attrGet(name: string): string | null
	}

	export default class MarkdownIt {
		constructor(options?: { html?: boolean; linkify?: boolean; typographer?: boolean })
		parse(src: string, env: object): Token[]
	}
}
