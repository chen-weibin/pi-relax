import { createElement } from 'react'
import { Plugin } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { normalizeCodeLanguage, supportedCodeLanguages } from '../codeLanguages.ts'
import { createReactNodeView, NodeViewContent, type ReactNodeViewProps } from '../reactNodeView.ts'
import { Select, type SelectOption } from '../../ui/Select.ts'

const languageOptions: SelectOption<string>[] = supportedCodeLanguages.map((language) => ({ value: language, label: language }))

function CodeBlockView({ node, view, updateAttributes }: ReactNodeViewProps) {
	const language = normalizeCodeLanguage(String(node.attrs.language ?? ''))
	return createElement(
		'div',
		{ className: 'mded-code-block', 'data-language': language },
		createElement(
			'div',
			{ className: 'mded-code-toolbar', contentEditable: false, 'data-node-view-stop-event': 'true' },
			createElement(Select<string>, {
				className: 'mded-code-lang',
				ariaLabel: '代码语言',
				value: language,
				disabled: !view.editable,
				dropdownWidth: 160,
				options: languageOptions,
				onChange: (next: string) => updateAttributes({ language: normalizeCodeLanguage(next) }),
			}),
		),
		createElement('pre', null, createElement(NodeViewContent, { className: `language-${language}`, 'data-language': language })),
	)
}

function syncCodeLanguageDisabled(view: EditorView) {
	const disabled = !view.editable
	view.dom.querySelectorAll<HTMLButtonElement>('button.mded-code-lang').forEach((node) => {
		node.disabled = disabled
	})
}

export const codeBlockViewPlugin = new Plugin({
	view(editorView) {
		syncCodeLanguageDisabled(editorView)
		return {
			update(view) {
				syncCodeLanguageDisabled(view)
			},
		}
	},
	props: {
		nodeViews: {
			code_block: createReactNodeView(CodeBlockView, { contentDOMElementTag: 'code' }),
		},
	},
})
