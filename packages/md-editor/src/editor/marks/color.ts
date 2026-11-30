export function normalizeHexColor(value: string) {
	const hex = value.trim().toLowerCase()
	const short = hex.match(/^#([0-9a-f]{3})$/)
	if (short?.[1]) return `#${short[1].split('').map((char) => `${char}${char}`).join('')}`
	if (/^#[0-9a-f]{6}$/.test(hex)) return hex
	return ''
}
