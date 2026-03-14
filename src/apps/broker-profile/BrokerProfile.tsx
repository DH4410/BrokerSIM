import { useGameState, useGameDispatch } from '../../context/GameStateContext'
import { UPGRADE_DEFS } from '../../constants/upgrades'
import { asCurrency } from '../../utils/format'
import styles from './BrokerProfile.module.css'

export function BrokerProfile() {
  const state = useGameState()
  const dispatch = useGameDispatch()

  const { cash, reputation, day, dealStreak, officeUpgrades } = state
  const bonusRate = Math.min(dealStreak * 3, 18)

  return (
    <div className={styles.container}>
      {/* ─── Stats Section ─── */}
      <div className={styles.statsSection}>
        <h3 className={styles.sectionTitle}>Broker Stats</h3>

        <div className={styles.statRow}>
          <span className={styles.statLabel}>Cash</span>
          <span className={styles.cashValue}>{asCurrency(cash)}</span>
        </div>

        <div className={styles.statRow}>
          <span className={styles.statLabel}>Reputation</span>
          <div className={styles.repBarWrap}>
            <div className={styles.repBar}>
              <div
                className={styles.repFill}
                style={{ width: `${reputation}%` }}
              />
            </div>
            <span className={styles.repNumber}>{reputation}</span>
          </div>
        </div>

        <div className={styles.statRow}>
          <span className={styles.statLabel}>Day</span>
          <span className={styles.statValue}>{day}</span>
        </div>

        <div className={styles.statRow}>
          <span className={styles.statLabel}>Deal Streak</span>
          <span className={styles.statValue}>
            {dealStreak > 0 ? `x${dealStreak}` : '0'}{' '}
            <span className={styles.bonusRate}>+{bonusRate}% bonus</span>
          </span>
        </div>
      </div>

      {/* ─── Upgrades Section ─── */}
      <div className={styles.upgradesSection}>
        <h3 className={styles.sectionTitle}>Office Upgrades</h3>
        <div className={styles.upgradeGrid}>
          {UPGRADE_DEFS.map((upgrade) => {
            const owned = officeUpgrades[upgrade.id]
            return (
              <div
                key={upgrade.id}
                className={`${styles.upgradeCard} ${owned ? styles.upgradeOwned : ''}`}
              >
                <h4 className={styles.upgradeName}>{upgrade.name}</h4>
                <p className={styles.upgradeDetail}>{upgrade.detail}</p>
                <div className={styles.upgradeFooter}>
                  <span className={styles.upgradeCost}>{asCurrency(upgrade.cost)}</span>
                  {owned ? (
                    <span className={styles.installedBadge}>Installed</span>
                  ) : (
                    <button
                      className={styles.buyUpgradeBtn}
                      onClick={() => dispatch({ type: 'PURCHASE_UPGRADE', upgrade })}
                    >
                      Buy
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
