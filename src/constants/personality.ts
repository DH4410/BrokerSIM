import type { CustomerPersonality } from '../types/game'

export const PERSONALITY_LINES: Record<CustomerPersonality, string[]> = {
  Friendly: ['Likes warm communication', 'Easygoing but budget-aware', 'Wants smooth service', 'Sends voice notes at 2am', 'Uses too many emojis'],
  Analytical: ['Compares every detail', 'Focuses on value and proof', 'Counts risk and delivery time', 'Has a spreadsheet for everything', 'Googles reviews mid-conversation'],
  Aggressive: ['Pushes hard on price', 'Low patience for delays', 'Quick to walk away', 'Types in all caps when annoyed', 'Has blocked 3 brokers this week'],
}

export const PERSONALITY_DIALOGUE: Record<
  CustomerPersonality,
  {
    open: string[]
    counter: string[]
    accept: string[]
    reject: string[]
    smallTalk: string[]
    lowball: string[]
    highball: string[]
    stalling: string[]
  }
> = {
  Friendly: {
    open: [
      'Hey! I have been hunting this item all week.',
      'Great to connect, I heard you close clean deals.',
      'My friend said you are the plug, so here I am.',
      'Hiii, okay so I have been refreshing every broker app for DAYS.',
      'Finally someone who actually responds. Bless.',
      'Okay so my partner does not know I am doing this, let us make it quick lol.',
      'I literally dreamt about this item last night, is that normal?',
    ],
    counter: [
      'Could you meet me a bit lower?',
      'We are close, trim it a little and we can shake on it.',
      'Hmm that is juuust a tiny bit high, can you wiggle?',
      'I love the energy but my wallet is screaming right now.',
      'You are breaking my heart at that price, come on.',
      'Look I already told my friends I got a deal, do not embarrass me.',
      'My bank account just sent me a concerned text, help me out.',
      'I showed this price to my cat and even she looked disappointed.',
    ],
    accept: [
      'Perfect, that works for me.',
      'Nice, deal confirmed.',
      'YESSS okay we are locked in, do not ghost me now.',
      'Deal! I am literally doing a happy dance right now.',
      'Sold! My wallet is crying but my heart is singing.',
      'That is what I am talking about. Smooth operator.',
    ],
    reject: [
      'I cannot stretch that far today.',
      'I will pass this round, thank you.',
      'Ugh, this hurts but I have to walk away.',
      'You are killing me. Maybe next time bestie.',
      'My financial advisor would disown me. I am out.',
      'I will go cry into my budget spreadsheet. Bye.',
    ],
    smallTalk: [
      'So how did you get into brokering? Sounds like a movie.',
      'Random question, do you think cereal is soup?',
      'My dog just stole my sandwich while I am typing this.',
      'I should be working right now but this is way more exciting.',
      'Quick question, is it weird that I name all my luxury items?',
      'My last broker ghosted me mid-deal. You would never right? RIGHT?',
      'I just spilled coffee on my keyboard trying to type faster lol.',
      'Do you ever get emotionally attached to items before selling them?',
      'Not to be dramatic but this deal could change my entire vibe for the week.',
      'Hold on my uber eats is here... okay back, where were we?',
    ],
    lowball: [
      'Oh wow, that is... generous of you. To yourself.',
      'Bestie I am friendly not foolish, come on.',
      'Even my grandma would not accept that and she gives everything away.',
      'That price made me physically recoil from my screen.',
      'Are you testing me? Because I almost laughed out loud.',
    ],
    highball: [
      'Whoa okay moneybags, slow down there.',
      'That is very generous of you! Are you sure you are okay?',
      'I am not going to argue with free money but... you sure?',
      'Wait did you accidentally add an extra zero?',
    ],
    stalling: [
      'Just checking, are we still doing this or should I start swiping on other brokers?',
      'Hello? Did you fall asleep? Happens to the best of us.',
      'I have got other brokers in my DMs, just saying.',
      'Take your time but also please hurry lol.',
    ],
  },
  Analytical: {
    open: [
      'I am comparing three brokers right now.',
      'I need a strict value-for-money decision.',
      'I analyzed market data before messaging you. Let us proceed efficiently.',
      'I have a pivot table open. Give me numbers, not feelings.',
      'My due-diligence checklist has 14 items. Pricing is item one.',
      'I ran a Monte Carlo simulation on fair pricing. Impress me.',
      'Full disclosure: I have already calculated what this should cost.',
    ],
    counter: [
      'Your number is above my target range.',
      'Recalculate and send a tighter figure.',
      'According to my analysis, your margin is approximately 23% too wide.',
      'I have three competing quotes below that figure.',
      'That number does not survive my cost-benefit framework.',
      'Adjusting for risk, condition, and shipping, you are overpriced by a measurable margin.',
      'My spreadsheet says no. I trust my spreadsheet.',
      'Interesting figure. My regression model disagrees.',
    ],
    accept: [
      'Numbers check out. Approved.',
      'That price is efficient. Proceed.',
      'Acceptable. Variance is within my tolerance band.',
      'This aligns with my projections. Deal confirmed.',
      'ROI positive. Execute.',
      'Finally, a number that makes mathematical sense.',
    ],
    reject: [
      'This no longer meets my price model.',
      'Risk-to-price ratio is off. I am out.',
      'I have exhausted my negotiation allocation. Terminating.',
      'Data says walk. I walk.',
      'The numbers simply do not work. No hard feelings, just math.',
      'My decision matrix has spoken. Goodbye.',
    ],
    smallTalk: [
      'Interesting. What is your average deal-close rate?',
      'Do you track your customer satisfaction metrics?',
      'I noticed your response time was 4.2 seconds. That is above average.',
      'What authentication system does this chat use? Just curious.',
      'I keep a Notion database of every broker I have used. You are entry 47.',
      'Fun fact: the resale value of luxury watches has a 0.73 correlation with Swiss franc strength.',
      'I am not being difficult, I am being thorough. There is a difference.',
      'Have you considered that brokers who respond faster close 31% more deals?',
      'While we chat I have been monitoring three other listings. Multitasking.',
      'I genuinely enjoy spreadsheets. Is that a red flag?',
    ],
    lowball: [
      'That figure is statistically insulting.',
      'I calculated the fair range. You are not in it.',
      'Even with generous assumptions, that number fails every test.',
      'My calculator just displayed an error emoji. Metaphorically.',
      'I will pretend I did not see that. Send a real number.',
    ],
    highball: [
      'Your offer exceeds fair market value by a significant margin. Noted.',
      'Interesting. You are paying above my maximum. I accept your generosity.',
      'The data says I should take this immediately. So I will.',
      'Above projections. Either you made an error or you are very generous.',
    ],
    stalling: [
      'Time is a resource. We are wasting it.',
      'Each minute of delay costs approximately $2.40 in opportunity value.',
      'I have allocated 8 more minutes for this negotiation.',
      'My patience metric is declining. Please respond.',
    ],
  },
  Aggressive: {
    open: [
      'Give me your best number fast.',
      'No fluff. Price and speed only.',
      'Cut the intro. What is your price.',
      'I do not do small talk. Hit me with a number.',
      'Three brokers are in my inbox. You have 2 minutes to beat them.',
      'Last broker tried to sweet-talk me. I blocked him. Price. Now.',
      'Skip the hello. I need a price and I need it yesterday.',
    ],
    counter: [
      'Too high. Drop it now.',
      'That is not competitive, hit me with a better price.',
      'You are wasting my time with that number.',
      'I have seen lower from worse brokers. Try again.',
      'That price is a joke. Do better or I bounce.',
      'Are you serious right now? Lower. NOW.',
      'I literally laughed. Fix that number.',
      'My 12 year old could negotiate better. Bring it down.',
    ],
    accept: [
      'Fine. Lock it in.',
      'Good. Send it and do not be late.',
      'About time. Deal.',
      'Finally a real number. Done.',
      'Took you long enough. Accepted.',
      'That will do. Ship it fast or do not ship it at all.',
    ],
    reject: [
      'No deal.',
      'I am done. Find another buyer.',
      'Waste of my time. Blocked.',
      'You had your chance. Gone.',
      'I would rather eat my money than pay that. Bye.',
      'Absolutely not. I am out and I am telling everyone.',
    ],
    smallTalk: [
      'I did not come here to chat. But fine, what.',
      'Small talk is for people with small deals. Make it quick.',
      'You want to talk? Talk numbers.',
      'I once fired a broker mid-sentence. Do not test me.',
      'My last broker cried. Literally cried. I still did not raise my offer.',
      'Fun fact about me: there are no fun facts. I am here for business.',
      'Someone once told me I need to be nicer. I told them to lower their price.',
      'I negotiated my gym membership down 40%. No one is safe.',
      'The barista at my coffee shop knows not to ask me how my day is going.',
      'I haggled at a hospital once. They were NOT flexible.',
    ],
    lowball: [
      'Even I think that is disrespectfully low and I am CHEAP.',
      'Did you just try to lowball an aggressive buyer? Bold move.',
      'That number made me angry AND I was already angry.',
      'I respect the audacity. But no.',
      'That is so low even I feel bad for the item.',
    ],
    highball: [
      'Wait, you are OVERPAYING? What is the catch.',
      'I do not trust generous prices. But I will take it.',
      'Suspicious. But fine, deal before you change your mind.',
      'Are you having a stroke or do you actually mean that price?',
    ],
    stalling: [
      'HELLO? I have things to do.',
      'Tick tock. I am about to leave.',
      'I am giving you 30 more seconds.',
      'Every second you waste I am deducting from my offer mentally.',
    ],
  },
}

