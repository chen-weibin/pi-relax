import { createElement, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type UIEvent } from 'react'
import { Command } from 'cmdk'
import classNames from 'classnames'
import {
	autoUpdate,
	flip,
	FloatingPortal,
	offset,
	shift,
	useClick,
	useDismiss,
	useFloating,
	useInteractions,
	useRole,
	type Placement,
} from '@floating-ui/react'
import type { MdEditorTheme } from '../theme.ts'

export interface SelectOption<V = string> {
	value: V
	label: string
	disabled?: boolean
}

export interface SelectLoadOptionsParams {
	query: string
	offset: number
	limit: number
}

export interface SelectLoadOptionsResult<V> {
	items: SelectOption<V>[]
	hasMore: boolean
}

export type SelectDropdownWidth = 'trigger' | number

export interface SelectProps<V> {
	value?: V
	defaultValue?: V
	onChange?: (value: V) => void
	placeholder?: string
	disabled?: boolean
	className?: string
	options?: SelectOption<V>[]
	loadOptions?: (params: SelectLoadOptionsParams) => Promise<SelectLoadOptionsResult<V>>
	pageSize?: number
	searchable?: boolean
	debounceMs?: number
	placement?: Placement
	dropdownWidth?: SelectDropdownWidth
	theme?: MdEditorTheme
	ariaLabel?: string
}

function ChevronIcon() {
	return createElement(
		'svg',
		{ viewBox: '0 0 12 12', 'aria-hidden': true },
		createElement('path', {
			d: 'M4.5 2.5 8 6 4.5 9.5',
			fill: 'none',
			stroke: 'currentColor',
			strokeWidth: 1.5,
			strokeLinecap: 'round',
			strokeLinejoin: 'round',
		}),
	)
}

function CheckIcon() {
	return createElement(
		'svg',
		{ viewBox: '0 0 12 12', 'aria-hidden': true },
		createElement('path', {
			d: 'M2.5 6.2 4.8 8.5 9.5 3.5',
			fill: 'none',
			stroke: 'currentColor',
			strokeWidth: 1.5,
			strokeLinecap: 'round',
			strokeLinejoin: 'round',
		}),
	)
}

