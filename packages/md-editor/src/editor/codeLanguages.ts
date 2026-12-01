export const supportedCodeLanguages = [
	'plaintext',
	'javascript',
	'typescript',
	'tsx',
	'jsx',
	'python',
	'json',
	'css',
	'html',
	'bash',
] as const

export type SupportedCodeLanguage = (typeof supportedCodeLanguages)[number]

const languageAliases: Record<string, SupportedCodeLanguage> = {
	js: 'javascript',
	ts: 'typescript',
}

export function normalizeCodeLanguage(language?: string | null): SupportedCodeLanguage {
	const value = language?.trim().split(/\s+/)[0]?.toLowerCase()
	if (!value) return 'plaintext'
	const alias = languageAliases[value]
	if (alias) return alias
	if (supportedCodeLanguages.includes(value as SupportedCodeLanguage)) return value as SupportedCodeLanguage
	return 'plaintext'
}
