import { useCallback, useRef } from 'react'
import { useWindowDispatch } from '../context/WindowManagerContext'

type Direction = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

interface StartState {
  dir: Direction
  startX: number
  startY: number
  origX: number
  origY: number
  origW: number
  origH: number
}

export function useWindowResize(
  windowId: string,
  position: { x: number; y: number },
  size: { width: number; height: number },
  minSize: { width: number; height: number },
) {
  const dispatch = useWindowDispatch()
  const start = useRef<StartState | null>(null)

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      const dir = (e.target as HTMLElement).dataset.resize as Direction | undefined
      if (!dir) return

      start.current = {
        dir,
        startX: e.clientX,
        startY: e.clientY,
        origX: position.x,
        origY: position.y,
        origW: size.width,
        origH: size.height,
      }
      ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    },
    [position, size],
  )

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const s = start.current
      if (!s) return

      const dx = e.clientX - s.startX
      const dy = e.clientY - s.startY

      let newW = s.origW
      let newH = s.origH
      let newX = s.origX
      let newY = s.origY

      if (s.dir.includes('e')) newW = Math.max(minSize.width, s.origW + dx)
      if (s.dir.includes('s')) newH = Math.max(minSize.height, s.origH + dy)
      if (s.dir.includes('w')) {
        newW = Math.max(minSize.width, s.origW - dx)
        newX = s.origX + (s.origW - newW)
      }
      if (s.dir.includes('n')) {
        newH = Math.max(minSize.height, s.origH - dy)
        newY = s.origY + (s.origH - newH)
      }

      dispatch({
        type: 'RESIZE_WINDOW',
        windowId,
        size: { width: newW, height: newH },
        position: { x: newX, y: newY },
      })
    },
    [dispatch, windowId, minSize],
  )

  const onPointerUp = useCallback(() => {
    start.current = null
  }, [])

  return { onPointerDown, onPointerMove, onPointerUp }
}
