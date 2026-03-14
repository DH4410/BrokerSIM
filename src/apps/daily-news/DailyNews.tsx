import { useGameState } from '../../context/GameStateContext'
import styles from './DailyNews.module.css'

export function DailyNews() {
  const { dailyEvent, day } = useGameState()

  const formatBoost = (val: number) => {
    const pct = Math.round(val * 100)
    if (pct === 0) return '0%'
    return pct > 0 ? `+${pct}%` : `${pct}%`
  }

  const boostColor = (val: number) => {
    if (val > 0) return '#c0392b'
    if (val < 0) return '#2e8b57'
    return '#5f728f'
  }

  return (
    <div className={styles.container}>
      <div className={styles.masthead}>
        <span className={styles.dayBadge}>Day {day}</span>
        <h2 className={styles.mastheadTitle}>BrokerSIM Daily</h2>
      </div>

      <div className={styles.article}>
        <h1 className={styles.headline}>{dailyEvent.title}</h1>
        <p className={styles.body}>{dailyEvent.detail}</p>
      </div>

      <div className={styles.statsSection}>
        <h3 className={styles.statsTitle}>Market Conditions</h3>
        <div className={styles.statsGrid}>
          <div className={styles.statItem}>
            <span className={styles.statLabel}>Delay Boost</span>
            <span className={styles.statValue} style={{ color: boostColor(dailyEvent.delayBoost) }}>
              {formatBoost(dailyEvent.delayBoost)}
            </span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statLabel}>Dispute Boost</span>
            <span className={styles.statValue} style={{ color: boostColor(dailyEvent.disputeBoost) }}>
              {formatBoost(dailyEvent.disputeBoost)}
            </span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statLabel}>Demand Boost</span>
            <span className={styles.statValue} style={{ color: boostColor(-dailyEvent.demandBoost) }}>
              {formatBoost(dailyEvent.demandBoost)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
