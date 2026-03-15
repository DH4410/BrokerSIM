import { createContext, useContext, useReducer, type ReactNode } from 'react'
import type { WindowAction, WindowManagerState, WindowState } from '../types/window'
import { APP_REGISTRY } from '../constants/apps'

const TASKBAR_HEIGHT = 48

function getViewport() {
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280
  const h = typeof window !== 'undefined' ? window.innerHeight : 720
  return { w, h: h - TASKBAR_HEIGHT }
}

/** Clamp position so the entire window stays fully on-screen above the taskbar */
function clampPosition(pos: { x: number; y: number }, size: { width: number; height: number }) {
  const v = getViewport()
  return {
    x: Math.max(0, Math.min(pos.x, v.w - size.width)),
    y: Math.max(0, Math.min(pos.y, v.h - size.height)),
  }
}

function windowReducer(state: WindowManagerState, action: WindowAction): WindowManagerState {
  switch (action.type) {
    case 'OPEN_WINDOW': {
      const def = APP_REGISTRY[action.appId]
      if (!def) return state
      const openMaximized = action.appId === 'warehouse'

      // If single-instance and already open, focus it
      if (!def.allowMultiple) {
        const existing = state.windows.find((w) => w.appId === action.appId)
        if (existing) {
          const nextZ = state.topZIndex + 1
          const v = getViewport()
          return {
            ...state,
            topZIndex: nextZ,
            activeWindowId: existing.id,
            windows: state.windows.map((w) =>
              w.id === existing.id
                ? {
                    ...w,
                    zIndex: nextZ,
                    isMinimized: false,
                    isMaximized: openMaximized ? true : w.isMaximized,
                    preMaximizeRect: openMaximized
                      ? w.preMaximizeRect ?? {
                          x: w.position.x,
                          y: w.position.y,
                          width: w.size.width,
                          height: w.size.height,
                        }
                      : w.preMaximizeRect,
                    position: openMaximized ? { x: 0, y: 0 } : w.position,
                    size: openMaximized ? { width: v.w, height: v.h } : w.size,
                  }
                : w,
            ),
          }
        }
      }

      const nextZ = state.topZIndex + 1
      const cascade = state.windows.length * 30

      const v = getViewport()
      const newWindow: WindowState = {
        id: `${action.appId}-${Date.now()}`,
        appId: action.appId,
        title: def.title,
        icon: def.icon,
        position: openMaximized
          ? { x: 0, y: 0 }
          : clampPosition(
              { x: cascade + 60, y: cascade + 30 },
              def.defaultSize,
            ),
        size: openMaximized ? { width: v.w, height: v.h } : { ...def.defaultSize },
        minSize: { ...def.minSize },
        zIndex: nextZ,
        isMinimized: false,
        isMaximized: openMaximized,
        preMaximizeRect: openMaximized
          ? {
              x: cascade + 60,
              y: cascade + 30,
              width: def.defaultSize.width,
              height: def.defaultSize.height,
            }
          : null,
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
          w.id === action.windowId
            ? { ...w, zIndex: nextZ, isMinimized: false, position: clampPosition(w.position, w.size) }
            : w,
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
      const v = getViewport()
      return {
        ...state,
        windows: state.windows.map((w) => {
          if (w.id !== action.windowId) return w
          if (w.isMaximized) {
            // Restore — clamp in case viewport shrank
            const restoreSize = w.preMaximizeRect
              ? { width: w.preMaximizeRect.width, height: w.preMaximizeRect.height }
              : w.size
            const restorePos = w.preMaximizeRect
              ? { x: w.preMaximizeRect.x, y: w.preMaximizeRect.y }
              : w.position
            return {
              ...w,
              isMaximized: false,
              position: clampPosition(restorePos, restoreSize),
              size: restoreSize,
              preMaximizeRect: null,
            }
          }
          return {
            ...w,
            isMaximized: true,
            preMaximizeRect: { x: w.position.x, y: w.position.y, width: w.size.width, height: w.size.height },
            position: { x: 0, y: 0 },
            size: { width: v.w, height: v.h },
          }
        }),
      }
    }

    case 'RESTORE_WINDOW':
      return {
        ...state,
        windows: state.windows.map((w) => {
          if (w.id !== action.windowId) return w
          const restoreSize = w.preMaximizeRect
            ? { width: w.preMaximizeRect.width, height: w.preMaximizeRect.height }
            : w.size
          const restorePos = w.preMaximizeRect
            ? { x: w.preMaximizeRect.x, y: w.preMaximizeRect.y }
            : w.position
          return {
            ...w,
            isMinimized: false,
            isMaximized: false,
            position: clampPosition(restorePos, restoreSize),
            size: restoreSize,
            preMaximizeRect: null,
          }
        }),
      }

    case 'MOVE_WINDOW': {
      const targetWin = state.windows.find((w) => w.id === action.windowId)
      const winSize = targetWin?.size ?? { width: 400, height: 300 }
      const clamped = clampPosition(action.position, winSize)

      return {
        ...state,
        windows: state.windows.map((w) =>
          w.id === action.windowId ? { ...w, position: clamped, isMaximized: false, preMaximizeRect: null } : w,
        ),
      }
    }

    case 'RESIZE_WINDOW':
      return {
        ...state,
        windows: state.windows.map((w) => {
          if (w.id !== action.windowId) return w
          const newSize = {
            width: Math.max(w.minSize.width, action.size.width),
            height: Math.max(w.minSize.height, action.size.height),
          }
          const newPos = clampPosition(action.position ?? w.position, newSize)
          return { ...w, size: newSize, position: newPos }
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