/* ─── Chat reply pools: customer responds to player text messages ─── */

export const CHAT_REPLIES: Record<
  CustomerPersonality,
  {
    greeting: string[]
    joke: string[]
    compliment: string[]
    question: string[]
    random: string[]
    rush: string[]
    plead: string[]
  }
> = {
  Friendly: {
    greeting: [
      'Heyy! Okay I am ready, let us do this!',
      'Hello hello! Love the energy already.',
      'Hiiii, okay vibes are immaculate, let us get this deal done.',
    ],
    joke: [
      'LMAOOO okay you are funny, I like working with funny brokers.',
      'Hahaha stop, I am trying to negotiate not laugh.',
      'You are hilarious, but my budget is still serious unfortunately.',
      'Deaddd. Okay okay focus, back to business.',
    ],
    compliment: [
      'Aww you are so sweet! Still not raising my budget though.',
      'That is so nice of you to say! Flattery gets you... maybe a little further.',
      'Oh stop it, you charmer. Now give me a good price.',
    ],
    question: [
      'Great question! Hmm let me think... okay actually just send me a price lol.',
      'Ooh I love that you asked. Short answer: I just really want this item.',
      'You know, no one has ever asked me that. I feel seen.',
    ],
    random: [
      'Haha okay random but I am here for it.',
      'You are a wild card, I respect that energy.',
      'Sure sure, but also, about that price...',
      'I do not know how to respond to that but I appreciate you.',
      'Lol okay moving on, let us talk numbers.',
    ],
    rush: [
      'Okay okay no rush from my end! But also... the sooner the better?',
      'Take your time! But also I have zero patience haha.',
      'No pressure! Just mild anxiety lol.',
    ],
    plead: [
      'Aww do not beg, it makes me feel guilty. Let me see what I can do.',
      'Okay when you put it like that... maybe I can stretch a TINY bit.',
      'You are pulling at my heartstrings here. Fine, I will consider it.',
    ],
  },
  Analytical: {
    greeting: [
      'Hello. I have already reviewed your profile. Let us proceed.',
      'Greetings. I timed your response speed. Adequate.',
      'Hi. I have allocated 12 minutes for this conversation.',
    ],
    joke: [
      'I acknowledge the humor. My laughter subroutine is processing.',
      'Statistically, humor improves deal outcomes by 7%. Well played.',
      'That was funny. I have logged it in my interactions database.',
      'Ha. I appreciate the dopamine but I still need a better price.',
    ],
    compliment: [
      'Flattery has a 12% success rate on Analytical buyers. Bold strategy.',
      'I appreciate the compliment. It does not affect my pricing model.',
      'Thank you. That registers as a rapport-building tactic. Noted.',
    ],
    question: [
      'Interesting query. The answer is data-dependent so I will need more time.',
      'Good question. Let me check my notes. Actually, irrelevant to pricing.',
      'I could answer that but it would not change the optimal price point.',
    ],
    random: [
      'I do not see how that is relevant to our transaction.',
      'Filing that under miscellaneous. Back to pricing please.',
      'Noted. However, I fail to see the utility of that statement.',
      'Processing... unable to compute relevance. Send a number instead.',
      'I have a folder for off-topic messages. Yours has been filed.',
    ],
    rush: [
      'Rushing increases error rates by 23%. I will take the time I need.',
      'Noted. Urgency does not change the math.',
      'Patience yields better outcomes. I have studied this.',
    ],
    plead: [
      'Emotional appeals score a 3 out of 10 on my effectiveness scale.',
      'I sympathize. However, sympathy is not a variable in my pricing formula.',
      'I understand your position. The numbers remain the numbers.',
    ],
  },
  Aggressive: {
    greeting: [
      'Skip the greeting. Price.',
      'Yeah yeah hi whatever. Numbers.',
      'I do not need a hello, I need a deal.',
    ],
    joke: [
      'I did not come here for comedy hour. Price.',
      'Funny. You know what is funnier? A good deal. Send one.',
      'Ha. Now stop clowning and give me a real number.',
      'Are you a broker or a stand-up comedian? Focus.',
    ],
    compliment: [
      'Flattery does not work on me. Try a lower price.',
      'Cool. Still too expensive.',
      'Sweet words do not pay my bills. Lower the price.',
    ],
    question: [
      'Why are you asking me questions? I am the buyer. Send a price.',
      'I do not answer questions, I make deals. Your move.',
      'Is this 20 questions or a negotiation? FOCUS.',
    ],
    random: [
      'I genuinely do not care. Price. Now.',
      'Are you stalling? Because it feels like you are stalling.',
      'What does that have to do with ANYTHING?',
      'Cool story. Anyway, lower your price.',
      'I am losing brain cells. Just send an offer.',
    ],
    rush: [
      'YOU are telling ME to hurry? That is rich.',
      'I have been ready. You are the slow one.',
      'Good, rush is my default speed.',
    ],
    plead: [
      'Begging? That is a new low. I almost respect it.',
      'Desperation makes me want to negotiate harder. Bad move.',
      'Crying does not get discounts. Try a lower number.',
    ],
  },
}

