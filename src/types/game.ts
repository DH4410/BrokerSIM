export type ItemCategory = 'Luxury Watch' | 'Fine Jewelry' | 'Rare Sneakers' | 'Designer Handbag'
export type CustomerPersonality = 'Analytical' | 'Friendly' | 'Aggressive'
export type UpgradeId = 'inspectionLab' | 'crmSuite' | 'packingBench'
export type DealPhase = 'browsing' | 'negotiating' | 'warehousing' | 'completed'
export type DailyChallengeType = 'profit' | 'satisfaction' | 'cleanDeal' | 'speedRun'
export type OfferSortKey = 'landed' | 'listPrice' | 'condition' | 'risk' | 'trust'
export type SortDirection = 'asc' | 'desc'

export interface DailyChallenge {
  id: string
  title: string
  detail: string
  type: DailyChallengeType
  target: number
  progress: number
  rewardCash: number
  rewardRep: number
  completed: boolean
}

export interface Offer {
  id: string
  supplier: string
  category: ItemCategory
  model: string
  listPrice: number
  inboundShipping: number
  inboundRisk: number
  conditionScore: number
  supplierTrust: number
}

export interface CustomerRequest {
  customerName: string
  category: ItemCategory
  maxBudget: number
  minCondition: number
  patience: 'Low' | 'Medium' | 'High'
  personality: CustomerPersonality
}

export interface ShippingMethod {
  id: string
  name: string
  transitDays: number
  cost: number
  damageRisk: number
}

export interface PurchasedItem {
  offer: Offer
  inboundTotal: number
}

export interface DailyEvent {
  title: string
  detail: string
  delayBoost: number
  disputeBoost: number
  demandBoost: number
}

export interface DealOutcome {
  day: number
  customer: string
  itemLabel: string
  profit: number
  satisfaction: number
  damaged: boolean
  rejected: boolean
  delayed: boolean
  disputed: boolean
}

export interface Summary {
  saleValue: number
  outboundCost: number
  profit: number
  streakBonus: number
  bonusCash: number
  satisfaction: number
  damaged: boolean
  rejected: boolean
  handlingSeconds: number
  methodName: string
  delayed: boolean
  disputed: boolean
  disputePenalty: number
  agreedPrice: number
  eventTitle: string
}

export interface ChatMessage {
  from: 'customer' | 'you' | 'system'
  text: string
}

export interface UpgradeDef {
  id: UpgradeId
  name: string
  cost: number
  detail: string
}

export interface ClientTicket {
  id: string
  scenario: {
    request: CustomerRequest
    offers: Offer[]
  }
  status: 'active' | 'waiting' | 'closed'
  avatar: string
  initials: string
  personaLine: string
}
