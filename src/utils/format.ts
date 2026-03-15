import type { CustomerPersonality, CustomerRequest } from '../types/game'

export function asCurrency(value: number): string {
  return `$${value.toLocaleString('en-US')}`
}

export function initialsFromName(name: string): string {
  const parts = name.split(' ').filter(Boolean)
  if (parts.length === 0) return 'NA'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export function personalityEmoji(personality: CustomerPersonality): string {
  if (personality === 'Friendly') return '😊'
  if (personality === 'Analytical') return '🧠'
  return '⚡'
}

export function getPatienceValue(patience: CustomerRequest['patience']): number {
  if (patience === 'Low') return 2
  if (patience === 'Medium') return 3
  return 4
}
