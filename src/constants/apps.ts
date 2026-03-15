import type { AppId } from '../types/window'

export interface AppDef {
  title: string
  icon: string
  defaultSize: { width: number; height: number }
  minSize: { width: number; height: number }
  allowMultiple: boolean
}

export const APP_REGISTRY: Record<AppId, AppDef> = {
  brostangram: {
    title: 'Brostangram',
    icon: '💬',
    defaultSize: { width: 780, height: 560 },
    minSize: { width: 500, height: 400 },
    allowMultiple: false,
  },
  supplynet: {
    title: 'SupplyNet',
    icon: '🏪',
    defaultSize: { width: 820, height: 520 },
    minSize: { width: 600, height: 380 },
    allowMultiple: false,
  },
  warehouse: {
    title: 'Warehouse',
    icon: '📦',
    defaultSize: { width: 1280, height: 760 },
    minSize: { width: 640, height: 480 },
    allowMultiple: false,
  },
  'broker-profile': {
    title: 'Profile',
    icon: '👤',
    defaultSize: { width: 480, height: 520 },
    minSize: { width: 360, height: 400 },
    allowMultiple: false,
  },
  'deal-log': {
    title: 'Deal Log',
    icon: '📊',
    defaultSize: { width: 600, height: 450 },
    minSize: { width: 400, height: 300 },
    allowMultiple: false,
  },
  'daily-news': {
    title: 'Daily News',
    icon: '📰',
    defaultSize: { width: 440, height: 380 },
    minSize: { width: 340, height: 280 },
    allowMultiple: false,
  },
  calculator: {
    title: 'Calculator',
    icon: '🧮',
    defaultSize: { width: 320, height: 440 },
    minSize: { width: 280, height: 380 },
    allowMultiple: false,
  },
  notepad: {
    title: 'Notepad',
    icon: '📝',
    defaultSize: { width: 420, height: 380 },
    minSize: { width: 300, height: 260 },
    allowMultiple: true,
  },
}