function themeFromNode(node: HTMLElement | null): MdEditorTheme {
	return node?.closest('[data-theme]')?.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

export function Select<V = string>({
	value,
	defaultValue,
	onChange,
	placeholder = '选择...',
	disabled,
	className,
	options,
	loadOptions,
	pageSize = 20,
	searchable = false,
	debounceMs = 200,
	placement = 'bottom-start',
	dropdownWidth = 'trigger',
	theme,
	ariaLabel,
}: SelectProps<V>) {
	const isControlled = value !== undefined
	const [internal, setInternal] = useState<V | undefined>(defaultValue)
	const current = isControlled ? value : internal
	const [open, setOpen] = useState(false)
	const [items, setItems] = useState<SelectOption<V>[]>(options ?? [])
	const [query, setQuery] = useState('')
	const [debouncedQuery, setDebouncedQuery] = useState('')
	const [offsetValue, setOffsetValue] = useState(0)
	const [hasMore, setHasMore] = useState(true)
	const [loading, setLoading] = useState(false)
	const [triggerWidth, setTriggerWidth] = useState(0)
	const [hoveredValue, setHoveredValue] = useState<V | null>(null)
	const triggerRef = useRef<HTMLButtonElement>(null)

	const { context, floatingStyles, refs } = useFloating({
		open,
		onOpenChange: setOpen,
		placement,
		middleware: [offset(6), flip(), shift({ padding: 4 })],
		whileElementsMounted: autoUpdate,
	})
	const click = useClick(context)
	const dismiss = useDismiss(context, { outsidePress: true, escapeKey: true })
	const roleProps = useRole(context, { role: 'listbox' })
	const { getReferenceProps, getFloatingProps } = useInteractions([click, dismiss, roleProps])

	const setReference = useCallback(
		(node: HTMLButtonElement | null) => {
			refs.setReference(node)
			triggerRef.current = node
		},
		[refs],
	)
	const setFloating = useCallback(
		(node: HTMLElement | null) => {
			refs.setFloating(node)
		},
		[refs],
	)

	const isLazy = !!loadOptions
	const loadPage = useCallback(
		async (nextOffset: number, q: string, reset: boolean) => {
			if (!loadOptions) return
			setLoading(true)
			try {
				const res = await loadOptions({ query: q, offset: nextOffset, limit: pageSize })
				setItems((prev) => (reset ? res.items : [...prev, ...res.items]))
				setHasMore(res.hasMore)
				setOffsetValue(nextOffset + res.items.length)
			} finally {
				setLoading(false)
			}
		},
		[loadOptions, pageSize],
	)

	useEffect(() => {
		const timer = setTimeout(() => setDebouncedQuery(query), debounceMs)
		return () => clearTimeout(timer)
	}, [query, debounceMs])

	useLayoutEffect(() => {
		if (!open) return
		const width = triggerRef.current?.offsetWidth
		if (width) setTriggerWidth(width)
	}, [open])

	useEffect(() => {
		if (!options || isLazy) return
		setItems(options)
	}, [options, isLazy])

	useEffect(() => {
		if (!open) return
		if (options) {
			setItems(options)
			return
		}
		setQuery('')
		setDebouncedQuery('')
		setOffsetValue(0)
		setHasMore(true)
		void loadPage(0, '', true)
	}, [open, options, loadPage])

	useEffect(() => {
		if (!open || !isLazy) return
		void loadPage(0, debouncedQuery, true)
	}, [debouncedQuery, open, isLazy, loadPage])

	const selectedOption = useMemo(() => items.find((item) => item.value === current), [items, current])
	const displayItems = useMemo(() => {
		if (isLazy || !searchable) return items
		const q = query.trim().toLowerCase()
		if (!q) return items
		return items.filter((item) => item.label.toLowerCase().includes(q))
	}, [items, isLazy, searchable, query])

	const handleSelect = (item: SelectOption<V>) => {
		if (item.disabled) return
		if (!isControlled) setInternal(item.value)
		onChange?.(item.value)
		setHoveredValue(null)
		setOpen(false)
	}

	const handleScroll = (event: UIEvent<HTMLDivElement>) => {
		if (!isLazy || loading || !hasMore) return
		const el = event.currentTarget
		if (el.scrollTop + el.clientHeight >= el.scrollHeight - 8) void loadPage(offsetValue, debouncedQuery, false)
	}

	const triggerLabel = selectedOption?.label ?? placeholder
	const shell = triggerRef.current?.closest('[data-theme]')
	const portalRoot = shell instanceof HTMLElement ? shell : null
	const resolvedTheme = theme ?? themeFromNode(triggerRef.current)
	const floatingWidth = dropdownWidth === 'trigger' ? triggerWidth || undefined : dropdownWidth

	const trigger = createElement(
		'button',
		{
			...getReferenceProps({
				className: classNames('mded-select', !selectedOption && 'mded-select-placeholder', className),
			}),
			ref: setReference,
			type: 'button',
			disabled,
			'aria-label': ariaLabel,
			'data-state': open ? 'open' : 'closed',
		},
		createElement('span', { className: 'mded-select-label' }, triggerLabel),
		createElement('span', { className: 'mded-select-chevron' }, createElement(ChevronIcon)),
	)

	const list = createElement(
		'div',
		{ className: 'mded-select-list', onScroll: handleScroll },
		createElement(
			Command.List,
			null,
			displayItems.length === 0 ? createElement('div', { className: 'mded-select-empty' }, '暂无结果') : null,
			createElement(
				'div',
				{ className: 'mded-select-items' },
				displayItems.map((item) => {
					const isSelected = item.value === current
					const isHovered = item.value === hoveredValue
					return createElement(
						Command.Item,
						{
							key: String(item.value),
							value: String(item.value),
							disabled: item.disabled,
							onSelect: () => handleSelect(item),
							onPointerEnter: () => setHoveredValue(item.value),
							onPointerLeave: () => setHoveredValue(null),
							className: classNames('mded-select-item', isSelected && 'is-selected', !isSelected && isHovered && 'is-hovered'),
						},
						createElement('span', { className: 'mded-select-label' }, item.label),
						isSelected ? createElement('span', { className: 'mded-select-check' }, createElement(CheckIcon)) : null,
					)
				}),
			),
			loading ? createElement('div', { className: 'mded-select-empty' }, '加载中...') : null,
			!loading && isLazy && !hasMore && items.length > 0
				? createElement('div', { className: 'mded-select-empty' }, '没有更多了')
				: null,
		),
	)

	const content = createElement(
		'div',
		{
			...getFloatingProps({
				className: 'mded-select-popover',
				onMouseDown: (event: MouseEvent) => event.preventDefault(),
			}),
			ref: setFloating,
			style: { ...floatingStyles, width: floatingWidth },
			'data-theme': portalRoot && !theme ? undefined : resolvedTheme,
		},
		createElement(
			Command,
			{ shouldFilter: false, disablePointerSelection: true, className: 'mded-select-command' },
			searchable
				? createElement('input', {
						className: 'mded-select-search',
						placeholder: '搜索...',
						value: query,
						onChange: (event: { currentTarget: { value: string } }) => setQuery(event.currentTarget.value),
					})
				: null,
			searchable ? createElement('div', { className: 'mded-select-rule' }) : null,
			list,
		),
	)

	return createElement(
		'div',
		{ className: 'mded-select-root' },
		trigger,
		open ? createElement(FloatingPortal, portalRoot ? { root: portalRoot } : {}, content) : null,
	)
}
