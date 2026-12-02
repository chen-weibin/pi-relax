import { createElement, useEffect, useState } from 'react'
import { Plugin } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { renderMermaid } from '../mermaidRender.ts'
import { createReactNodeView, NodeViewContent, type ReactNodeViewProps } from '../reactNodeView.ts'

type MermaidMode = 'code' | 'preview'
type PreviewStatus = 'idle' | 'rendering' | 'ready' | 'error'

type PreviewState = {
	error: string
	source: string
	status: PreviewStatus
	svg: string
	theme: 'light' | 'dark'
}

function editorTheme(view: EditorView): 'light' | 'dark' {
	return view.dom.closest('[data-theme]')?.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

function MermaidBlockView({ node, view }: ReactNodeViewProps) {
	const source = node.textContent
	const [mode, setMode] = useState<MermaidMode>(() => (view.editable && !node.textContent.trim() ? 'code' : 'preview'))
	const [theme, setTheme] = useState<'light' | 'dark'>(() => editorTheme(view))
	const [preview, setPreview] = useState<PreviewState>({
		error: '',
		source: '',
		status: 'idle',
		svg: '',
		theme: 'light',
	})

	useEffect(() => {
		const host = view.dom.closest('[data-theme]')
		if (!host) return
		const observer = new MutationObserver(() => setTheme(editorTheme(view)))
		observer.observe(host, { attributes: true, attributeFilter: ['data-theme'] })
		return () => observer.disconnect()
	}, [view])

	useEffect(() => {
		if (mode !== 'preview') return
		const code = source.trim()
		if (!code) {
			setPreview({ error: '', source, status: 'idle', svg: '', theme })
			return
		}
		let cancelled = false
		setPreview({ error: '', source, status: 'rendering', svg: '', theme })
		renderMermaid(source, theme)
			.then((svg) => {
				if (!cancelled) setPreview({ error: '', source, status: 'ready', svg, theme })
			})
			.catch((reason: unknown) => {
				if (cancelled) return
				const message = reason instanceof Error && reason.message ? reason.message : '渲染失败'
				setPreview({ error: message, source, status: 'error', svg: '', theme })
			})
		return () => {
			cancelled = true
		}
	}, [mode, source, theme])

	const note = preview.status === 'error' ? preview.error : preview.status === 'rendering' ? '正在渲染' : ''

	return createElement(
		'div',
		{ className: 'mded-mermaid', 'data-mode': mode },
		createElement(
			'div',
			{ className: 'mded-mermaid-tools', contentEditable: false },
			modeButton(mode === 'preview' ? '编辑' : '预览', () => setMode(mode === 'preview' ? 'code' : 'preview')),
		),
		createElement('pre', null, createElement(NodeViewContent, { className: 'language-mermaid', 'data-language': 'mermaid' })),
		createElement(
			'div',
			{ className: 'mded-mermaid-preview', contentEditable: false, 'data-node-view-stop-event': 'true' },
			preview.svg
				? createElement('div', { className: 'mded-mermaid-svg', dangerouslySetInnerHTML: { __html: preview.svg } })
				: note
					? createElement('p', { className: preview.status === 'error' ? 'mded-mermaid-note is-error' : 'mded-mermaid-note' }, note)
					: null,
		),
	)
}

function modeButton(label: string, onClick: () => void) {
	return createElement(
		'button',
		{
			type: 'button',
			'data-node-view-stop-event': 'true',
			onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault(),
			onClick,
		},
		label,
	)
}

export const mermaidViewPlugin = new Plugin({
	props: {
		nodeViews: {
			mermaid_block: createReactNodeView(MermaidBlockView, { contentDOMElementTag: 'code' }),
		},
	},
})
