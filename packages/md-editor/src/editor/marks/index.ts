import { background_color, type BackgroundColorMarkJson } from './backgroundColor.ts'
import { code, type CodeMarkJson } from './code.ts'
import { em, type EmMarkJson } from './em.ts'
import { link, type LinkMarkJson } from './link.ts'
import { source_marker } from './sourceMarker.ts'
import { strike, type StrikeMarkJson } from './strike.ts'
import { strong, type StrongMarkJson } from './strong.ts'
import { text_color, type TextColorMarkJson } from './textColor.ts'

export const marks = {
	link,
	em,
	strong,
	strike,
	text_color,
	background_color,
	code,
	source_marker,
}

export type MarkJson =
	| LinkMarkJson
	| EmMarkJson
	| StrongMarkJson
	| StrikeMarkJson
	| TextColorMarkJson
	| BackgroundColorMarkJson
	| CodeMarkJson
