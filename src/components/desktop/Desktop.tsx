import { useEffect, useRef } from 'react'
import { APP_REGISTRY } from '../../constants/apps'
import { useWindowDispatch, useWindowManager } from '../../context/WindowManagerContext'
import { useNotifications } from '../../context/NotificationContext'
import { useGameState } from '../../context/GameStateContext'
import { asCurrency } from '../../utils/format'
import { AppWindow } from '../window/AppWindow'
import type { AppId } from '../../types/window'
import type { DealPhase } from '../../types/game'
import styles from './Desktop.module.css'

import { Brostangram } from '../../apps/brostangram/Brostangram'
import { SupplyNet } from '../../apps/supplynet/SupplyNet'
import { WarehouseApp } from '../../apps/warehouse/WarehouseApp'
import { BrokerProfile } from '../../apps/broker-profile/BrokerProfile'
import { DealLog } from '../../apps/deal-log/DealLog'
import { DailyNews } from '../../apps/daily-news/DailyNews'
import { Calculator } from '../../apps/calculator/Calculator'
import { Notepad } from '../../apps/notepad/Notepad'

const APP_COMPONENTS: Record<AppId, React.FC> = {
  brostangram: Brostangram,
  supplynet: SupplyNet,
  warehouse: WarehouseApp,
  'broker-profile': BrokerProfile,
  'deal-log': DealLog,
  'daily-news': DailyNews,
  calculator: Calculator,
  notepad: Notepad,
}

const DESKTOP_APPS: AppId[] = [
  'brostangram',
  'supplynet',
  'warehouse',
  'broker-profile',
  'deal-log',
  'daily-news',
  'calculator',
  'notepad',
]

