import type { CustomerPersonality, CustomerRequest } from '../types/game'
import { PERSONALITY_DIALOGUE, CHAT_REPLIES, BETWEEN_ROUND_FLAVOR } from '../constants/personality'
import { asCurrency } from './format'
import { clamp, pick, roundToFifty } from './math'

type ChatIntent =
  | 'greeting'
  | 'joke'
  | 'compliment'
  | 'plead'
  | 'rush'
  | 'question'
  | 'discount'
  | 'meetMiddle'
  | 'shipping'
  | 'trust'
  | 'walkAway'
  | 'threat'
  | 'random'

export interface NegotiationChatContext {
  personality: CustomerPersonality
  playerMessage: string
  customerMood: number
  currentCounter: number
  maxBudget: number
  round: number
  maxRounds: number
}

export interface NegotiationChatOutcome {
  replies: string[]
  moodDelta: number
  leverageDelta: number
  suggestedCounter: number | null
  analysis: 'good' | 'neutral' | 'bad'
  analysisText: string
}

const FUNNY_PUNCHLINES: Record<CustomerPersonality, string[]> = {
  Friendly: [
    'My wallet just opened a support ticket.',
    'I am trying to be an adult about this and failing gracefully.',
    'I can hear my budgeting app screaming from another room.',
    'If this closes fast I will name my next plant after you.',
    'This negotiation has more plot twists than my last relationship.',
    'I am one espresso away from buying this emotionally.',
  ],
  Analytical: [
    'My spreadsheet just highlighted this conversation in yellow for dramatic tension.',
    'I would trust vibes more if vibes came with a confidence interval.',
    'Current state: statistically intrigued, financially defensive.',
    'I ran the numbers twice and my calculator still looked disappointed.',
    'This deal has excellent narrative momentum but suboptimal variance.',
    'My risk model asked me if this was a social experiment.',
  ],
  Aggressive: [
    'My patience is on low battery and the charger is a lower price.',
    'I haggle with vending machines. You are not special.',
    'I have seen snails close deals faster than this.',
    'I came for business and got a podcast episode.',
    'If this drags longer I invoice for emotional labor.',
    'I am speedrunning this negotiation, keep up.',
  ],
}

