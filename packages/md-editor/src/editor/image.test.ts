import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createEmptyDocJson, docJsonToMarkdown, markdownToDocJson } from './json.ts'
import type { DocJson } from './types.ts'

const dot = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

describe('image', () => {
	it('round-trips a lone image and drops anything that is not a safe src', () => {
		const plain = markdownToDocJson('![猫](https://example.com/a.png)')
		const image = plain.content[0]
		assert.equal(image?.type, 'image')
		if (image?.type !== 'image') return
		assert.equal(image.attrs.src, 'https://example.com/a.png')
		assert.equal(image.attrs.alt, '猫')
		assert.equal(image.attrs.align, 'center')
		assert.equal(image.attrs.width, null)
		assert.equal(docJsonToMarkdown(plain), '![猫](https://example.com/a.png)')

		const data = markdownToDocJson(`![点](${dot})`)
		assert.equal(data.content[0]?.type === 'image' && data.content[0].attrs.src, dot)
		assert.equal(docJsonToMarkdown(data), `![点](${dot})`)

		const sized = markdownToDocJson('<img src="https://example.com/a.png" alt="猫" width="240" data-align="left">')
		assert.equal(sized.content[0]?.type === 'image' && sized.content[0].attrs.align, 'left')
		assert.equal(sized.content[0]?.type === 'image' && sized.content[0].attrs.width, 240)
		assert.equal(docJsonToMarkdown(sized), '<img src="https://example.com/a.png" alt="猫" width="240" data-align="left">')

		const quoted = {
			type: 'doc',
			content: [{ type: 'image', attrs: { src: 'https://example.com/a.png', alt: 'a"b', align: 'left', width: null } }],
		} as DocJson
		const html = docJsonToMarkdown(quoted)
		assert.equal(html, '<img src="https://example.com/a.png" alt="a&quot;b" data-align="left">')
		const back = markdownToDocJson(html)
		assert.equal(back.content[0]?.type === 'image' && back.content[0].attrs.alt, 'a"b')
		assert.equal(back.content[0]?.type === 'image' && back.content[0].attrs.align, 'left')

		assert.deepEqual(markdownToDocJson('![a](ftp://example.com/a.png)'), createEmptyDocJson())
		assert.deepEqual(markdownToDocJson('![a](/a.png)'), createEmptyDocJson())
		assert.deepEqual(markdownToDocJson('<img src="data:image/svg+xml;base64,PHN2Zz4=" alt="a">'), createEmptyDocJson())

		const mixed = markdownToDocJson('旁边 ![猫](https://example.com/a.png) 字')
		assert.equal(mixed.content[0]?.type, 'paragraph')
		const text = mixed.content[0]?.type === 'paragraph' ? mixed.content[0].content?.map((node) => node.text).join('') : ''
		assert.equal(text, '旁边  字')

		assert.equal(docJsonToMarkdown(markdownToDocJson('- ![猫](https://example.com/a.png)')), '- ![猫](https://example.com/a.png)')
	})
})
