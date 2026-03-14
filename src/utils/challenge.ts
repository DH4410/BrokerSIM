import type { DailyChallenge, DailyChallengeType } from '../types/game'
import { asCurrency } from './format'
import { pick } from './math'

export function buildDailyChallenge(day: number): DailyChallenge {
  const challengePool: Omit<DailyChallenge, 'id' | 'progress' | 'completed'>[] = [
    {
      title: 'Cash Sprint',
      detail: `Earn ${asCurrency(5200 + day * 900)} net profit today.`,
      type: 'profit',
      target: 5200 + day * 900,
      rewardCash: 1200 + day * 140,
      rewardRep: 2,
    },
    {
      title: 'Five-Star Broker',
      detail: 'Close 2 deals with satisfaction 85+.',
      type: 'satisfaction',
      target: 2,
      rewardCash: 950 + day * 120,
      rewardRep: 4,
    },
    {
      title: 'Clean Run',
      detail: 'Deliver 2 clean deals (no damage, delay, dispute, or rejection).',
      type: 'cleanDeal',
      target: 2,
      rewardCash: 1100 + day * 110,
      rewardRep: 3,
    },
    {
      title: 'Speed Handler',
      detail: 'Complete 2 dispatches in 35s or less handling time.',
      type: 'speedRun',
      target: 2,
      rewardCash: 1000 + day * 100,
      rewardRep: 3,
    },
  ]

  const selected = pick(challengePool)
  return {
    ...selected,
    id: `day-${day}-${selected.type}-${Math.floor(Math.random() * 900) + 100}`,
    progress: 0,
    completed: false,
  }
}

export function challengeProgressText(challenge: DailyChallenge): string {
  if (challenge.type === 'profit') {
    return `${asCurrency(challenge.progress)} / ${asCurrency(challenge.target)}`
  }
  return `${challenge.progress} / ${challenge.target}`
}

export function evaluateChallengeProgress(
  challenge: DailyChallenge,
  payload: { profit: number; satisfaction: number; cleanDeal: boolean; handlingSeconds: number },
): { nextChallenge: DailyChallenge; completedNow: boolean } {
  if (challenge.completed) {
    return { nextChallenge: challenge, completedNow: false }
  }

  let gain = 0
  if (challenge.type === 'profit') {
    gain = Math.max(0, payload.profit)
  } else if (challenge.type === 'satisfaction') {
    gain = payload.satisfaction >= 85 ? 1 : 0
  } else if (challenge.type === 'cleanDeal') {
    gain = payload.cleanDeal ? 1 : 0
  } else if (challenge.type === 'speedRun') {
    gain = payload.handlingSeconds <= 35 ? 1 : 0
  }

  if (gain <= 0) {
    return { nextChallenge: challenge, completedNow: false }
  }

  const nextProgress = Math.min(challenge.target, challenge.progress + gain)
  const completedNow = nextProgress >= challenge.target
  return {
    nextChallenge: {
      ...challenge,
      progress: nextProgress,
      completed: completedNow,
    },
    completedNow,
  }
}
