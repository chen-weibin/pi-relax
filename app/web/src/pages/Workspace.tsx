import { useEffect } from 'react'
import { Sidebar } from '../components/Sidebar'
import { MainContainer } from '../components/MainContainer'
import { Extension } from '../components/Extension'
import { Setting } from '../components/Setting'
import { ResizablePanelGroup } from '../ui/ResizablePanelGroup'
import { ResizablePanel } from '../ui/ResizablePanel'
import { ResizableHandle } from '../ui/ResizableHandle'
import { usePersistedPanelLayout } from '../hooks/usePersistedPanelLayout'
import { useShallow } from 'zustand/react/shallow'
import { startSessionTransport } from '../session'
import { useCommonStore } from '../store'

/** 左侧导航栏能否拖拽改宽度。false 时锁在 SIDEBAR_WIDTH。 */
const SIDEBAR_RESIZABLE = false
const SIDEBAR_WIDTH = 250
// 库的 Panel 内层默认 overflow:auto。列变窄时 Composer 的 layout 位移会探出几像素，
// 撑出横向滚动条，中间内容跟着上下跳。滚动在各区内部，壳层只裁切。
const PANEL_CLIP = { overflow: 'hidden' } as const

const OUTER_ID = 'app-shell'
const INNER_ID = 'main-area'
const OUTER_PANELS = ['sidebar', 'main']
const INNER_PANELS = ['content', 'extension']

export function Workspace() {
	const { sidebarOpen, extensionOpen, settingOpen } = useCommonStore(
		useShallow((s) => ({
			sidebarOpen: s.sidebarOpen,
			extensionOpen: s.extensionOpen,
			settingOpen: s.settingOpen,
		})),
	)

	const outerLayout = usePersistedPanelLayout({
		groupId: OUTER_ID,
		panelIds: OUTER_PANELS,
	})
	const innerLayout = usePersistedPanelLayout({
		groupId: INNER_ID,
		panelIds: INNER_PANELS,
	})

	useEffect(() => startSessionTransport(), [])

	return (
		<div className="flex h-screen w-screen bg-app text-fg">
			<ResizablePanelGroup
				className="h-full w-full"
				disabled={!SIDEBAR_RESIZABLE}
				defaultLayout={SIDEBAR_RESIZABLE ? outerLayout.defaultLayout : undefined}
				onLayoutChanged={SIDEBAR_RESIZABLE ? outerLayout.onLayoutChanged : undefined}
			>
				{sidebarOpen && (
					<>
						<ResizablePanel
							id="sidebar"
							groupResizeBehavior="preserve-pixel-size"
							defaultSize={SIDEBAR_WIDTH}
							minSize={SIDEBAR_RESIZABLE ? 200 : SIDEBAR_WIDTH}
							maxSize={SIDEBAR_RESIZABLE ? 400 : SIDEBAR_WIDTH}
							style={PANEL_CLIP}
						>
							<Sidebar />
						</ResizablePanel>
						{SIDEBAR_RESIZABLE && <ResizableHandle />}
					</>
				)}

				<ResizablePanel id="main" minSize={630} style={PANEL_CLIP}>
					<ResizablePanelGroup
						className="h-full w-full"
						defaultLayout={innerLayout.defaultLayout}
						onLayoutChanged={innerLayout.onLayoutChanged}
					>
						<ResizablePanel id="content" minSize={320} style={PANEL_CLIP}>
							<MainContainer />
						</ResizablePanel>

						{extensionOpen && (
							<>
								<ResizableHandle />
								<ResizablePanel id="extension" groupResizeBehavior="preserve-pixel-size" defaultSize={540} minSize={300} style={PANEL_CLIP}>
									<Extension />
								</ResizablePanel>
							</>
						)}
					</ResizablePanelGroup>
				</ResizablePanel>
			</ResizablePanelGroup>

			{settingOpen && <Setting />}
		</div>
	)
}
