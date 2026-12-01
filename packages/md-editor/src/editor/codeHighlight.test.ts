import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { highlightRanges, rangesFromTokens } from './codeHighlight.ts'

describe('code highlight ranges', () => {
	it('keeps a token on its offset and pushes the next line past the break', () => {
		const ranges = rangesFromTokens([
			[
				{ content: 'const', offset: 0, light: '#111111', dark: '#222222' },
				{ content: ' ', offset: 5, light: '#111111', dark: '#222222' },
			],
			[{ content: 'let', offset: 8, light: '#333333', dark: '#444444' }],
		])
		assert.deepEqual(ranges, [
			{ from: 0, to: 5, light: '#111111', dark: '#222222' },
			{ from: 8, to: 11, light: '#333333', dark: '#444444' },
		])
	})

	it('leaves plaintext uncolored', async () => {
		assert.deepEqual(await highlightRanges('const a = 1', 'plaintext'), [])
	})

	it('colors a javascript keyword differently in the two themes', async () => {
		const ranges = await highlightRanges('const a = 1', 'javascript')
		const keyword = ranges.find((range) => range.from === 0 && range.to === 5)
		assert.equal(keyword?.light?.startsWith('#'), true)
		assert.equal(keyword?.dark?.startsWith('#'), true)
		assert.equal(keyword?.light === keyword?.dark, false)
	})
})