export function Desktop() {
  const wmState = useWindowManager()
  const wmDispatch = useWindowDispatch()
  const { notifications, badgeCounts, addNotification } = useNotifications()
  const game = useGameState()
  const prevPhase = useRef<DealPhase>(game.dealPhase)

  // Tutorial: only the very first client gets auto-open behavior
  // Stays true through the entire first deal lifecycle, then turns off
  const isTutorial = useRef(game.history.length === 0 && game.day === 1)

  // Tutorial: auto-open Brostangram on first load so player sees the client request
  const didTutorialStart = useRef(false)
  useEffect(() => {
    if (isTutorial.current && !didTutorialStart.current) {
      didTutorialStart.current = true
      wmDispatch({ type: 'OPEN_WINDOW', appId: 'brostangram' })
      addNotification('brostangram', 'Welcome!', 'Your first client is waiting. Read their request, then open SupplyNet to find an item.')
    }
  }, [wmDispatch, addNotification])

  // Phase transition notifications (+ auto-open only during tutorial)
  useEffect(() => {
    const prev = prevPhase.current
    const curr = game.dealPhase
    prevPhase.current = curr

    if (prev === curr) return

    if (curr === 'negotiating') {
      if (isTutorial.current) {
        wmDispatch({ type: 'OPEN_WINDOW', appId: 'brostangram' })
        addNotification('brostangram', 'Tutorial', 'Item acquired! Set your asking price and send an offer.')
      } else {
        addNotification('brostangram', 'New Chat', 'Client wants to negotiate.')
      }
    }

    if (curr === 'warehousing') {
      if (isTutorial.current) {
        wmDispatch({ type: 'OPEN_WINDOW', appId: 'warehouse' })
        addNotification('warehouse', 'Tutorial', 'Deal agreed! Pick up the package with WASD and bring it to the dispatch pad.')
      } else {
        addNotification('warehouse', 'Package Ready', 'Proceed to warehouse for dispatch.')
      }
    }

    if (curr === 'completed') {
      if (isTutorial.current) {
        addNotification('brostangram', 'Tutorial', 'First deal done! Check results in the chat, then click Next Client.')
        isTutorial.current = false
      } else {
        addNotification('brostangram', 'Deal Outcome', 'Check chat for results.')
      }
      addNotification('deal-log', 'Deal Completed', 'New deal recorded in Deal Log.')
    }
  }, [game.dealPhase, wmDispatch, addNotification])

  // Notify on new day
  const prevDay = useRef(game.day)
  useEffect(() => {
    if (game.day !== prevDay.current) {
      prevDay.current = game.day
      addNotification('daily-news', `Day ${game.day}`, 'New market event and clients.')
      addNotification('brostangram', 'New Clients', `${game.clientTickets.filter((t) => t.status !== 'closed').length} clients waiting.`)
    }
  }, [game.day, game.clientTickets, addNotification])

  const openApp = (appId: AppId) => {
    wmDispatch({ type: 'OPEN_WINDOW', appId })
  }

  const handleTaskbarClick = (windowId: string, isMinimized: boolean, isActive: boolean) => {
    if (isMinimized) {
      wmDispatch({ type: 'FOCUS_WINDOW', windowId })
    } else if (isActive) {
      wmDispatch({ type: 'MINIMIZE_WINDOW', windowId })
    } else {
      wmDispatch({ type: 'FOCUS_WINDOW', windowId })
    }
  }

  return (
    <div className={styles.desktop}>
      {/* Desktop icons */}
      <div className={styles.iconGrid}>
        {DESKTOP_APPS.map((appId) => {
          const def = APP_REGISTRY[appId]
          const badge = badgeCounts[appId] ?? 0
          return (
            <button
              key={appId}
              className={styles.desktopIcon}
              onClick={() => openApp(appId)}
            >
              <span style={{ position: 'relative' }}>
                {def.icon}
                {badge > 0 && <span className={styles.badge}>{badge}</span>}
              </span>
              <span>{def.title}</span>
            </button>
          )
        })}
      </div>

      {/* Window layer */}
      <div className={styles.windowLayer}>
        {wmState.windows.map((win) => {
          const AppComp = APP_COMPONENTS[win.appId]
          return (
            <AppWindow key={win.id} win={win}>
              <AppComp />
            </AppWindow>
          )
        })}
      </div>

      {/* Notification toasts */}
      <div className={styles.toastContainer}>
        {notifications.map((n) => (
          <div
            key={n.id}
            className={styles.toast}
            onClick={() => openApp(n.appId)}
          >
            <span>{APP_REGISTRY[n.appId]?.icon ?? '🔔'}</span>
            <div>
              <strong>{n.title}</strong>
              <br />
              {n.message}
            </div>
          </div>
        ))}
      </div>

      {/* Taskbar */}
      <div className={styles.taskbar}>
        <button className={styles.startBtn}>BrokerOS</button>

        <div className={styles.taskbarApps}>
          {wmState.windows.map((win) => {
            const isActive = wmState.activeWindowId === win.id
            const badge = badgeCounts[win.appId] ?? 0
            const cls = [
              styles.taskbarItem,
              isActive && !win.isMinimized ? styles.active : '',
              win.isMinimized ? styles.minimized : '',
            ].filter(Boolean).join(' ')

            return (
              <button
                key={win.id}
                className={cls}
                onClick={() => handleTaskbarClick(win.id, win.isMinimized, isActive)}
              >
                <span>{win.icon}</span>
                {win.title}
                {badge > 0 && <span className={styles.taskbarBadge}>{badge}</span>}
              </button>
            )
          })}
        </div>

        <div className={styles.systemTray}>
          <span>D<span className={styles.trayValue}>{game.day}</span></span>
          <span>$<span className={styles.trayValue}>{asCurrency(game.cash).slice(1)}</span></span>
          <span>R<span className={styles.trayValue}>{game.reputation}</span></span>
          {game.dealStreak > 0 && (
            <span>S<span className={styles.trayValue}>x{game.dealStreak}</span></span>
          )}
        </div>
      </div>
    </div>
  )
}
