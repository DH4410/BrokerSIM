import type { ReactNode } from 'react'
import type { WindowState } from '../../types/window'
import { useWindowDispatch, useWindowManager } from '../../context/WindowManagerContext'
import { useWindowDrag } from '../../hooks/useWindowDrag'
import { useWindowResize } from '../../hooks/useWindowResize'
import styles from './AppWindow.module.css'

const RESIZE_DIRS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const

export function AppWindow({ win, children }: { win: WindowState; children: ReactNode }) {
  const { activeWindowId } = useWindowManager()
  const dispatch = useWindowDispatch()
  const isActive = activeWindowId === win.id
  const drag = useWindowDrag(win.id, win.isMaximized)
  const resize = useWindowResize(win.id, win.position, win.size, win.minSize)

  if (win.isMinimized) return null

  const className = [
    styles.appWindow,
    isActive ? styles.active : '',
    win.isMaximized ? styles.maximized : '',
  ].filter(Boolean).join(' ')

  return (
    <div
      data-window={win.id}
      className={className}
      style={{
        left: win.position.x,
        top: win.position.y,
        width: win.size.width,
        height: win.size.height,
        zIndex: win.zIndex,
      }}
      onPointerDown={() => {
        if (!isActive) dispatch({ type: 'FOCUS_WINDOW', windowId: win.id })
      }}
    >
      {/* Title bar */}
      <div
        className={styles.titleBar}
        onPointerDown={drag.onPointerDown}
        onPointerMove={drag.onPointerMove}
        onPointerUp={drag.onPointerUp}
        onDoubleClick={drag.onDoubleClick}
      >
        <span className={styles.titleIcon}>{win.icon}</span>
        <span className={styles.titleText}>{win.title}</span>
        <div className={styles.windowControls} data-window-control>
          <button onClick={() => dispatch({ type: 'MINIMIZE_WINDOW', windowId: win.id })} title="Minimize">
            &#x2013;
          </button>
          <button
            onClick={() => dispatch({ type: 'MAXIMIZE_WINDOW', windowId: win.id })}
            title={win.isMaximized ? 'Restore' : 'Maximize'}
          >
            {win.isMaximized ? '\u29C9' : '\u25A1'}
          </button>
          <button
            className={styles.closeBtn}
            onClick={() => dispatch({ type: 'CLOSE_WINDOW', windowId: win.id })}
            title="Close"
          >
            &#x2715;
          </button>
        </div>
      </div>

      {/* Body */}
      <div className={styles.windowBody}>{children}</div>

      {/* Resize handles */}
      {!win.isMaximized &&
        RESIZE_DIRS.map((dir) => (
          <div
            key={dir}
            className={styles.resizeHandle}
            data-resize={dir}
            onPointerDown={resize.onPointerDown}
            onPointerMove={resize.onPointerMove}
            onPointerUp={resize.onPointerUp}
          />
        ))}
    </div>
  )
}
