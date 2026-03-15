import type { ClientTicket, CustomerPersonality, CustomerRequest, DailyEvent, ItemCategory, Offer } from '../types/game'
import { ITEM_MODELS, MODEL_FINISHES, MODEL_VARIANTS } from '../constants/items'
import { SUPPLIERS } from '../constants/suppliers'
import { PERSONALITY_LINES } from '../constants/personality'
import { clamp, pick } from './math'
import { initialsFromName, personalityEmoji } from './format'

export function buildModelVariant(baseModel: string, day: number): string {
  const variant = pick(MODEL_VARIANTS)
  const finish = pick(MODEL_FINISHES)
  const serial = 100 + ((day * 37 + Math.floor(Math.random() * 900)) % 900)
  return `${baseModel} ${variant} (${finish}-${serial})`
}

export function buildScenario(
  day: number,
  supplierTrust: Record<string, number>,
  event: DailyEvent,
): { request: CustomerRequest; offers: Offer[] } {
  const categoryList = Object.keys(ITEM_MODELS) as ItemCategory[]
  const category = pick(categoryList)
  const customerName = pick(['Maya Trent', 'Leo Sterling', 'Amira Costa', 'Jonah Weiss', 'Kei Tanaka'])
  const marketScale = (1 + day * 0.05) * event.demandBoost
  const baseValue = Math.round((3000 + Math.random() * 8000) * marketScale)
  const maxBudget = Math.round(baseValue * (1.12 + Math.random() * 0.2))
  const personality = pick<CustomerPersonality>(['Analytical', 'Friendly', 'Aggressive'])

  const request: CustomerRequest = {
    customerName,
    category,
    maxBudget,
    minCondition: Math.round(72 + Math.random() * 22),
    patience: pick(['Low', 'Medium', 'High']),
    personality,
  }

  const offers: Offer[] = SUPPLIERS.map((supplier, index) => {
    const trust = supplierTrust[supplier] ?? 55
    const trustFactor = (trust - 50) / 50
    const listPrice = Math.round(baseValue * (0.76 + Math.random() * 0.24) * (1 - trustFactor * 0.05))
    const inboundShipping = Math.round(95 + Math.random() * 260)
    const inboundRisk = Number(clamp(0.04 + Math.random() * 0.17 - trustFactor * 0.03, 0.02, 0.25).toFixed(2))
    const conditionScore = Math.round(clamp(67 + Math.random() * 30 + trustFactor * 7, 60, 99))
    return {
      id: `${day}-${index + 1}`,
      supplier,
      category,
      model: buildModelVariant(pick(ITEM_MODELS[category]), day),
      listPrice,
      inboundShipping,
      inboundRisk,
      conditionScore,
      supplierTrust: trust,
    }
  })

  return { request, offers }
}

export function buildClientTickets(
  day: number,
  supplierTrust: Record<string, number>,
  event: DailyEvent,
  count = 3,
): ClientTicket[] {
  return Array.from({ length: count }, (_, index) => {
    const scenario = buildScenario(day, supplierTrust, event)
    const personality = scenario.request.personality
    return {
      id: `${day}-client-${index + 1}`,
      scenario,
      status: index === 0 ? 'active' : 'waiting',
      avatar: personalityEmoji(personality),
      initials: initialsFromName(scenario.request.customerName),
      personaLine: pick(PERSONALITY_LINES[personality]),
    }
  })
}
