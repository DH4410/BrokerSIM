import { useEffect, useMemo, useRef, useState } from 'react'
import { useGameState, useGameDispatch } from '../../context/GameStateContext'
import { asCurrency, personalityEmoji } from '../../utils/format'
import { PERSONALITY_LINES } from '../../constants/personality'
import { getQuickChatPrompts } from '../../utils/negotiation'
import styles from './Brostangram.module.css'

export function Brostangram() {
  const state = useGameState()
  const dispatch = useGameDispatch()
  const chatEndRef = useRef<HTMLDivElement>(null)
  const [showBio, setShowBio] = useState(false)

  const {
    clientTickets,
    activeClientId,
    chatLog,
    pendingBotMessages,
    customerMood,
    negotiationOffer,
    negotiationOfferInput,
    chatInput,
    scenario,
    purchasedItem,
    agreedPrice,
    summary,
    dealPhase,
  } = state
  const request = scenario.request
  const personality = request.personality
  const emoji = personalityEmoji(personality)
  const personaLines = PERSONALITY_LINES[personality] ?? []

  const estimatedProfit =
    purchasedItem && Number(negotiationOfferInput)
      ? Number(negotiationOfferInput) - purchasedItem.inboundTotal
      : 0

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatLog.length])

  useEffect(() => {
    if (pendingBotMessages.length === 0) return
    const nextMessage = pendingBotMessages[0]
    const baseDelayMs = 550 + Math.floor(Math.random() * 900)
    const lengthDelayMs = Math.min(nextMessage.text.length * 14, 1400)
    const timer = window.setTimeout(() => {
      dispatch({ type: 'DELIVER_NEXT_BOT_MESSAGE' })
    }, baseDelayMs + lengthDelayMs)

    return () => window.clearTimeout(timer)
  }, [dispatch, pendingBotMessages])

  const moodColor = customerMood > 60 ? '#2e8b57' : customerMood > 30 ? '#c5a832' : '#c0392b'
  const quickPrompts = useMemo(
    () =>
      getQuickChatPrompts(
        personality,
        negotiationOffer || Number(negotiationOfferInput) || request.maxBudget,
        request.maxBudget,
      ).slice(0, 6),
    [negotiationOffer, negotiationOfferInput, personality, request.maxBudget],
  )

  return (
    <div className={styles.container}>
      {/* ─── Sidebar ─── */}
      <aside className={styles.sidebar}>
        <h3 className={styles.sidebarTitle}>Clients</h3>
        <div className={styles.ticketList}>
          {clientTickets.map((ticket) => {
            const isActive = ticket.id === activeClientId
            const statusColor =
              ticket.status === 'active'
                ? '#2e8b57'
                : ticket.status === 'waiting'
                  ? '#c5a832'
                  : '#8a8a8a'

            return (
              <button
                key={ticket.id}
                className={`${styles.ticketItem} ${isActive ? styles.ticketActive : ''}`}
                onClick={() => dispatch({ type: 'SWITCH_CLIENT', ticketId: ticket.id })}
              >
                <span className={styles.ticketAvatar}>{ticket.avatar}</span>
                <div className={styles.ticketInfo}>
                  <div className={styles.ticketNameRow}>
                    <span className={styles.ticketName}>
                      {ticket.scenario.request.customerName}
                    </span>
                    <span
                      className={styles.statusDot}
                      style={{ background: statusColor }}
                    />
                  </div>
                  <span className={styles.ticketBadge}>
                    {personalityEmoji(ticket.scenario.request.personality)}{' '}
                    {ticket.scenario.request.personality}
                  </span>
                  <span className={styles.ticketPreview}>{ticket.personaLine}</span>
                </div>
              </button>
            )
          })}
        </div>
      </aside>

      {/* ─── Main Chat Area ─── */}
      <main className={styles.main}>
        {/* Header */}
        <div className={styles.header}>
          <button className={styles.clientNameBtn} onClick={() => setShowBio((p) => !p)}>
            {request.customerName}
          </button>
          <span className={styles.personalityBadge}>
            {emoji} {personality}
          </span>
          <div className={styles.moodBar}>
            <div
              className={styles.moodFill}
              style={{ width: `${customerMood}%`, background: moodColor }}
            />
          </div>
          <span className={styles.moodLabel}>{customerMood}%</span>
        </div>

        {/* Bio Panel */}
        {showBio && (
          <div className={styles.bioPanel}>
            <div className={styles.bioRow}>
              <span className={styles.bioLabel}>Personality</span>
              <span>{personality}</span>
            </div>
            <div className={styles.bioRow}>
              <span className={styles.bioLabel}>Patience</span>
              <span>{request.patience}</span>
            </div>
            <div className={styles.bioRow}>
              <span className={styles.bioLabel}>Budget</span>
              <span>{asCurrency(request.maxBudget)}</span>
            </div>
            <div className={styles.bioRow}>
              <span className={styles.bioLabel}>Min Condition</span>
              <span>{request.minCondition}</span>
            </div>
            <div className={styles.bioRow}>
              <span className={styles.bioLabel}>Traits</span>
              <span>{personaLines.join(' / ')}</span>
            </div>
          </div>
        )}

        {/* Chat Messages */}
        <div className={styles.chatArea}>
          {chatLog.map((msg, i) => (
            <div
              key={i}
              className={`${styles.bubble} ${
                msg.from === 'customer'
                  ? styles.bubbleCustomer
                  : msg.from === 'you'
                    ? styles.bubbleYou
                    : styles.bubbleSystem
              }`}
            >
              <span className={styles.bubbleSender}>
                {msg.from === 'customer'
                  ? request.customerName
                  : msg.from === 'you'
                    ? 'You'
                    : 'System'}
              </span>
              <span className={styles.bubbleText}>{msg.text}</span>
            </div>
          ))}
          {pendingBotMessages.length > 0 && (
            <div className={`${styles.bubble} ${styles.bubbleCustomer} ${styles.bubbleTyping}`}>
              <span className={styles.bubbleSender}>{request.customerName}</span>
              <span className={styles.typingDots}>
                typing
                <span>.</span>
                <span>.</span>
                <span>.</span>
              </span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Composer */}
        <div className={styles.composer}>
          {dealPhase === 'browsing' && (
            <p className={styles.composerHint}>
              Purchase an item in SupplyNet to start chatting.
            </p>
          )}

          {dealPhase === 'negotiating' && (
            <>
              <div className={styles.chatRow}>
                <input
                  type="text"
                  className={styles.chatInput}
                  value={chatInput}
                  placeholder="Type a message..."
                  onChange={(e) =>
                    dispatch({ type: 'SET_CHAT_INPUT', value: e.target.value })
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && chatInput.trim()) {
                      dispatch({ type: 'SEND_CHAT_MESSAGE' })
                    }
                  }}
                />
                <button
                  className={styles.sendChatBtn}
                  onClick={() => dispatch({ type: 'SEND_CHAT_MESSAGE' })}
                  disabled={!chatInput.trim()}
                >
                  Chat
                </button>
              </div>
              <div className={styles.quickPromptTray}>
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    className={styles.quickPromptBtn}
                    onClick={() => dispatch({ type: 'SEND_CHAT_MESSAGE', value: prompt })}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
              <div className={styles.negotiateRow}>
                <label className={styles.offerLabel}>Your offer:</label>
                <div className={styles.offerInputWrap}>
                  <span className={styles.dollarSign}>$</span>
                  <input
                    type="number"
                    className={styles.offerInput}
                    value={negotiationOfferInput}
                    onChange={(e) =>
                      dispatch({ type: 'SET_NEGOTIATION_INPUT', value: e.target.value })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        dispatch({ type: 'SUBMIT_NEGOTIATION_OFFER' })
                      }
                    }}
                  />
                </div>
                <button
                  className={styles.sendOfferBtn}
                  onClick={() => dispatch({ type: 'SUBMIT_NEGOTIATION_OFFER' })}
                >
                  Send Offer
                </button>
                <span
                  className={styles.profitEst}
                  style={{ color: estimatedProfit >= 0 ? '#2e8b57' : '#c0392b' }}
                >
                  Est. profit: {asCurrency(Math.round(estimatedProfit))}
                </span>
              </div>
            </>
          )}

          {dealPhase === 'warehousing' && (
            <p className={styles.composerHint}>
              Deal agreed at <strong>{asCurrency(agreedPrice)}</strong>. Ship from Warehouse.
            </p>
          )}

          {dealPhase === 'completed' && summary && (
            <div className={styles.summaryCard}>
              <h4 className={styles.summaryTitle}>Deal Summary</h4>
              <div className={styles.summaryGrid}>
                <span>Profit</span>
                <span style={{ color: summary.profit >= 0 ? '#2e8b57' : '#c0392b', fontWeight: 700 }}>
                  {asCurrency(summary.profit)}
                </span>
                <span>Satisfaction</span>
                <span>{summary.satisfaction}%</span>
                {summary.damaged && (
                  <>
                    <span>Damaged</span>
                    <span className={styles.flagBad}>Yes</span>
                  </>
                )}
                {summary.delayed && (
                  <>
                    <span>Delayed</span>
                    <span className={styles.flagBad}>Yes</span>
                  </>
                )}
                {summary.disputed && (
                  <>
                    <span>Disputed</span>
                    <span className={styles.flagBad}>Yes</span>
                  </>
                )}
              </div>
              <div className={styles.summaryActions}>
                <button
                  className={styles.nextBtn}
                  onClick={() => dispatch({ type: 'NEXT_CLIENT_OR_DAY' })}
                >
                  {clientTickets.some((t) => t.status === 'waiting')
                    ? 'Next Client'
                    : 'Next Day'}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
