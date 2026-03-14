import { useCallback, useRef } from 'react'
import { useWindowDispatch } from '../context/WindowManagerContext'

export function useWindowDrag(windowId: string, isMaximized: boolean) {
  const dispatch = useWindowDispatch()
  const dragging = useRef(false)
  const offset = useRef({ x: 0, y: 0 })

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (isMaximized) return
      if ((e.target as HTMLElement).closest('[data-window-control]')) return

      dragging.current = true
      const el = (e.target as HTMLElement).closest('[data-window]') as HTMLElement | null
      if (!el) return

      const rect = el.getBoundingClientRect()
      offset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top }
      ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    },
    [isMaximized],
  )

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragging.current) return
      const x = Math.max(-200, e.clientX - offset.current.x)
      const y = Math.max(0, e.clientY - offset.current.y)
      dispatch({ type: 'MOVE_WINDOW', windowId, position: { x, y } })
    },
    [dispatch, windowId],
  )

  const onPointerUp = useCallback(() => {
    dragging.current = false
  }, [])

  const onDoubleClick = useCallback(() => {
    dispatch({ type: 'MAXIMIZE_WINDOW', windowId })
  }, [dispatch, windowId])

  return { onPointerDown, onPointerMove, onPointerUp, onDoubleClick }
}
