import { createContext, useContext, useReducer, type ReactNode } from 'react'
import type {
  ChatMessage,
  ClientTicket,
  CustomerRequest,
  DailyChallenge,
  DailyEvent,
  DealOutcome,
  DealPhase,
  Offer,
  OfferSortKey,
  PurchasedItem,
  SortDirection,
  Summary,
  UpgradeDef,
  UpgradeId,
} from '../types/game'
import { SHIPPING_METHODS } from '../constants/shipping'
import { SUPPLIERS } from '../constants/suppliers'
import { clamp, roundToFifty } from '../utils/math'
import { asCurrency } from '../utils/format'
import { buildDailyEvent } from '../utils/events'
import { buildDailyChallenge, evaluateChallengeProgress } from '../utils/challenge'
import { buildClientTickets, buildScenario } from '../utils/scenario'
import { openingOfferForPersonality, randomDialogue } from '../utils/negotiation'
import { supplierReliabilityModifier, supplierTrustHint } from '../utils/supplier'
import { getPatienceValue } from '../utils/format'

/* ─── State ─── */

export interface GameState {
  day: number
  cash: number
  reputation: number
  dealStreak: number
  dailyEvent: DailyEvent
  dailyChallenge: DailyChallenge
  officeUpgrades: Record<UpgradeId, boolean>
  supplierTrust: Record<string, number>
  clientTickets: ClientTicket[]
  activeClientId: string
  scenario: { request: CustomerRequest; offers: Offer[] }
  selectedOfferId: string
  offerSortKey: OfferSortKey
  offerSortDirection: SortDirection
  quotePrice: number
  purchasedItem: PurchasedItem | null
  agreedPrice: number
  shippingMethodId: string
  chatLog: ChatMessage[]
  negotiationOffer: number
  negotiationOfferInput: string
  negotiationRound: number
  customerMood: number
  warehousePicked: boolean
  readyForDispatch: boolean
  handlingSeconds: number
  statusText: string
  summary: Summary | null
  history: DealOutcome[]
  dealPhase: DealPhase
}

export type GameAction =
  | { type: 'SELECT_OFFER'; offerId: string }
  | { type: 'SET_OFFER_SORT'; key: OfferSortKey }
  | { type: 'SET_QUOTE_PRICE'; price: number }
  | { type: 'SET_NEGOTIATION_INPUT'; value: string }
  | { type: 'SET_SHIPPING_METHOD'; methodId: string }
  | { type: 'BUY_OFFER' }
  | { type: 'SUBMIT_NEGOTIATION_OFFER' }
  | { type: 'WAREHOUSE_PICKED'; seconds: number }
  | { type: 'WAREHOUSE_READY'; seconds: number }
  | { type: 'COMPLETE_DISPATCH' }
  | { type: 'NEXT_CLIENT_OR_DAY' }
  | { type: 'SWITCH_CLIENT'; ticketId: string }
  | { type: 'PURCHASE_UPGRADE'; upgrade: UpgradeDef }

/* ─── Helpers ─── */

function initSupplierTrust(): Record<string, number> {
  const record: Record<string, number> = {}
  SUPPLIERS.forEach((supplier) => {
    record[supplier] = Math.round(48 + Math.random() * 18)
  })
  return record
}

function resetFlowFields(scenario: { request: CustomerRequest; offers: Offer[] }): Partial<GameState> {
  const resetOffer = roundToFifty(scenario.request.maxBudget * 0.95)
  const req = scenario.request
  return {
    scenario,
    selectedOfferId: scenario.offers[0].id,
    quotePrice: roundToFifty(scenario.request.maxBudget * 0.99),
    purchasedItem: null,
    agreedPrice: 0,
    shippingMethodId: SHIPPING_METHODS[1].id,
    chatLog: [
      { from: 'customer', text: `${randomDialogue(req.personality, 'open')} I'm looking for a ${req.category}.` },
      { from: 'customer', text: `My budget is around ${asCurrency(req.maxBudget)} and I need at least ${req.minCondition}% condition.` },
      { from: 'system', text: 'Browse SupplyNet to find a matching item, then come back to negotiate.' },
    ],
    negotiationRound: 0,
    customerMood: 72,
    negotiationOffer: resetOffer,
    negotiationOfferInput: String(resetOffer),
    warehousePicked: false,
    readyForDispatch: false,
    handlingSeconds: 0,
    summary: null,
    dealPhase: 'browsing' as DealPhase,
  }
}

