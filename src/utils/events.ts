import type { DailyEvent } from '../types/game'
import { pick } from './math'

export function buildDailyEvent(day: number): DailyEvent {
  const pool: DailyEvent[] = [
    {
      title: 'Harbor Slowdown',
      detail: 'Imports face customs queue delays. Late shipments can trigger client frustration.',
      delayBoost: 0.19,
      disputeBoost: 0.03,
      demandBoost: 1,
    },
    {
      title: 'Collector Expo Week',
      detail: 'Demand jumps today. Bigger margins are possible if you deliver clean and fast.',
      delayBoost: 0,
      disputeBoost: 0,
      demandBoost: 1.12,
    },
    {
      title: 'Fraud Watch Bulletin',
      detail: 'Clients are extra strict. Disputes are more common on poor condition items.',
      delayBoost: 0.05,
      disputeBoost: 0.15,
      demandBoost: 0.97,
    },
    {
      title: 'Calm Market Day',
      detail: 'Normal operations across suppliers and couriers.',
      delayBoost: 0,
      disputeBoost: 0,
      demandBoost: 1,
    },
  ]

  if (day === 1) {
    return {
      title: 'Opening Day Spotlight',
      detail: 'Early clients are forgiving while your office is new. Build momentum.',
      delayBoost: 0,
      disputeBoost: -0.04,
      demandBoost: 1,
    }
  }

  return pick(pool)
}
