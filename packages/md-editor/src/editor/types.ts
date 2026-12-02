import type { BlockquoteJson } from './nodes/blockquote'
import type { BulletListJson } from './nodes/bulletList'
import type { CodeBlockJson } from './nodes/codeBlock'
import type { HeadingJson } from './nodes/heading'
import type { HorizontalRuleJson } from './nodes/horizontalRule'
import type { ImageJson } from './nodes/image'
import type { ListItemJson } from './nodes/listItem'
import type { MermaidBlockJson } from './nodes/mermaid'
import type { OrderedListJson } from './nodes/orderedList'
import type { ParagraphJson } from './nodes/paragraph'
import type { TableJson } from './nodes/table'
import type { TaskItemJson } from './nodes/taskItem'
import type { TaskListJson } from './nodes/taskList'
import type { MarkJson } from './marks/index.ts'
import type { TextJson } from './nodes/text'

export type { MarkJson, TextJson }

export type {
	BlockquoteJson,
	BulletListJson,
	CodeBlockJson,
	HeadingJson,
	HorizontalRuleJson,
	ImageJson,
	ListItemJson,
	MermaidBlockJson,
	OrderedListJson,
	ParagraphJson,
	TableJson,
	TaskItemJson,
	TaskListJson,
}

export type InlineJson = TextJson

export type BlockJson =
	| ParagraphJson
	| HeadingJson
	| BlockquoteJson
	| HorizontalRuleJson
	| ImageJson
	| MermaidBlockJson
	| CodeBlockJson
	| BulletListJson
	| OrderedListJson
	| TaskListJson
	| TableJson

export type DocJson = {
	type: 'doc'
	content: [BlockJson, ...BlockJson[]]
}
