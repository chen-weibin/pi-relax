export type ContentPhase = 'pending' | 'open' | 'complete' | 'aborted'

/** Session-level run, not inferred from the last block. */
export type RunPhase = 'idle' | 'running' | 'awaiting' | 'complete' | 'error'

/**
 * Known block kinds. Add members here when introducing tool / image / error UI.
 * Renderer registry and BlockSnapshot must stay in sync with this union.
 */
export type BlockKind = 'user-text' | 'thinking' | 'text' | 'tool' | 'note'

export type UserTextData = { text: string }
export type ThinkingData = { text: string }
export type TextData = { text: string }
export type NoteData = { text: string }
export type ToolData = {
	name: string
	argumentsText: string
	resultText: string
	isError: boolean
	/** 工具执行结果里的 details（如 edit 的 patch）。没有就不写。 */
	details?: unknown
}

type BlockBase = {
	key: string
	contentPhase: ContentPhase
	messageId: string
}

export type UserTextBlock = BlockBase & {
	kind: 'user-text'
	data: UserTextData
}

export type ThinkingBlock = BlockBase & {
	kind: 'thinking'
	data: ThinkingData
}

export type TextBlock = BlockBase & {
	kind: 'text'
	data: TextData
}

export type ToolBlock = BlockBase & {
	kind: 'tool'
	data: ToolData
}

export type NoteBlock = BlockBase & {
	kind: 'note'
	data: NoteData
}

/**
 * Discriminated on `kind`. v1 members all carry text, but data is per-kind so
 * later tool/image/error blocks can use incompatible shapes without widening
 * every renderer to `{ text: string }`.
 */
export type BlockSnapshot = UserTextBlock | ThinkingBlock | TextBlock | ToolBlock | NoteBlock

export type MessageRole = 'user' | 'assistant'

export type MessageSnapshot = {
	id: string
	role: MessageRole
	blockKeys: readonly string[]
}

export type ConversationSnapshot = {
	revision: number
	order: readonly string[]
	byKey: Readonly<Record<string, BlockSnapshot>>
	messageOrder: readonly string[]
	messages: Readonly<Record<string, MessageSnapshot>>
	runPhase: RunPhase
}

export type CompletedPart =
	| {
			type: 'thinking' | 'text'
			text: string
			/** 在 assistant content 数组里的下标。 */
			contentIndex: number
	  }
	| {
			type: 'tool'
			contentIndex: number
			id: string
			name: string
			argumentsText: string
			resultText: string
			isError: boolean
			details?: unknown
	  }
	| {
			type: 'note'
			text: string
			/** 用 content 长度，不占用正文或工具的下标。 */
			contentIndex: number
	  }

export type CompletedMessage =
	| { role: 'user'; id: string; text: string }
	| { role: 'assistant'; id: string; parts: CompletedPart[] }

/**
 * Normalized feed the runtime understands.
 *
 * `adaptAgentSession` maps `AgentSessionEvent` onto this union, then
 * `runtime.apply`. Opened history uses `historyToMessages` and `runtime.replace`.
 */
export type BlockFeedEvent =
	| { type: 'run_start' }
	| { type: 'run_end' }
	| { type: 'run_error' }
	| { type: 'user'; messageId: string; text: string }
	| { type: 'thinking_start'; messageId: string; contentIndex: number }
	| { type: 'thinking_delta'; messageId: string; contentIndex: number; delta: string; content?: string }
	| { type: 'thinking_end'; messageId: string; contentIndex: number; content?: string }
	| { type: 'text_start'; messageId: string; contentIndex: number }
	| { type: 'text_delta'; messageId: string; contentIndex: number; delta: string; content?: string }
	| { type: 'text_end'; messageId: string; contentIndex: number; content?: string }
	| { type: 'tool_start'; messageId: string; contentIndex: number; toolCallId?: string; name?: string }
	| { type: 'tool_delta'; messageId: string; contentIndex: number; toolCallId?: string; name?: string; delta: string }
	| {
			type: 'tool_end'
			messageId: string
			contentIndex: number
			toolCallId: string
			name: string
			argumentsText: string
			/** 历史里的调用已经结束。实时的参数结束仍要等执行结果。 */
			settled?: boolean
	  }
	| { type: 'tool_run'; toolCallId: string; name?: string }
	| {
			type: 'tool_result'
			toolCallId: string
			name?: string
			resultText: string
			isError?: boolean
			done: boolean
			details?: unknown
	  }
	| { type: 'note'; messageId: string; contentIndex: number; text: string }

export type Publication = 'immediate' | 'animation-frame'

export function isRunBusy(phase: RunPhase): boolean {
	return phase === 'running' || phase === 'awaiting'
}