const CHAT_PATTERN_BY_INTENT: Array<{ intent: ChatIntent; pattern: RegExp }> = [
  { intent: 'greeting', pattern: /^(hi|hey|hello|yo|sup|what'?s up|howdy|greetings)\b/i },
  { intent: 'joke', pattern: /\b(lol|lmao|haha|joke|funny|rofl|dead|dying|comedy|meme)\b/i },
  { intent: 'compliment', pattern: /\b(nice|awesome|great|cool|amazing|love|best|legend|goat|fire|elite)\b/i },
  { intent: 'plead', pattern: /\b(please|pleas|beg|mercy|help me|come on|cmon|i need|desperate)\b/i },
  { intent: 'rush', pattern: /\b(hurry|fast|quick|rush|asap|now|speed|urgent|today)\b/i },
  { intent: 'discount', pattern: /\b(discount|cheaper|lower|drop|cut|price break|deal|best price)\b/i },
  { intent: 'meetMiddle', pattern: /\b(meet (me )?half|middle|split|fair number|in between)\b/i },
  { intent: 'shipping', pattern: /\b(ship|shipping|deliver|delivery|overnight|courier|tracking)\b/i },
  { intent: 'trust', pattern: /\b(proof|condition|guarantee|warranty|authentic|invoice|receipt|verified)\b/i },
  { intent: 'walkAway', pattern: /\b(walk away|walk|pass|another broker|other broker|skip|no deal)\b/i },
  { intent: 'threat', pattern: /\b(bad review|blast|expose|report|scam|ripoff|blocked|block you)\b/i },
]

const FOLLOW_UP_BY_PERSONALITY: Record<CustomerPersonality, Record<Exclude<ChatIntent, 'random'>, string[]>> = {
  Friendly: {
    greeting: [
      'Okay, your tone is 10/10. Negotiation chemistry matters.',
      'Love a polite opener. My wallet still has boundaries though.',
    ],
    joke: [
      'You are funny. I am emotionally softer now, financially still unstable.',
      'Comedy bonus unlocked. Price still needs to make sense.',
    ],
    compliment: [
      'Flattery detected and appreciated.',
      'You are sweet, but my budget app is still screaming.',
    ],
    plead: [
      'I am not made of stone, just made of spreadsheets and snacks.',
      'Okay wow, that guilt trip was premium quality.',
    ],
    rush: [
      'I can move quick if the number feels fair.',
      'Fast deal energy is good. Stress energy is less good.',
    ],
    question: [
      'Happy to answer, then we close this clean.',
      'Good question. Also yes, I overthink purchases for sport.',
    ],
    discount: [
      'I can bend a little if this closes today.',
      'I am open to a tiny haircut, not a full buzzcut.',
    ],
    meetMiddle: [
      'Middle sounds civilized. I support civilized.',
      'Meet halfway and we can both pretend we won.',
    ],
    shipping: [
      'Fast and safe shipping buys you extra trust points with me.',
      'If it arrives clean and quick, I am easier on price.',
    ],
    trust: [
      'Receipts and proof make me much easier to work with.',
      'Show me confidence and condition details, and I can move.',
    ],
    walkAway: [
      'Noooo do not walk, I just made tea for this negotiation.',
      'Let us not break up over a few dollars.',
    ],
    threat: [
      'Yikes. Threat mode is not the vibe I was hoping for.',
      'I negotiate better with jokes than threats, just saying.',
    ],
  },
  Analytical: {
    greeting: [
      'Acknowledged. Efficient opening.',
      'Pleasantries complete. We may now optimize.',
    ],
    joke: [
      'Humor accepted. Negotiation continues.',
      'That joke increased rapport metrics by a measurable amount.',
    ],
    compliment: [
      'Compliment logged. Price sensitivity unchanged.',
      'Positive social signal received. Proceeding with caution.',
    ],
    plead: [
      'Emotional leverage detected. Mild effect.',
      'Appeal recognized. Converting emotion into numbers.',
    ],
    rush: [
      'Urgency is noted but does not override math.',
      'I can move quickly once variables align.',
    ],
    question: [
      'Question quality is acceptable. Response latency remains low.',
      'I enjoy precise questions. It lowers noise in the process.',
    ],
    discount: [
      'Discount requests are valid when supported by rationale.',
      'Present a structured argument and I can adjust.',
    ],
    meetMiddle: [
      'A midpoint proposal is rational and often efficient.',
      'Compromise can reduce total negotiation friction.',
    ],
    shipping: [
      'Shipping speed and reliability materially affect value.',
      'Delivery certainty can justify a tighter range.',
    ],
    trust: [
      'Proof and condition data reduce perceived risk.',
      'Documentation meaningfully improves your negotiating position.',
    ],
    walkAway: [
      'Walk-away posture increases failure probability for both sides.',
      'If you have alternatives, quantify them and we can recalibrate.',
    ],
    threat: [
      'Threat language reduces cooperative outcomes.',
      'Hostile framing is inefficient. Recommend de-escalation.',
    ],
  },
  Aggressive: {
    greeting: [
      'Cool greeting. Now hit me with a number that does not waste my time.',
      'Hello received. Business mode still ON.',
    ],
    joke: [
      'You get one joke. Do not get addicted.',
      'That was decent. Still waiting on a serious price.',
    ],
    compliment: [
      'Compliments are cute. Discounts are cuter.',
      'Appreciate it. Lower your ask anyway.',
    ],
    plead: [
      'Begging makes me powerful. Dangerous strategy.',
      'You are dramatic. I respect dramatic, not bad pricing.',
    ],
    rush: [
      'Finally. Someone speaking my language.',
      'Yes. Fast. Aggressive. Efficient.',
    ],
    question: [
      'Questions are fine if they end in a lower price.',
      'Ask quick. Decide quicker.',
    ],
    discount: [
      'Now we are talking. I like discount vocabulary.',
      'Say lower one more time and I might smile.',
    ],
    meetMiddle: [
      'Middle is acceptable if we stop dragging this out.',
      'Halfway works. Ego preserved on both sides.',
    ],
    shipping: [
      'Fast shipping matters. Delays are disrespectful.',
      'Ship on time and I stop yelling. Maybe.',
    ],
    trust: [
      'Proof talks. Excuses walk.',
      'Give me hard proof and I move faster.',
    ],
    walkAway: [
      'Walk if you want. I have options too.',
      'You threaten to walk, I threaten to not care.',
    ],
    threat: [
      'Threats are loud. Numbers are louder.',
      'Hostility tax applied. Do better.',
    ],
  },
}

function detectIntents(msg: string): ChatIntent[] {
  const intents = CHAT_PATTERN_BY_INTENT
    .filter(({ pattern }) => pattern.test(msg))
    .map(({ intent }) => intent)

  if (/\?$|^(why|how|what|when|where|who|do you|can you|is it|are you|will you)/i.test(msg)) {
    intents.push('question')
  }

  if (intents.length === 0) return ['random']
  return [...new Set(intents)]
}

function scoreIntent(personality: CustomerPersonality, intent: ChatIntent): { mood: number; leverage: number } {
  switch (intent) {
    case 'greeting':
      return { mood: 1, leverage: 0 }
    case 'joke':
      return personality === 'Aggressive' ? { mood: 0, leverage: 0 } : { mood: 2, leverage: 1 }
    case 'compliment':
      return personality === 'Analytical' ? { mood: 1, leverage: 0 } : { mood: 1, leverage: 1 }
    case 'plead':
      return personality === 'Aggressive' ? { mood: -1, leverage: 1 } : { mood: 1, leverage: 1 }
    case 'rush':
      return personality === 'Aggressive' ? { mood: 1, leverage: 1 } : { mood: -1, leverage: 0 }
    case 'discount':
      return { mood: 0, leverage: 2 }
    case 'meetMiddle':
      return { mood: 1, leverage: 2 }
    case 'shipping':
      return { mood: 1, leverage: 1 }
    case 'trust':
      return personality === 'Analytical' ? { mood: 2, leverage: 2 } : { mood: 1, leverage: 1 }
    case 'walkAway':
      return { mood: -3, leverage: -2 }
    case 'threat':
      return { mood: -4, leverage: -3 }
    case 'question':
      return { mood: 1, leverage: 0 }
    case 'random':
      return { mood: 0, leverage: 0 }
  }
}

function parsePriceFromMessage(message: string): number | null {
  const match = message.match(/\$?\s*(\d{3,7})/)
  if (!match) return null
  const parsed = Number(match[1])
  return Number.isFinite(parsed) ? parsed : null
}

function followUpLine(personality: CustomerPersonality, intents: ChatIntent[]): string {
  const key = intents.find((intent): intent is Exclude<ChatIntent, 'random'> => intent !== 'random')
  if (!key) {
    return personality === 'Friendly'
      ? 'You are chaotic, and honestly I kind of love that for this deal.'
      : personality === 'Analytical'
        ? 'Statement recorded. Relevance score: uncertain.'
        : 'That message was weird. I respect the audacity.'
  }
  return pick(FOLLOW_UP_BY_PERSONALITY[personality][key])
}

function funnyPunchline(personality: CustomerPersonality): string {
  return pick(FUNNY_PUNCHLINES[personality])
}

function classifyMove(intents: ChatIntent[], moodDelta: number, leverageDelta: number): {
  analysis: 'good' | 'neutral' | 'bad'
  analysisText: string
} {
  if (intents.includes('threat') || intents.includes('walkAway')) {
    return {
      analysis: 'bad',
      analysisText: 'Move read: BAD. Threat/walk-away words hurt trust and make counters harder.',
    }
  }

  const score = moodDelta + leverageDelta
  if (score >= 3 || intents.includes('meetMiddle') || intents.includes('trust') || intents.includes('shipping')) {
    return {
      analysis: 'good',
      analysisText: 'Move read: GOOD. Fairness/proof language improved your negotiating position.',
    }
  }

  if (score <= -2) {
    return {
      analysis: 'bad',
      analysisText: 'Move read: BAD. That wording increased friction and reduced leverage.',
    }
  }

  return {
    analysis: 'neutral',
    analysisText: 'Move read: NEUTRAL. Not harmful, but not persuasive enough to shift much.',
  }
}

function takeRandomReplyCount(total: number): number {
  if (total <= 1) return 1
  const roll = Math.random()
  if (roll < 0.58) return 1
  if (roll < 0.9) return 2
  return Math.min(3, total)
}

function maybeSuggestCounter(
  context: NegotiationChatContext,
  intents: ChatIntent[],
  leverageDelta: number,
): number | null {
  let discountForce = 0

  if (intents.includes('meetMiddle')) discountForce += 180
  if (intents.includes('discount')) discountForce += 120
  if (intents.includes('trust')) discountForce += 80
  if (intents.includes('shipping')) discountForce += 70
  if (intents.includes('joke') && context.personality !== 'Aggressive') discountForce += 60
  if (intents.includes('threat')) discountForce -= 180
  if (intents.includes('walkAway')) discountForce -= 120

  const goodwill = (context.customerMood - 52) * 3 + leverageDelta * 55
  const rawShift = discountForce + goodwill
  if (Math.abs(rawShift) < 90) return null

  const nextCounter = roundToFifty(
    clamp(
      context.currentCounter - rawShift * 0.35,
      roundToFifty(context.maxBudget * 0.72),
      context.maxBudget,
    ),
  )

  if (Math.abs(nextCounter - context.currentCounter) < 50) return null
  return nextCounter
}

function counterLine(personality: CustomerPersonality, suggestedCounter: number): string {
  if (personality === 'Friendly') {
    return pick([
      `Okay, if you can do ${asCurrency(suggestedCounter)} I can close before my coffee gets cold.`,
      `I can live with ${asCurrency(suggestedCounter)} and we both leave happy.`,
      `Let us call it ${asCurrency(suggestedCounter)} so my wallet survives this conversation.`,
    ])
  }

  if (personality === 'Analytical') {
    return pick([
      `Revised range computed. ${asCurrency(suggestedCounter)} is acceptable for immediate execution.`,
      `Updated model output: ${asCurrency(suggestedCounter)} for same-day closure.`,
      `With current inputs, ${asCurrency(suggestedCounter)} is the efficient settlement point.`,
    ])
  }

  return pick([
    `Fine. ${asCurrency(suggestedCounter)} and we finish this right now.`,
    `You want movement? ${asCurrency(suggestedCounter)}. Do not waste it.`,
    `Best I can do now is ${asCurrency(suggestedCounter)}. Take it or keep typing essays.`,
  ])
}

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

export function randomFlavorText(personality: CustomerPersonality): string {
  return pick(BETWEEN_ROUND_FLAVOR[personality])
}

/** Classify a player's free-text message and pick a fitting customer reply. */
export function generateChatReply(personality: CustomerPersonality, playerMessage: string): string {
  const msg = playerMessage.toLowerCase().trim()
  const replies = CHAT_REPLIES[personality]

  if (/^(hi|hey|hello|yo|sup|what'?s up|howdy|greetings)/i.test(msg)) {
    return pick(replies.greeting)
  }

  if (/\b(lol|lmao|haha|joke|funny|rofl|dead|dying|comedy|meme)\b/i.test(msg)) {
    return pick(replies.joke)
  }

  if (/\b(nice|awesome|great|cool|amazing|love|best|legend|goat|fire|elite)\b/i.test(msg)) {
    return pick(replies.compliment)
  }

  if (/\b(please|pleas|beg|mercy|help me|come on|cmon|i need|desperate)\b/i.test(msg)) {
    return pick(replies.plead)
  }

  if (/\b(hurry|fast|quick|rush|asap|now|speed|urgent)\b/i.test(msg)) {
    return pick(replies.rush)
  }

  if (/\?$|^(why|how|what|when|where|who|do you|can you|is it|are you|will you)/i.test(msg)) {
    return pick(replies.question)
  }

  return pick(replies.random)
}

export function generateNegotiationChatOutcome(context: NegotiationChatContext): NegotiationChatOutcome {
  const normalizedMessage = context.playerMessage.toLowerCase().trim()
  const intents = detectIntents(normalizedMessage)
  const baseReply = generateChatReply(context.personality, normalizedMessage)

  const totalScore = intents.reduce(
    (acc, intent) => {
      const score = scoreIntent(context.personality, intent)
      return { mood: acc.mood + score.mood, leverage: acc.leverage + score.leverage }
    },
    { mood: 0, leverage: 0 },
  )

  const offeredPriceInMessage = parsePriceFromMessage(normalizedMessage)
  let leverageDelta = totalScore.leverage
  let moodDelta = totalScore.mood

  if (offeredPriceInMessage !== null) {
    if (offeredPriceInMessage <= context.maxBudget && offeredPriceInMessage >= context.maxBudget * 0.75) {
      leverageDelta += 1
      moodDelta += 1
    } else if (offeredPriceInMessage > context.maxBudget * 1.2) {
      leverageDelta -= 2
      moodDelta -= 2
    }
  }

  if (context.round >= Math.max(1, context.maxRounds - 1)) {
    moodDelta -= 1
  }

  moodDelta = clamp(moodDelta, -6, 6)
  leverageDelta = clamp(leverageDelta, -4, 4)

  const suggestedCounter = maybeSuggestCounter(context, intents, leverageDelta)
  const moveAnalysis = classifyMove(intents, moodDelta, leverageDelta)

  const replyCandidates = [baseReply]
  if (suggestedCounter !== null && Math.random() < 0.78) {
    replyCandidates.push(counterLine(context.personality, suggestedCounter))
  }
  if (Math.random() < 0.78) {
    replyCandidates.push(followUpLine(context.personality, intents))
  }
  if (Math.random() < 0.52) {
    replyCandidates.push(funnyPunchline(context.personality))
  }
  if (suggestedCounter === null && Math.random() < 0.24) {
    replyCandidates.push(randomFlavorText(context.personality))
  }

  const replyCount = takeRandomReplyCount(replyCandidates.length)
  const replies = replyCandidates.slice(0, replyCount)

  return {
    replies,
    moodDelta,
    leverageDelta,
    suggestedCounter,
    analysis: moveAnalysis.analysis,
    analysisText: moveAnalysis.analysisText,
  }
}

export function getQuickChatPrompts(
  personality: CustomerPersonality,
  currentCounter: number,
  maxBudget: number,
): string[] {
  const midpoint = roundToFifty((currentCounter + maxBudget) / 2)
  const closeNow = roundToFifty(Math.min(maxBudget, currentCounter - 100))

  const common = [
    `Can we meet in the middle at ${asCurrency(midpoint)}?`,
    `If we close now at ${asCurrency(closeNow)}, I can dispatch fast.`,
    'I can share condition proof and invoice today.',
    'Be real with me, what number gets this done right now?',
    'No drama deal: fair price, clean shipping, done?',
  ]

  const byPersonality: Record<CustomerPersonality, string[]> = {
    Friendly: [
      'Help me help you and my stress level.',
      'I promise this will be your smoothest deal all week.',
      'I can do a tiny discount if we both stop overthinking.',
      'Can we close this before my iced coffee gets warm and tragic?',
      'I am negotiating responsibly but emotionally. Respect that.',
    ],
    Analytical: [
      'Let us optimize for value and delivery certainty.',
      'I can justify this price with condition and shipping data.',
      'We are one rational compromise away from closing.',
      'My model says this is closeable if both parties act like adults.',
      'I can share a data-backed rationale for this ask in one sentence.',
    ],
    Aggressive: [
      'Straight number only. What closes this in 30 seconds?',
      'I can move fast. You move your number, I move mine.',
      'No fluff. Serious counter and we lock it.',
      'I do not need a speech, I need a price that does not insult me.',
      'Give me one clean number and we end this saga.',
    ],
  }

  return [...common, ...byPersonality[personality]]
}
