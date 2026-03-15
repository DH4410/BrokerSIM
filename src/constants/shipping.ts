import type { ShippingMethod } from '../types/game'

export const SHIPPING_METHODS: ShippingMethod[] = [
  { id: 'economy', name: 'Economy Freight', transitDays: 5, cost: 130, damageRisk: 0.14 },
  { id: 'insured', name: 'Insured Priority', transitDays: 3, cost: 260, damageRisk: 0.07 },
  { id: 'whiteglove', name: 'White-Glove Courier', transitDays: 1, cost: 420, damageRisk: 0.03 },
]