export function createInitialState(): GameState {
  const supplierTrust = initSupplierTrust()
  const dailyEvent = buildDailyEvent(1)
  const dailyChallenge = buildDailyChallenge(1)
  const tickets = buildClientTickets(1, supplierTrust, dailyEvent, 3)
  const scenario = tickets[0]?.scenario ?? buildScenario(1, supplierTrust, dailyEvent)
  const resetOffer = roundToFifty(scenario.request.maxBudget * 0.95)

  const req = scenario.request

  return {
    day: 1,
    cash: 0,
    reputation: 52,
    dealStreak: 0,
    dailyEvent,
    dailyChallenge,
    officeUpgrades: { inspectionLab: false, crmSuite: false, packingBench: false },
    supplierTrust,
    clientTickets: tickets,
    activeClientId: tickets[0]?.id ?? 'ticket-1',
    scenario,
    selectedOfferId: scenario.offers[0].id,
    offerSortKey: 'landed',
    offerSortDirection: 'asc',
    quotePrice: roundToFifty(scenario.request.maxBudget * 0.99),
    purchasedItem: null,
    agreedPrice: 0,
    shippingMethodId: SHIPPING_METHODS[1].id,
    chatLog: [
      { from: 'customer', text: `${randomDialogue(req.personality, 'open')} I'm looking for a ${req.category}.` },
      { from: 'customer', text: `My budget is around ${asCurrency(req.maxBudget)} and I need at least ${req.minCondition}% condition.` },
      { from: 'system', text: 'Browse SupplyNet to find a matching item, then come back to negotiate.' },
    ],
    negotiationOffer: resetOffer,
    negotiationOfferInput: String(resetOffer),
    negotiationRound: 0,
    customerMood: 72,
    warehousePicked: false,
    readyForDispatch: false,
    handlingSeconds: 0,
    statusText: 'New client request is waiting on your desk.',
    summary: null,
    history: [],
    dealPhase: 'browsing',
  }
}

/* ─── Reducer ─── */

function getSelectedOffer(state: GameState): Offer {
  return state.scenario.offers.find((o) => o.id === state.selectedOfferId) ?? state.scenario.offers[0]
}

function getSelectedShipping(state: GameState) {
  return SHIPPING_METHODS.find((m) => m.id === state.shippingMethodId) ?? SHIPPING_METHODS[0]
}

