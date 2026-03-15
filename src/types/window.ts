export type AppId =
  | 'brostangram'
  | 'supplynet'
  | 'warehouse'
  | 'broker-profile'
  | 'deal-log'
  | 'daily-news'
  | 'calculator'
  | 'notepad'

export interface WindowState {
  id: string
  appId: AppId
  title: string
  icon: string
  position: { x: number; y: number }
  size: { width: number; height: number }
  minSize: { width: number; height: number }
  zIndex: number
  isMinimized: boolean
  isMaximized: boolean
  preMaximizeRect: { x: number; y: number; width: number; height: number } | null
}

export interface WindowManagerState {
  windows: WindowState[]
  topZIndex: number
  activeWindowId: string | null
}

export type WindowAction =
  | { type: 'OPEN_WINDOW'; appId: AppId }
  | { type: 'CLOSE_WINDOW'; windowId: string }
  | { type: 'FOCUS_WINDOW'; windowId: string }
  | { type: 'MINIMIZE_WINDOW'; windowId: string }
  | { type: 'MAXIMIZE_WINDOW'; windowId: string }
  | { type: 'RESTORE_WINDOW'; windowId: string }
  | { type: 'MOVE_WINDOW'; windowId: string; position: { x: number; y: number } }
  | { type: 'RESIZE_WINDOW'; windowId: string; size: { width: number; height: number }; position?: { x: number; y: number } }
