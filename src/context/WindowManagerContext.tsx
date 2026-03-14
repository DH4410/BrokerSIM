import { createContext, useContext, useReducer, type ReactNode } from 'react'
import type { WindowAction, WindowManagerState, WindowState } from '../types/window'
import { APP_REGISTRY } from '../constants/apps'

const TASKBAR_HEIGHT = 48

function windowReducer(state: WindowManagerState, action: WindowAction): WindowManagerState {
  switch (action.type) {
    case 'OPEN_WINDOW': {
      const def = APP_REGISTRY[action.appId]
      if (!def) return state

      // If single-instance and already open, focus it
      if (!def.allowMultiple) {
        const existing = state.windows.find((w) => w.appId === action.appId)
        if (existing) {
          const nextZ = state.topZIndex + 1
          return {
            ...state,
            topZIndex: nextZ,
            activeWindowId: existing.id,
            windows: state.windows.map((w) =>
              w.id === existing.id ? { ...w, zIndex: nextZ, isMinimized: false } : w,
            ),
          }
        }
      }

      const nextZ = state.topZIndex + 1
      const cascade = state.windows.length * 30
      const viewW = typeof window !== 'undefined' ? window.innerWidth : 1280
      const viewH = typeof window !== 'undefined' ? window.innerHeight : 720

      // Clamp so the window stays fully visible (at least title bar + some body)
      const maxX = Math.max(0, viewW - def.defaultSize.width - 20)
      const maxY = Math.max(0, viewH - def.defaultSize.height - TASKBAR_HEIGHT - 20)
      const rawX = cascade + 60
      const rawY = cascade + 30

      const newWindow: WindowState = {
        id: `${action.appId}-${Date.now()}`,
        appId: action.appId,
        title: def.title,
        icon: def.icon,
        position: {
          x: Math.max(0, Math.min(rawX, maxX)),
          y: Math.max(0, Math.min(rawY, maxY)),
        },
        size: { ...def.defaultSize },
        minSize: { ...def.minSize },
        zIndex: nextZ,
        isMinimized: false,
        isMaximized: false,
        preMaximizeRect: null,
      }

      return {
        ...state,
        windows: [...state.windows, newWindow],
        topZIndex: nextZ,
        activeWindowId: newWindow.id,
      }
    }

    case 'CLOSE_WINDOW': {
      const remaining = state.windows.filter((w) => w.id !== action.windowId)
      let nextActive = state.activeWindowId === action.windowId ? null : state.activeWindowId
      if (!nextActive && remaining.length > 0) {
        nextActive = remaining.reduce((a, b) => (a.zIndex > b.zIndex ? a : b)).id
      }
      return { ...state, windows: remaining, activeWindowId: nextActive }
    }

    case 'FOCUS_WINDOW': {
      const nextZ = state.topZIndex + 1
      return {
        ...state,
        topZIndex: nextZ,
        activeWindowId: action.windowId,
        windows: state.windows.map((w) =>
          w.id === action.windowId ? { ...w, zIndex: nextZ, isMinimized: false } : w,
        ),
      }
    }

    case 'MINIMIZE_WINDOW': {
      const remaining = state.windows.filter((w) => w.id !== action.windowId && !w.isMinimized)
      const nextActive = remaining.length > 0
        ? remaining.reduce((a, b) => (a.zIndex > b.zIndex ? a : b)).id
        : null
      return {
        ...state,
        activeWindowId: state.activeWindowId === action.windowId ? nextActive : state.activeWindowId,
        windows: state.windows.map((w) =>
          w.id === action.windowId ? { ...w, isMinimized: true } : w,
        ),
      }
    }

    case 'MAXIMIZE_WINDOW': {
      const viewW = typeof window !== 'undefined' ? window.innerWidth : 1280
      const viewH = typeof window !== 'undefined' ? window.innerHeight - TASKBAR_HEIGHT : 672
      return {
        ...state,
        windows: state.windows.map((w) => {
          if (w.id !== action.windowId) return w
          if (w.isMaximized) {
            // Restore
            return {
              ...w,
              isMaximized: false,
              position: w.preMaximizeRect ? { x: w.preMaximizeRect.x, y: w.preMaximizeRect.y } : w.position,
              size: w.preMaximizeRect ? { width: w.preMaximizeRect.width, height: w.preMaximizeRect.height } : w.size,
              preMaximizeRect: null,
            }
          }
          return {
            ...w,
            isMaximized: true,
            preMaximizeRect: { x: w.position.x, y: w.position.y, width: w.size.width, height: w.size.height },
            position: { x: 0, y: 0 },
            size: { width: viewW, height: viewH },
          }
        }),
      }
    }

    case 'RESTORE_WINDOW':
      return {
        ...state,
        windows: state.windows.map((w) => {
          if (w.id !== action.windowId) return w
          return {
            ...w,
            isMinimized: false,
            isMaximized: false,
            position: w.preMaximizeRect ? { x: w.preMaximizeRect.x, y: w.preMaximizeRect.y } : w.position,
            size: w.preMaximizeRect ? { width: w.preMaximizeRect.width, height: w.preMaximizeRect.height } : w.size,
            preMaximizeRect: null,
          }
        }),
      }

    case 'MOVE_WINDOW': {
      const viewW = typeof window !== 'undefined' ? window.innerWidth : 1280
      const viewH = typeof window !== 'undefined' ? window.innerHeight : 720
      const targetWin = state.windows.find((w) => w.id === action.windowId)
      const winW = targetWin?.size.width ?? 400

      // Keep at least 100px of width visible horizontally, and title bar visible vertically
      const clampedX = Math.max(-(winW - 100), Math.min(action.position.x, viewW - 100))
      const clampedY = Math.max(0, Math.min(action.position.y, viewH - TASKBAR_HEIGHT - 40))

      return {
        ...state,
        windows: state.windows.map((w) =>
          w.id === action.windowId ? { ...w, position: { x: clampedX, y: clampedY }, isMaximized: false, preMaximizeRect: null } : w,
        ),
      }
    }

    case 'RESIZE_WINDOW':
      return {
        ...state,
        windows: state.windows.map((w) => {
          if (w.id !== action.windowId) return w
          return {
            ...w,
            size: {
              width: Math.max(w.minSize.width, action.size.width),
              height: Math.max(w.minSize.height, action.size.height),
            },
            ...(action.position ? { position: action.position } : {}),
          }
        }),
      }

    default:
      return state
  }
}

const initialState: WindowManagerState = {
  windows: [],
  topZIndex: 100,
  activeWindowId: null,
}

const WindowManagerContext = createContext<WindowManagerState | null>(null)
const WindowDispatchContext = createContext<React.Dispatch<WindowAction> | null>(null)

export function WindowManagerProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(windowReducer, initialState)
  return (
    <WindowManagerContext.Provider value={state}>
      <WindowDispatchContext.Provider value={dispatch}>
        {children}
      </WindowDispatchContext.Provider>
    </WindowManagerContext.Provider>
  )
}

export function useWindowManager(): WindowManagerState {
  const ctx = useContext(WindowManagerContext)
  if (!ctx) throw new Error('useWindowManager must be used within WindowManagerProvider')
  return ctx
}

export function useWindowDispatch(): React.Dispatch<WindowAction> {
  const ctx = useContext(WindowDispatchContext)
  if (!ctx) throw new Error('useWindowDispatch must be used within WindowManagerProvider')
  return ctx
}