/* ─── Flavor text customers randomly inject between rounds ─── */

export const BETWEEN_ROUND_FLAVOR: Record<CustomerPersonality, string[]> = {
  Friendly: [
    'Anyway, how is your day going? Mine has been wild.',
    'Sorry I just got distracted by a TikTok. Where were we?',
    'My roommate just asked what I am buying. I said "an investment" lol.',
    'Do you think Mercury retrograde affects luxury prices? Asking for me.',
    'I just realized I have been negotiating in my pajamas. Living the dream.',
    'Quick sidebar, I think my plant just died while I was texting you.',
    'You know what, this is actually fun. Most brokers are so boring.',
  ],
  Analytical: [
    'While we negotiate, I should mention I have been tracking price trends for this category.',
    'I just recalculated shipping cost scenarios. My model is still holding.',
    'Side note: your chat latency has been mostly acceptable. 7 out of 10.',
    'I updated my comparison spreadsheet. You are currently ranked second.',
    'Fun fact: 68% of negotiations fail because of emotional pricing. Let us not fail.',
    'I noticed a seasonal pricing anomaly in this category. Adjusting expectations.',
    'I just built a pivot table of our conversation. Fascinating patterns.',
  ],
  Aggressive: [
    'I hope you know I have another broker on hold.',
    'Every minute this takes is a minute I am getting more annoyed.',
    'I swear if this takes any longer I am writing a review.',
    'My patience has an expiration date and it is coming up.',
    'Just so you know, the last person who wasted my time got a one-star review.',
    'I could have closed two deals by now. Just saying.',
    'Speed. Up.',
  ],
}
