import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import type { AppId } from '../types/window'

export interface Notification {
  id: string
  appId: AppId
  title: string
  message: string
  timestamp: number
}

interface NotificationContextValue {
  notifications: Notification[]
  badgeCounts: Record<string, number>
  addNotification: (appId: AppId, title: string, message: string) => void
  clearBadge: (appId: AppId) => void
  dismissNotification: (id: string) => void
}

const NotificationContext = createContext<NotificationContextValue | null>(null)

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [badgeCounts, setBadgeCounts] = useState<Record<string, number>>({})
  const idCounter = useRef(0)

  const addNotification = useCallback((appId: AppId, title: string, message: string) => {
    const id = `notif-${++idCounter.current}`
    const notif: Notification = { id, appId, title, message, timestamp: Date.now() }
    setNotifications((prev) => [notif, ...prev].slice(0, 20))
    setBadgeCounts((prev) => ({ ...prev, [appId]: (prev[appId] ?? 0) + 1 }))

    // Auto-dismiss after 4s
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id))
    }, 4000)
  }, [])

  const clearBadge = useCallback((appId: AppId) => {
    setBadgeCounts((prev) => ({ ...prev, [appId]: 0 }))
  }, [])

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }, [])

  return (
    <NotificationContext.Provider value={{ notifications, badgeCounts, addNotification, clearBadge, dismissNotification }}>
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext)
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider')
  return ctx
}
