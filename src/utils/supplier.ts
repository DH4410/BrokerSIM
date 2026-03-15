import { clamp } from './math'

export function supplierReliabilityModifier(trust: number): number {
  return clamp((58 - trust) / 330, -0.08, 0.14)
}

export function supplierTrustHint(trust: number): string {
  if (trust >= 80) return 'Elite reliability'
  if (trust >= 65) return 'Stable partner'
  if (trust >= 50) return 'Mixed reliability'
  if (trust >= 35) return 'High variance'
  return 'Volatile supplier'
}
