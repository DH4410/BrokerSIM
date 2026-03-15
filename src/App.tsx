import { GameStateProvider } from './context/GameStateContext'
import { WindowManagerProvider } from './context/WindowManagerContext'
import { NotificationProvider } from './context/NotificationContext'
import { Desktop } from './components/desktop/Desktop'

function App() {
  return (
    <GameStateProvider>
      <WindowManagerProvider>
        <NotificationProvider>
          <Desktop />
        </NotificationProvider>
      </WindowManagerProvider>
    </GameStateProvider>
  )
}

export default App
