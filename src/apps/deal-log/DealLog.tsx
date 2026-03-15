import { useGameState } from '../../context/GameStateContext'
import { asCurrency } from '../../utils/format'
import { challengeProgressText } from '../../utils/challenge'
import styles from './DealLog.module.css'

export function DealLog() {
  const { history, dailyChallenge } = useGameState()

  const progressPct = dailyChallenge.target > 0
    ? Math.min(100, Math.round((dailyChallenge.progress / dailyChallenge.target) * 100))
    : 0

  return (
    <div className={styles.container}>
      {/* ─── Challenge Card ─── */}
      <div className={styles.challengeCard}>
        <div className={styles.challengeHeader}>
          <h3 className={styles.challengeTitle}>{dailyChallenge.title}</h3>
          {dailyChallenge.completed && (
            <span className={styles.completedBadge}>Completed!</span>
          )}
        </div>
        <p className={styles.challengeDetail}>{dailyChallenge.detail}</p>
        <div className={styles.progressBarWrap}>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className={styles.progressText}>
            {challengeProgressText(dailyChallenge)}
          </span>
        </div>
        <p className={styles.rewardText}>
          Reward: {asCurrency(dailyChallenge.rewardCash)} + {dailyChallenge.rewardRep} rep
        </p>
      </div>

      {/* ─── History Table ─── */}
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Day</th>
              <th>Client</th>
              <th>Item</th>
              <th>Profit</th>
              <th>Satisfaction</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {history.length === 0 ? (
              <tr>
                <td colSpan={6} className={styles.emptyRow}>
                  No deals completed yet.
                </td>
              </tr>
            ) : (
              history.map((deal, i) => {
                const flags: string[] = []
                if (deal.damaged) flags.push('Damaged')
                if (deal.delayed) flags.push('Delayed')
                if (deal.disputed) flags.push('Disputed')
                if (deal.rejected) flags.push('Rejected')
                const statusText = flags.length > 0 ? flags.join(', ') : 'Clean'

                return (
                  <tr key={i}>
                    <td className={styles.cellCenter}>{deal.day}</td>
                    <td>{deal.customer}</td>
                    <td className={styles.cellItem}>{deal.itemLabel}</td>
                    <td
                      className={styles.cellMono}
                      style={{ color: deal.profit >= 0 ? '#2e8b57' : '#c0392b' }}
                    >
                      {asCurrency(deal.profit)}
                    </td>
                    <td className={styles.cellCenter}>{deal.satisfaction}%</td>
                    <td>
                      <span
                        className={
                          flags.length > 0 ? styles.flagBad : styles.flagClean
                        }
                      >
                        {statusText}
                      </span>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
