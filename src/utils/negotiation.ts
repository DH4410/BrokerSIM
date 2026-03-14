import type { CustomerPersonality, CustomerRequest } from '../types/game'
import { PERSONALITY_DIALOGUE } from '../constants/personality'
import { pick, roundToFifty } from './math'

export function openingOfferForPersonality(request: CustomerRequest): number {
  const multiplierByPersonality: Record<CustomerPersonality, number> = {
    Friendly: 0.99,
    Analytical: 0.95,
    Aggressive: 0.91,
  }
  return roundToFifty(request.maxBudget * multiplierByPersonality[request.personality])
}

export function randomDialogue(
  personality: CustomerPersonality,
  type: keyof (typeof PERSONALITY_DIALOGUE)[CustomerPersonality],
): string {
  return pick(PERSONALITY_DIALOGUE[personality][type])
}
