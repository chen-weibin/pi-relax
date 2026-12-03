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
						>
							<Sidebar />
						</ResizablePanel>
						{SIDEBAR_RESIZABLE && <ResizableHandle />}
					</>
				)}

				<ResizablePanel id="main" minSize={630}>
					<ResizablePanelGroup
						className="h-full w-full"
						defaultLayout={innerLayout.defaultLayout}
						onLayoutChanged={innerLayout.onLayoutChanged}
					>
						<ResizablePanel id="content" minSize={320}>
							<MainContainer />
						</ResizablePanel>

						{extensionOpen && (
							<>
								<ResizableHandle />
								<ResizablePanel id="extension" groupResizeBehavior="preserve-pixel-size" defaultSize={540} minSize={300}>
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