function getMaxRounds(state: GameState): number {
  return getPatienceValue(state.scenario.request.patience) + (state.officeUpgrades.crmSuite ? 1 : 0)
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'SELECT_OFFER':
      return { ...state, selectedOfferId: action.offerId }

    case 'SET_OFFER_SORT': {
      if (action.key === state.offerSortKey) {
        return { ...state, offerSortDirection: state.offerSortDirection === 'asc' ? 'desc' : 'asc' }
      }
      const defaultDir: SortDirection = action.key === 'condition' || action.key === 'trust' ? 'desc' : 'asc'
      return { ...state, offerSortKey: action.key, offerSortDirection: defaultDir }
    }

    case 'SET_QUOTE_PRICE':
      return { ...state, quotePrice: action.price }

    case 'SET_NEGOTIATION_INPUT':
      return { ...state, negotiationOfferInput: action.value }

    case 'SET_SHIPPING_METHOD':
      return { ...state, shippingMethodId: action.methodId }

    case 'BUY_OFFER': {
      const offer = getSelectedOffer(state)
      const inboundTotal = offer.listPrice + offer.inboundShipping
      const purchased: PurchasedItem = { offer, inboundTotal }
      const newCash = state.cash - inboundTotal

      // Open negotiation
      const personality = state.scenario.request.personality
      const openingOffer = openingOfferForPersonality(state.scenario.request)
      const sourceTrust = purchased.offer.supplierTrust
      const trustMoodBoost = sourceTrust >= 78 ? 6 : sourceTrust <= 40 ? -8 : 0
      const initialMood = clamp((state.officeUpgrades.crmSuite ? 78 : 68) + trustMoodBoost, 5, 98)

      return {
        ...state,
        cash: newCash,
        purchasedItem: purchased,
        dealPhase: 'negotiating',
        negotiationRound: 0,
        customerMood: initialMood,
        negotiationOffer: openingOffer,
        negotiationOfferInput: String(openingOffer),
        quotePrice: openingOffer,
        agreedPrice: 0,
        chatLog: [
          { from: 'system', text: 'Rule: You are the seller. Send your asking price.' },
          { from: 'system', text: `Supplier signal: ${purchased.offer.supplier} trust ${purchased.offer.supplierTrust}/100 (${supplierTrustHint(sourceTrust)}).` },
          { from: 'customer', text: `${randomDialogue(personality, 'open')} I am interested in ${purchased.offer.model}.` },
          { from: 'customer', text: `My budget cap is ${asCurrency(state.scenario.request.maxBudget)}. Opening offer: ${asCurrency(openingOffer)}.` },
        ],
        statusText: newCash < 0
          ? 'Purchase used supplier credit. Try to close this deal with profit.'
          : 'Inventory secured. Open chat and negotiate with the client.',
      }
    }

    case 'SUBMIT_NEGOTIATION_OFFER': {
      if (!state.purchasedItem) return state

      const parsedInput = Number(state.negotiationOfferInput)
      const fallbackOffer = Number.isFinite(parsedInput) ? parsedInput : state.negotiationOffer
      const playerOffer = roundToFifty(clamp(fallbackOffer, 500, state.scenario.request.maxBudget * 1.6))

      const currentRound = state.negotiationRound + 1
      const personalityBase: Record<string, number> = { Friendly: 0.98, Analytical: 0.94, Aggressive: 0.9 }
      const targetPrice = state.scenario.request.maxBudget * (personalityBase[state.scenario.request.personality] ?? 0.95)

      const priceGap = Math.max(0, playerOffer - state.scenario.request.maxBudget)
      const moodPenalty = Math.round(priceGap / 300)
      const moodAfterOffer = clamp(state.customerMood - moodPenalty + (state.officeUpgrades.crmSuite ? 2 : 0), 5, 98)

      const maxRounds = getMaxRounds(state)
      const newChatLog: ChatMessage[] = [
        ...state.chatLog,
        { from: 'you', text: `My asking price is ${asCurrency(playerOffer)}.` },
      ]

      // Acceptance
      if (playerOffer <= state.scenario.request.maxBudget && playerOffer <= targetPrice + moodAfterOffer * 9) {
        return {
          ...state,
          agreedPrice: playerOffer,
          quotePrice: playerOffer,
          negotiationOffer: playerOffer,
          negotiationOfferInput: String(playerOffer),
          customerMood: moodAfterOffer,
          dealPhase: 'warehousing',
          chatLog: [
            ...newChatLog,
            { from: 'customer', text: `${randomDialogue(state.scenario.request.personality, 'accept')} ${asCurrency(playerOffer)} works.` },
          ],
          statusText: 'Offer accepted. Proceed to warehouse operations.',
        }
      }

      // Rejection
      if (currentRound >= maxRounds || moodAfterOffer <= 18) {
        const liquidationValue = Math.round(state.purchasedItem.inboundTotal * 0.84)
        const loss = liquidationValue - state.purchasedItem.inboundTotal

        const rejectionOutcome: DealOutcome = {
          day: state.day,
          customer: state.scenario.request.customerName,
          itemLabel: `${state.purchasedItem.offer.category} - ${state.purchasedItem.offer.model}`,
          profit: loss,
          satisfaction: 6,
          damaged: false,
          rejected: true,
          delayed: false,
          disputed: false,
        }

        const { nextChallenge, completedNow } = evaluateChallengeProgress(state.dailyChallenge, {
          profit: loss, satisfaction: 6, cleanDeal: false, handlingSeconds: 0,
        })

        let challengeMsg = ''
        let cashBonus = 0
        let repBonus = 0
        if (completedNow) {
          challengeMsg = ` Challenge complete: ${nextChallenge.title} (+${asCurrency(nextChallenge.rewardCash)}, +${nextChallenge.rewardRep} rep).`
          cashBonus = nextChallenge.rewardCash
          repBonus = nextChallenge.rewardRep
        }

        return {
          ...state,
          cash: state.cash + liquidationValue + cashBonus,
          reputation: clamp(state.reputation - 5 + repBonus, 0, 100),
          dealStreak: 0,
          customerMood: moodAfterOffer,
          negotiationOffer: playerOffer,
          negotiationOfferInput: String(playerOffer),
          negotiationRound: currentRound,
          dailyChallenge: nextChallenge,
          dealPhase: 'completed',
          chatLog: [
            ...newChatLog,
            { from: 'customer', text: randomDialogue(state.scenario.request.personality, 'reject') },
          ],
          summary: {
            saleValue: liquidationValue,
            outboundCost: 0,
            profit: loss,
            streakBonus: 0,
            bonusCash: 0,
            satisfaction: 6,
            damaged: false,
            rejected: true,
            handlingSeconds: 0,
            methodName: 'No shipment',
            delayed: false,
            disputed: false,
            disputePenalty: 0,
            agreedPrice: 0,
            eventTitle: state.dailyEvent.title,
          },
          history: [rejectionOutcome, ...state.history].slice(0, 10),
          statusText: `Negotiation failed. Inventory was liquidated below market.${challengeMsg}`,
        }
      }

      // Counter-offer
      const counter = clamp(
        roundToFifty(targetPrice + Math.max(0, playerOffer - targetPrice) * 0.32 + (60 - moodAfterOffer) * 8),
        roundToFifty(targetPrice * 0.9),
        state.scenario.request.maxBudget,
      )

      return {
        ...state,
        negotiationRound: currentRound,
        customerMood: moodAfterOffer,
        negotiationOffer: counter,
        negotiationOfferInput: String(counter),
        quotePrice: counter,
        chatLog: [
          ...newChatLog,
          { from: 'customer', text: `${randomDialogue(state.scenario.request.personality, 'counter')} Counter-offer: ${asCurrency(counter)}.` },
          { from: 'system', text: `${maxRounds - currentRound} rounds left before the client exits.` },
        ],
        statusText: 'Customer countered. Push margin carefully to avoid rejection.',
      }
    }

    case 'WAREHOUSE_PICKED':
      return { ...state, warehousePicked: true, handlingSeconds: action.seconds }

    case 'WAREHOUSE_READY':
      return { ...state, readyForDispatch: true, handlingSeconds: action.seconds }

    case 'COMPLETE_DISPATCH': {
      if (!state.purchasedItem) return state

      const customer = state.scenario.request
      const selectedShipping = getSelectedShipping(state)
      const effectivePrice = state.agreedPrice || state.quotePrice
      const streakBonusRate = Math.min(state.dealStreak * 0.03, 0.18)

      const handlingPenaltyBase = state.handlingSeconds > 70 ? 0.18 : state.handlingSeconds > 45 ? 0.1 : 0.04
      const handlingPenalty = state.officeUpgrades.packingBench ? handlingPenaltyBase * 0.72 : handlingPenaltyBase
      const inspectionReduction = state.officeUpgrades.inspectionLab ? 0.08 : 0
      const packingReduction = state.officeUpgrades.packingBench ? 0.05 : 0
      const trustModifier = supplierReliabilityModifier(state.purchasedItem.offer.supplierTrust)

      const totalDamageRisk = clamp(
        state.purchasedItem.offer.inboundRisk + selectedShipping.damageRisk + handlingPenalty + trustModifier - inspectionReduction - packingReduction,
        0, 0.95,
      )

      const damaged = Math.random() < totalDamageRisk
      const delayChance = clamp(
        0.06 + selectedShipping.transitDays * 0.04 + state.dailyEvent.delayBoost + Math.max(0, trustModifier * 0.45) - state.reputation / 900,
        0, 0.75,
      )
      const delayed = Math.random() < delayChance

      const rejected = effectivePrice > customer.maxBudget * 1.26 || state.purchasedItem.offer.conditionScore < customer.minCondition - 14
      const streakBonusValue = rejected ? 0 : Math.round(effectivePrice * streakBonusRate)
      const baseSale = rejected ? 0 : Math.round(effectivePrice * (damaged ? 0.82 : 1)) + streakBonusValue

      const disputeChance = clamp(
        (damaged ? 0.19 : 0.05) +
          (effectivePrice > customer.maxBudget ? 0.12 : 0) +
          (delayed ? 0.12 : 0) +
          trustModifier * 0.6 +
          state.dailyEvent.disputeBoost -
          (state.officeUpgrades.inspectionLab ? 0.08 : 0),
        0, 0.92,
      )
      const disputed = !rejected && Math.random() < disputeChance
      const disputePenalty = disputed ? Math.round(baseSale * 0.18) : 0

      const saleValue = Math.max(0, baseSale - disputePenalty)
      const profit = saleValue - state.purchasedItem.inboundTotal - selectedShipping.cost

      let satisfaction = 92
      if (effectivePrice > customer.maxBudget) {
        satisfaction -= ((effectivePrice - customer.maxBudget) / customer.maxBudget) * 80
      } else {
        satisfaction += 6
      }
      satisfaction -= selectedShipping.transitDays * 3.8
      satisfaction -= state.handlingSeconds > 60 ? 14 : state.handlingSeconds > 40 ? 7 : 0
      satisfaction -= damaged ? 30 : 0
      satisfaction -= delayed ? 18 : 0
      satisfaction -= disputed ? 16 : 0
      satisfaction -= state.purchasedItem.offer.conditionScore < customer.minCondition ? 18 : 0
      if (rejected) satisfaction = 8
      const finalSatisfaction = clamp(Math.round(satisfaction), 0, 100)

      const cleanDeal = !rejected && !damaged && !delayed && !disputed && profit > 0
      const nextStreak = cleanDeal ? state.dealStreak + 1 : 0
      const bonusCash = cleanDeal && finalSatisfaction >= 88 && Math.random() < 0.34
        ? 450 + Math.round(Math.random() * 950) : 0

      const supplier = state.purchasedItem.offer.supplier
      const repDelta = rejected ? -7 : Math.round((finalSatisfaction - 58) / 15)
      const trustDelta = rejected ? -7 : disputed || damaged ? -4 : delayed ? -2 : finalSatisfaction >= 82 ? 3 : 1

      const outcome: DealOutcome = {
        day: state.day,
        customer: customer.customerName,
        itemLabel: `${state.purchasedItem.offer.category} - ${state.purchasedItem.offer.model}`,
        profit,
        satisfaction: finalSatisfaction,
        damaged, rejected, delayed, disputed,
      }

      const { nextChallenge, completedNow } = evaluateChallengeProgress(state.dailyChallenge, {
        profit, satisfaction: finalSatisfaction, cleanDeal, handlingSeconds: state.handlingSeconds,
      })

      let challengeMsg = ''
      let challengeCash = 0
      let challengeRep = 0
      if (completedNow) {
        challengeMsg = ` ${nextChallenge.title} (+${asCurrency(nextChallenge.rewardCash)}, +${nextChallenge.rewardRep} rep).`
        challengeCash = nextChallenge.rewardCash
        challengeRep = nextChallenge.rewardRep
      }

      return {
        ...state,
        cash: state.cash - selectedShipping.cost + saleValue + bonusCash + challengeCash,
        reputation: clamp(state.reputation + repDelta + challengeRep, 0, 100),
        dealStreak: nextStreak,
        supplierTrust: {
          ...state.supplierTrust,
          [supplier]: clamp((state.supplierTrust[supplier] ?? 55) + trustDelta, 20, 98),
        },
        dailyChallenge: nextChallenge,
        history: [outcome, ...state.history].slice(0, 10),
        summary: {
          saleValue, outboundCost: selectedShipping.cost, profit, streakBonus: streakBonusValue,
          bonusCash, satisfaction: finalSatisfaction, damaged, rejected, handlingSeconds: state.handlingSeconds,
          methodName: selectedShipping.name, delayed, disputed, disputePenalty,
          agreedPrice: effectivePrice, eventTitle: state.dailyEvent.title,
        },
        dealPhase: 'completed',
        statusText: `Delivery cycle completed. ${supplier} trust ${trustDelta >= 0 ? '+' : ''}${trustDelta} (${supplierTrustHint(state.purchasedItem.offer.supplierTrust)}). Streak ${nextStreak > 0 ? `x${nextStreak}` : 'reset'}.${bonusCash > 0 ? ` Surprise tip +${asCurrency(bonusCash)}.` : ''}${challengeMsg}`,
      }
    }

    case 'SWITCH_CLIENT': {
      if (state.dealPhase !== 'browsing' || state.purchasedItem) {
        return { ...state, statusText: 'Finish current order before switching clients.' }
      }

      const target = state.clientTickets.find((t) => t.id === action.ticketId)
      if (!target || target.status === 'closed') return state

      const nextTickets = state.clientTickets.map((t) => {
        if (t.id === action.ticketId) return { ...t, status: 'active' as const }
        if (t.status === 'active') return { ...t, status: 'waiting' as const }
        return t
      })

      return {
        ...state,
        clientTickets: nextTickets,
        activeClientId: action.ticketId,
        ...resetFlowFields(target.scenario),
        statusText: `${target.scenario.request.customerName} moved to active desk slot.`,
      }
    }

    case 'NEXT_CLIENT_OR_DAY': {
      const closedTickets = state.clientTickets.map((t) =>
        t.id === state.activeClientId ? { ...t, status: 'closed' as const } : t,
      )

      const nextWaiting = closedTickets.find((t) => t.status === 'waiting')
      if (nextWaiting) {
        const nextTickets = closedTickets.map((t) =>
          t.id === nextWaiting.id ? { ...t, status: 'active' as const } : t,
        )
        return {
          ...state,
          clientTickets: nextTickets,
          activeClientId: nextWaiting.id,
          ...resetFlowFields(nextWaiting.scenario),
          statusText: `${nextWaiting.avatar} ${nextWaiting.scenario.request.customerName} is now at your desk.`,
        }
      }

      const nextDay = state.day + 1
      const nextEvent = buildDailyEvent(nextDay)
      const nextChallenge = buildDailyChallenge(nextDay)
      const nextTickets = buildClientTickets(nextDay, state.supplierTrust, nextEvent, 3)

      return {
        ...state,
        day: nextDay,
        dailyEvent: nextEvent,
        dailyChallenge: nextChallenge,
        clientTickets: nextTickets,
        activeClientId: nextTickets[0].id,
        ...resetFlowFields(nextTickets[0].scenario),
        statusText: `Day ${nextDay} started with ${nextTickets.length} clients waiting.`,
      }
    }

    case 'PURCHASE_UPGRADE': {
      const upgrade = action.upgrade
      if (state.officeUpgrades[upgrade.id]) {
        return { ...state, statusText: `${upgrade.name} is already installed.` }
      }
      if (state.cash < upgrade.cost) {
        return { ...state, statusText: `Not enough cash for ${upgrade.name}.` }
      }
      return {
        ...state,
        cash: state.cash - upgrade.cost,
        officeUpgrades: { ...state.officeUpgrades, [upgrade.id]: true },
        statusText: `${upgrade.name} installed in office.`,
      }
    }

    default:
      return state
  }
}

/* ─── Context ─── */

const GameStateContext = createContext<GameState | null>(null)
const GameDispatchContext = createContext<React.Dispatch<GameAction> | null>(null)

export function GameStateProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, null, createInitialState)
  return (
    <GameStateContext.Provider value={state}>
      <GameDispatchContext.Provider value={dispatch}>
        {children}
      </GameDispatchContext.Provider>
    </GameStateContext.Provider>
  )
}

export function useGameState(): GameState {
  const ctx = useContext(GameStateContext)
  if (!ctx) throw new Error('useGameState must be used within GameStateProvider')
  return ctx
}

export function useGameDispatch(): React.Dispatch<GameAction> {
  const ctx = useContext(GameDispatchContext)
  if (!ctx) throw new Error('useGameDispatch must be used within GameStateProvider')
  return ctx
}
