import type { CustomerPersonality } from '../types/game'

export const PERSONALITY_LINES: Record<CustomerPersonality, string[]> = {
  Friendly: ['Likes warm communication', 'Easygoing but budget-aware', 'Wants smooth service'],
  Analytical: ['Compares every detail', 'Focuses on value and proof', 'Counts risk and delivery time'],
  Aggressive: ['Pushes hard on price', 'Low patience for delays', 'Quick to walk away'],
}

export const PERSONALITY_DIALOGUE: Record<
  CustomerPersonality,
  {
    open: string[]
    counter: string[]
    accept: string[]
    reject: string[]
  }
> = {
  Friendly: {
    open: ['Hey! I have been hunting this item all week.', 'Great to connect, I heard you close clean deals.'],
    counter: ['Could you meet me a bit lower?', 'We are close, trim it a little and we can shake on it.'],
    accept: ['Perfect, that works for me.', 'Nice, deal confirmed.'],
    reject: ['I cannot stretch that far today.', 'I will pass this round, thank you.'],
  },
  Analytical: {
    open: ['I am comparing three brokers right now.', 'I need a strict value-for-money decision.'],
    counter: ['Your number is above my target range.', 'Recalculate and send a tighter figure.'],
    accept: ['Numbers check out. Approved.', 'That price is efficient. Proceed.'],
    reject: ['This no longer meets my price model.', 'Risk-to-price ratio is off. I am out.'],
  },
  Aggressive: {
    open: ['Give me your best number fast.', 'No fluff. Price and speed only.'],
    counter: ['Too high. Drop it now.', 'That is not competitive, hit me with a better price.'],
    accept: ['Fine. Lock it in.', 'Good. Send it and do not be late.'],
    reject: ['No deal.', 'I am done. Find another buyer.'],
  },
}
