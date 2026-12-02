import { blockquote } from './blockquote.ts'
import { bulletList } from './bulletList.ts'
import { codeBlock } from './codeBlock.ts'
import { doc } from './doc.ts'
import { heading } from './heading.ts'
import { horizontalRule } from './horizontalRule.ts'
import { image } from './image.ts'
import { listItem } from './listItem.ts'
import { mermaidBlock } from './mermaid.ts'
import { orderedList } from './orderedList.ts'
import { paragraph } from './paragraph.ts'
import { table, tableCell, tableHeader, tableRow } from './table.ts'
import { taskItem } from './taskItem.ts'
import { taskList } from './taskList.ts'
import { text } from './text.ts'

export const nodes = {
	doc,
	paragraph,
	heading,
	blockquote,
	horizontal_rule: horizontalRule,
	image,
	mermaid_block: mermaidBlock,
	code_block: codeBlock,
	bullet_list: bulletList,
	ordered_list: orderedList,
	list_item: listItem,
	task_list: taskList,
	task_item: taskItem,
	table,
	table_row: tableRow,
	table_cell: tableCell,
	table_header: tableHeader,
	text,
}
